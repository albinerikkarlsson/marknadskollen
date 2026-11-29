import { SUPA } from '../lib/supa.mjs';
import { yChart } from '../lib/yahoo.mjs';
import kalenderHandler from './kalender.mjs';
import stockHandler from './stock.mjs';
import insynHandler from './insyn.mjs';

// Dagens portföljbrev: varje börsdag efter att Stockholmsbörsen stängt får de som slagit på det ett mejl
// om vad portföljen gjorde i dag och varför, och vad Riskvakten har sett i deras aktier.
// Använder samma nycklar som veckobrevet (VECKOBREV_NYCKEL och RESEND_API_KEY) och SQL-funktionen i supabase/dagsbrev.sql.
const SITE = 'https://finanskollen.live';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nf = (n, d = 0) => Number(n).toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
const kr = (n) => `${nf(Math.round(Math.abs(n)))} kr`;
const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±');
const pctTxt = (n) => `${sgn(Math.round(n * 10) / 10 || 0)}${nf(Math.abs(n), 1)} %`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sthlmDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Stockholm' }).format(d);
const isSwedish = (s) => /\.ST$/i.test(s);
const internal = (h, path) => h(new Request('https://internal' + path)).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export default async () => {
  const nyckel = Netlify.env.get('VECKOBREV_NYCKEL'); const resend = Netlify.env.get('RESEND_API_KEY');
  if (!nyckel || !resend) { console.log('[dagsbrev] avstängt: VECKOBREV_NYCKEL eller RESEND_API_KEY saknas'); return new Response('avstängt'); }
  // Bara dagar då Stockholmsbörsen har handlat (inga brev på helger och helgdagar)
  const omx = await yChart('^OMX', '5d', '1d').catch(() => null);
  const idag = sthlmDay();
  if (!omx?.quote?.tid || sthlmDay(new Date(omx.quote.tid)) !== idag) { console.log('[dagsbrev] ingen handel i Stockholm i dag'); return new Response('ingen handel'); }
  const fran = Netlify.env.get('DAGSBREV_FRAN') || Netlify.env.get('VECKOBREV_FRAN') || 'Finanskollen <veckobrev@finanskollen.live>';
  const res = await fetch(SUPA.url() + '/rest/v1/rpc/dagsbrev_mottagare', { method: 'POST', headers: { apikey: SUPA.anon(), 'content-type': 'application/json' }, body: JSON.stringify({ nyckel }) });
  if (!res.ok) { console.warn('[dagsbrev] kunde inte hämta mottagare', res.status, (await res.text()).slice(0, 200)); return new Response('fel', { status: 502 }); }
  const mottagare = await res.json();
  const cache = new Map();
  let skickade = 0;
  for (const m of mottagare) {
    try {
      const brev = await buildDay(m, cache, omx, idag);
      if (!brev) continue;
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + resend, 'content-type': 'application/json' }, body: JSON.stringify({ from: fran, to: [m.email], subject: brev.subject, html: brev.html, text: brev.text }) });
      if (r.ok) skickade++; else console.warn('[dagsbrev] Resend', r.status, (await r.text()).slice(0, 200));
    } catch (e) { console.warn('[dagsbrev] fel för en mottagare:', e?.message); }
    await sleep(600);
  }
  console.log(`[dagsbrev] skickade ${skickade} av ${mottagare.length}`);
  return new Response(`skickade ${skickade}`);
};

const once = (cache, key, fn) => { if (!cache.has(key)) cache.set(key, fn().catch(() => null)); return cache.get(key); };
// Dagens kurs, föregående stängning och kronor per enhet av aktiens valuta
const dayOf = (sym, cache) => once(cache, 'd:' + sym, async () => {
  const c = await yChart(sym, '5d', '1d'); const q = c.quote; if (!q?.kurs) return null;
  const cur = q.valuta || 'SEK'; let fx = 1;
  if (cur !== 'SEK') { const base = cur === 'GBp' || cur === 'GBX' ? 'GBP' : cur; const f = await yChart(`${base}SEK=X`, '5d', '1d').catch(() => null); fx = f?.quote?.kurs ? f.quote.kurs / (base === 'GBP' && cur !== 'GBP' ? 100 : 1) : null; }
  return { kurs: q.kurs, prev: q.prev, d1: q.d1, tid: q.tid, fx, namn: q.namn };
});

