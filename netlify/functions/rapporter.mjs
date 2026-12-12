import { cached, cleanSymbol } from '../lib/finnhub.mjs';
import { yahoo } from '../lib/yahoo.mjs';
import { buildReports, typesBatches } from '../lib/reports.mjs';

// GET /api/rapporter?s=VOLV-B.ST  →  försäljning, resultat, balans och kassaflöde per år och kvartal
// Källa: Yahoo Finance. Det som inte finns skickas som null och visas som saknat.
// Yahoo ändrar ibland vad som krävs, så flera vägar provas i tur och ordning.
const WAYS = [
  { host: 'https://query2.finance.yahoo.com' },
  { host: 'https://query1.finance.yahoo.com', withCrumb: true },
  { host: 'https://query2.finance.yahoo.com', withCrumb: true },
  { host: 'https://query1.finance.yahoo.com' }
];

export default async (req) => {
  const sym = cleanSymbol(new URL(req.url).searchParams.get('s'));
  if (!sym) return json({ error: 'bad_request', status: 400 }, 400);
  const now = Math.floor(Date.now() / 1000);
  const base = { period1: now - 7 * 365 * 86400, period2: now + 86400 };
  const fel = []; const t0 = Date.now();
  for (const w of WAYS) {
    if (Date.now() - t0 > 6500) break;
    try {
      const parts = await Promise.all(typesBatches().map((type) => yahoo(`/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}`, { ...base, type }, { ...w, timeoutMs: 4500 })));
      const d = { timeseries: { result: parts.flatMap((p) => p?.timeseries?.result || []) } };
      const r = buildReports(d);
      if (r.ar.length || r.kvartal.length) return cached({ sym, ...r, kalla: 'Yahoo Finance', hamtad: new Date().toISOString() }, 12 * 3600);
      const res = d.timeseries.result;
      fel.push(`${w.host.slice(8, 14)}${w.withCrumb ? '+crumb' : ''}: tomt svar (${res.length} serier) med data: ${res.filter((x) => (x[x.meta?.type?.[0]] || []).some(Boolean)).map((x) => x.meta.type[0]).join(',')}`);
      break;
    } catch (e) { fel.push(`${w.host.slice(8, 14)}${w.withCrumb ? '+crumb' : ''}: ${String(e?.message || e).slice(0, 200)}`); }
  }
  console.error('[rapporter]', sym, fel.join(' | '));
  return json({ error: 'no_data', status: 404, detalj: fel }, 404);
};

const json = (d, status) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const config = { path: '/api/rapporter' };