export async function buildDay(m, cache = new Map(), omx = null, idag = sthlmDay()) {
  const d = m.data || {}; const prof = d.profil || {};
  const port = Array.isArray(d.portfolj) ? d.portfolj.filter((x) => x?.sym && x.antal > 0 && !x.demo) : [];
  if (!port.length) return null;
  const namn = (s) => d.namn?.[s] || s;
  const per = {}; for (const p of port) per[p.sym] = (per[p.sym] || 0) + p.antal;
  const syms = Object.keys(per).slice(0, 40);
  const D = Object.fromEntries(await Promise.all(syms.map(async (s) => [s, await dayOf(s, cache)])));
  let nu = 0; let diff = 0; let ok = false; const rader = []; const saknas = [];
  for (const s of syms) {
    const x = D[s]; if (!x?.kurs || !x.fx) { saknas.push(s); continue; }
    nu += per[s] * x.kurs * x.fx; ok = true;
    // Bara aktier som handlats i dag räknas in i dagens förändring
    if (x.prev && x.tid && sthlmDay(new Date(x.tid)) === idag) { const k = per[s] * (x.kurs - x.prev) * x.fx; diff += k; rader.push({ s, k, p: (x.kurs / x.prev - 1) * 100 }); }
  }
  if (!ok) return null;
  const fore = nu - diff; const pct = fore ? (diff / fore) * 100 : 0;
  rader.sort((a, b) => Math.abs(b.k) - Math.abs(a.k));
  const omxP = omx?.quote?.d1 ?? null;
  const usOpen = rader.some((r) => !/\.[A-Z]{1,3}$/i.test(r.s));

  // Riskvakten: ändrad riskkoll sedan man senast var inne, insynsaffärer de senaste 7 dagarna, rapport inom 3 dagar
  const vakt = [];
  if (prof.vakt !== false) {
    const sett = d.koll?.risk || {};
    const st = await Promise.all(syms.slice(0, 20).map((s) => once(cache, 's:' + s, () => internal(stockHandler, '/api/stock?s=' + encodeURIComponent(s)))));
    syms.slice(0, 20).forEach((s, i) => { const p = st[i]?.poang; const f = sett[s]; if (p != null && f != null && p !== f) vakt.push([`Riskkollen för ${namn(s)} är nu ${p} av 10`, `Den var ${f} av 10 när du senast var inne.`]); });
    const vecka = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const se = syms.filter(isSwedish).slice(0, 10);
    const ins = await Promise.all(se.map((s) => { const n = st[syms.indexOf(s)]?.namn; return n ? once(cache, 'i:' + n, () => internal(insynHandler, '/api/insyn?namn=' + encodeURIComponent(n))) : null; }));
    se.forEach((s, i) => { for (const a of (ins[i]?.affarer || []).filter((a) => (a.typ === 'Köp' || a.typ === 'Sälj') && String(a.datum) >= vecka).slice(0, 2)) vakt.push([`Insynsaffär i ${namn(s)}`, `${a.person || 'En person i ledningen'}${a.roll ? ` (${a.roll})` : ''} ${a.typ === 'Köp' ? 'köpte' : 'sålde'}${a.varde ? ` för ${a.valuta && a.valuta !== 'SEK' ? `${nf(Math.round(a.varde))} ${a.valuta}` : kr(a.varde)}` : ''} den ${new Date(a.datum + 'T12:00:00Z').toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', timeZone: 'Europe/Stockholm' })}.`]); });
    const om3 = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    const kal = await Promise.all(syms.slice(0, 25).map((s) => once(cache, 'k:' + s, () => internal(kalenderHandler, '/api/kalender?s=' + encodeURIComponent(s)))));
    for (const k of kal.filter(Boolean)) if (k.rapport && k.rapport > idag && k.rapport <= om3) vakt.push([`${namn(k.sym)} lämnar rapport ${new Date(k.rapport + 'T12:00:00Z').toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Stockholm' })}`, k.rapportUppskattad ? 'Datumet är preliminärt.' : 'Kursen brukar röra sig mer än vanligt runt rapporter.']);
  }

  const fornamn = String(m.namn || '').split(' ')[0];
  const G = '#4CC38A', R = '#F07167', C = (n) => (n > 0 ? G : n < 0 ? R : '#C9CDD4');
  const dagTxt = new Date().toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Stockholm' });
  const subject = `Din portfölj i dag: ${sgn(diff)}${kr(diff)} (${pctTxt(pct)})`;
  const top = rader.slice(0, 5);
  const html = `<!doctype html><html><head><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body style="margin:0;background:#050608;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#E8EAED">
  <div style="max-width:600px;margin:0 auto;padding:24px 12px">
   <div style="background:#0B0C10;border:1px solid #1E2026;border-radius:22px;overflow:hidden">
    <div style="padding:22px 26px 24px;background-image:radial-gradient(120% 140% at 100% 0%,rgba(255,90,0,.3),rgba(255,90,0,0) 60%)">
      <table style="width:100%;border-collapse:collapse"><tr><td style="font-size:15px;font-weight:800;letter-spacing:-.02em;color:#E8EAED">FINANSKOLLEN<span style="color:#FF5A00">.</span></td><td style="text-align:right;font-size:12px;color:#C9CDD4">${esc(dagTxt)}</td></tr></table>
      <p style="margin:20px 0 2px;font-size:15px;color:#C9CDD4">Din portfölj i dag${fornamn ? ', ' + esc(fornamn) : ''}</p>
      <p style="margin:0;font-size:40px;font-weight:800;letter-spacing:-.03em;color:${C(diff)}">${sgn(diff)}${kr(diff)} <span style="font-size:18px;font-weight:600">${pctTxt(pct)}</span></p>
      <p style="margin:6px 0 0;font-size:13px;color:#C9CDD4">Värde nu ${kr(nu)}${omxP != null ? ` · OMXS30 ${pctTxt(omxP)}` : ''}</p>
    </div>
    ${top.length ? `<div style="padding:16px 26px;border-top:1px solid #1E2026"><p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#E8EAED">Därför rörde den sig</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${top.map((r, i) => `<tr><td style="padding:9px 0;${i ? 'border-top:1px solid #1E2026' : ''}">${esc(namn(r.s))}</td><td style="padding:9px 0;text-align:right;color:${C(r.p)};${i ? 'border-top:1px solid #1E2026' : ''}">${pctTxt(r.p)}</td><td style="padding:9px 0;width:96px;text-align:right;font-weight:700;color:${C(r.k)};${i ? 'border-top:1px solid #1E2026' : ''}">${sgn(r.k)}${kr(r.k)}</td></tr>`).join('')}</table></div>` : ''}
    ${vakt.length ? `<div style="padding:16px 26px;border-top:1px solid #1E2026"><p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#E8EAED">Riskvakten</p>
      ${vakt.slice(0, 6).map(([t, s2], i) => `<div style="padding:9px 0;${i ? 'border-top:1px solid #1E2026' : ''}"><div style="font-size:14px;color:#E8EAED">${esc(t)}</div><div style="font-size:12.5px;color:#8B919B;margin-top:2px">${esc(s2)}</div></div>`).join('')}</div>` : ''}
    <div style="padding:22px 26px;border-top:1px solid #1E2026;text-align:center"><a href="${SITE}/portfolj" style="display:inline-block;background:#FF5A00;color:#fff;text-decoration:none;padding:13px 26px;border-radius:12px;font-weight:700;font-size:14px">Öppna portföljen</a></div>
    <div style="padding:16px 26px 20px;border-top:1px solid #1E2026;font-size:12px;line-height:1.6;color:#6B717B">Varje börsdag när Stockholmsbörsen stängt · <a href="${SITE}/konto" style="color:#8B919B">Ändra eller avsluta</a><br>
      Kurser från Yahoo Finance med dagens växelkurs${usOpen ? '. Amerikanska aktier handlas fortfarande, för dem gäller kursen när brevet skickades' : ''}${saknas.length ? `. Kurs saknas för ${esc(saknas.map(namn).join(', '))}` : ''}. Inga köptips.</div>
   </div>
  </div></body></html>`;
  const text = [`Din portfölj i dag${fornamn ? ', ' + fornamn : ''}: ${sgn(diff)}${kr(diff)} (${pctTxt(pct)}). Värde nu ${kr(nu)}.`, omxP != null ? `OMXS30: ${pctTxt(omxP)}.` : '', '', ...top.map((r) => `${namn(r.s)}: ${pctTxt(r.p)}, ${sgn(r.k)}${kr(r.k)}`), vakt.length ? '\nRiskvakten:' : '', ...vakt.slice(0, 6).map(([t, s2]) => `- ${t}. ${s2}`), '', `${SITE}/portfolj`, `Ändra eller avsluta: ${SITE}/konto`].filter((x) => x !== '').join('\n');
  return { subject, html, text };
}

// Måndag–fredag 16.45 UTC, alltså 17.45 svensk vintertid och 18.45 sommartid, efter att Stockholmsbörsen stängt
export const config = { schedule: '45 16 * * 1-5' };
