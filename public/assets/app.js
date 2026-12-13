/* Finanskollen. All data hämtas live via våra API-funktioner (/api/*), som i sin tur hämtar från Yahoo Finance, Finnhub och Finansinspektionen.
   Ingen exempeldata: saknas något visas det som saknat. */

/* ================= Språk ================= */
// Svenska är grundspråket. På engelska byts all text ut efter att sidan ritats (se Översättning längre ner).
const LANG = (() => { try { return localStorage.getItem('mk-lang') === 'en' ? 'en' : 'sv'; } catch { return 'sv'; } })();
const L = LANG === 'en' ? 'en-GB' : 'sv-SE';
const EN = LANG === 'en';
document.documentElement.lang = LANG;

/* ================= Hjälpfunktioner ================= */
// Formaterare skapas en gång och återanvänds. Att skapa en ny för varje tal eller datum är mycket långsammare.
const NFC = {}; const nfmt = (d) => (NFC[d] ||= new Intl.NumberFormat(L, { minimumFractionDigits: d, maximumFractionDigits: d }));
const DAYF = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' });
const dayKey = (d) => { try { return DAYF.format(d); } catch { return 'Invalid Date'; } };
const HMF = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' });
const DAGF = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (n, d = 2) => { if (n == null) return '–'; const r = Math.abs(n).toFixed(d); return (Number(r) === 0 ? '' : n > 0 ? '+' : '−') + r.replace('.', EN ? '.' : ',') + ' %'; };
const tone = (n) => (n == null ? '' : n >= 0 ? 'up' : 'down');
const kr = (n) => (n == null ? '–' : nfmt(2).format(Number(n)));
const cur = (c) => (c === 'SEK' ? (EN ? 'SEK' : 'kr') : c || '');
const LV = { 1: { t: 'Låg', c: 'up' }, 2: { t: 'Medel', c: 'warn' }, 3: { t: 'Hög', c: 'down' } };
const lvlOf = (p) => (p == null ? null : p <= 3 ? 1 : p <= 6 ? 2 : 3);
const $ = (sel, root = document) => root.querySelector(sel);
const short = (sym) => sym.replace('^', '').split('.')[0].split('-')[0].slice(0, 4);
const clock = (iso) => { try { return new Date(iso).toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' }); } catch { return ''; } };
const when = (iso) => {
  const d = new Date(iso); if (!iso || isNaN(d)) return '';
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });
  const day = d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });
  return day === today ? clock(iso) : d.toLocaleDateString(L, { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' }) + ' ' + clock(iso);
};

/* ================= Flaggor: var aktien handlas och var nyheten kommer ifrån ================= */
const fv = (a, b, c) => `<rect width="10" height="20" fill="${a}"/><rect x="10" width="10" height="20" fill="${b}"/><rect x="20" width="10" height="20" fill="${c}"/>`;
const fh = (a, b, c) => `<rect width="30" height="7" fill="${a}"/><rect y="6.67" width="30" height="6.67" fill="${b}"/><rect y="13.33" width="30" height="6.67" fill="${c}"/>`;
const nord = (bg, c1, c2, x = 9) => `<rect width="30" height="20" fill="${bg}"/>${c2 ? `<path d="M${x - 1.5} 0h6v20h-6zM0 7h30v6H0z" fill="${c1}"/><path d="M${x} 0h3v20h-3zM0 8.5h30v3H0z" fill="${c2}"/>` : `<path d="M${x} 0h3.5v20H${x}zM0 8.25h30v3.5H0z" fill="${c1}"/>`}`;
const star = (cx, cy, r, f) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.42 : r; p.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`); } return `<polygon points="${p.join(' ')}" fill="${f}"/>`; };
const UNION = '<rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#FFF" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.4"/><path d="M13 0h4v20h-4zM0 8h30v4H0z" fill="#FFF"/><path d="M13.8 0h2.4v20h-2.4zM0 8.8h30v2.4H0z" fill="#C8102E"/>';
const FLAG = {
  SE: { sv: 'Sverige', en: 'Sweden', d: nord('#006AA7', '#FECC00') },
  NO: { sv: 'Norge', en: 'Norway', d: nord('#BA0C2F', '#FFF', '#00205B') },
  DK: { sv: 'Danmark', en: 'Denmark', d: nord('#C8102E', '#FFF') },
  FI: { sv: 'Finland', en: 'Finland', d: nord('#FFF', '#002F6C') },
  IS: { sv: 'Island', en: 'Iceland', d: nord('#02529C', '#FFF', '#DC1E35') },
  US: { sv: 'USA', en: 'United States', d: `<rect width="30" height="20" fill="#FFF"/>${[0, 2, 4, 6, 8, 10, 12].map((i) => `<rect y="${(i * 20 / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#B22234"/>`).join('')}<rect width="13" height="10.77" fill="#3C3B6E"/>${[[2.5, 2.5], [6.5, 2.5], [10.5, 2.5], [4.5, 5.4], [8.5, 5.4], [2.5, 8.3], [6.5, 8.3], [10.5, 8.3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.75" fill="#FFF"/>`).join('')}` },
  GB: { sv: 'Storbritannien', en: 'United Kingdom', d: UNION },
  DE: { sv: 'Tyskland', en: 'Germany', d: fh('#000', '#DD0000', '#FFCE00') },
  NL: { sv: 'Nederländerna', en: 'Netherlands', d: fh('#AE1C28', '#FFF', '#21468B') },
  AT: { sv: 'Österrike', en: 'Austria', d: fh('#C8102E', '#FFF', '#C8102E') },
  FR: { sv: 'Frankrike', en: 'France', d: fv('#002654', '#FFF', '#CE1126') },
  IT: { sv: 'Italien', en: 'Italy', d: fv('#009246', '#FFF', '#CE2B37') },
  IE: { sv: 'Irland', en: 'Ireland', d: fv('#169B62', '#FFF', '#FF883E') },
  BE: { sv: 'Belgien', en: 'Belgium', d: fv('#000', '#FDDA24', '#EF3340') },
  ES: { sv: 'Spanien', en: 'Spain', d: '<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/>' },
  CH: { sv: 'Schweiz', en: 'Switzerland', d: '<rect width="30" height="20" fill="#DA291C"/><path d="M13 4h4v12h-4zM9 8h12v4H9z" fill="#FFF"/>' },
  JP: { sv: 'Japan', en: 'Japan', d: '<rect width="30" height="20" fill="#FFF"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>' },
  CN: { sv: 'Kina', en: 'China', d: `<rect width="30" height="20" fill="#EE1C25"/>${star(6, 6, 3.6, '#FFDE00')}` },
  HK: { sv: 'Hongkong', en: 'Hong Kong', d: `<rect width="30" height="20" fill="#DE2910"/>${star(15, 10, 5.5, '#FFF')}` },
  CA: { sv: 'Kanada', en: 'Canada', d: `<rect width="30" height="20" fill="#FFF"/><rect width="7.5" height="20" fill="#D52B1E"/><rect x="22.5" width="7.5" height="20" fill="#D52B1E"/>${star(15, 10.5, 5, '#D52B1E')}` },
  AU: { sv: 'Australien', en: 'Australia', d: `<rect width="30" height="20" fill="#012169"/><g transform="scale(0.5)">${UNION}</g>${star(7.5, 15, 2.6, '#FFF')}${star(23, 6, 1.6, '#FFF')}${star(25, 14, 1.6, '#FFF')}${star(20, 11, 1.6, '#FFF')}` }
};
const SUFFIX = { ST: 'SE', OL: 'NO', CO: 'DK', HE: 'FI', IC: 'IS', DE: 'DE', F: 'DE', BE: 'DE', MU: 'DE', SG: 'DE', HM: 'DE', DU: 'DE', HA: 'DE', L: 'GB', IL: 'GB', PA: 'FR', AS: 'NL', BR: 'BE', SW: 'CH', VX: 'CH', MI: 'IT', MC: 'ES', IR: 'IE', VI: 'AT', TO: 'CA', V: 'CA', NE: 'CA', CN: 'CA', T: 'JP', HK: 'HK', SS: 'CN', SZ: 'CN', AX: 'AU' };
const US_IDX = /^\^(GSPC|IXIC|DJI|NDX|RUT|VIX)$/;
function landOf(sym) {
  sym = String(sym || '').toUpperCase();
  if (!sym || /=X$|=F$/.test(sym) || /-(USD|EUR|SEK)$/.test(sym)) return null;
  if (sym.startsWith('^')) return /^\^OMX/.test(sym) ? 'SE' : US_IDX.test(sym) ? 'US' : null;
  const m = sym.match(/\.([A-Z]{1,2})$/);
  return m ? SUFFIX[m[1]] || null : 'US';
}
const landName = (code) => (FLAG[code] ? FLAG[code][LANG] : '');
function flag(code, cls = '') {
  const f = FLAG[code];
  if (!f) return `<span class="cflag globe ${cls}" role="img" aria-label="${LANG === 'en' ? 'International' : 'Internationell'}" title="${LANG === 'en' ? 'International' : 'Internationell'}">${svg('globe', 11)}</span>`;
  return `<span class="cflag ${cls}" role="img" aria-label="${esc(f[LANG])}" title="${esc(f[LANG])}"><svg viewBox="0 0 30 20" preserveAspectRatio="none" aria-hidden="true">${f.d}</svg></span>`;
}
const symFlag = (sym, cls) => { const c = landOf(sym); return c ? flag(c, cls) : ''; };
// Avatar med liten flagga i hörnet
// Fonder har koder som 0P0000O4CX, så där visas namnets initialer i stället
const namnInit = (n) => String(n || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]).join('').toUpperCase();
const av = (sym, label, namn) => `<span class="avatar">${esc(label || (/^0P/.test(sym) && namn ? namnInit(namn) : short(sym)))}${symFlag(sym, 'on-avatar')}</span>`;
// Nyhetens ursprung: svenska bolagsnyheter, aktiens land, annars källan
const SRC_LAND = [[/reuters|financial times|\bft\b|bbc|guardian|economist|telegraph|city a\.?m/i, 'GB'], [/cnbc|marketwatch|bloomberg|yahoo|seeking ?alpha|business insider|benzinga|motley|wall street|wsj|barron|forbes|fox business|cnn|associated press|\bap\b|investing\.com|zacks|thestreet|nasdaq|globenewswire|business ?wire|pr ?newswire|accesswire/i, 'US'], [/dagens industri|\bdi\b|di\.se|affärsvärlden|placera|svd|svenska dagbladet|dn\.se|dagens nyheter|aftonbladet|expressen|privata affärer|realtid|finwire|omni|sverigesradio|svt|breakit|börsvärlden|cision|mfn|tt nyhetsbyrån/i, 'SE'], [/handelsblatt|faz|spiegel|boerse|börse/i, 'DE'], [/les echos|le monde|figaro/i, 'FR'], [/e24|dagens næringsliv|finansavisen/i, 'NO'], [/børsen|borsen/i, 'DK'], [/nikkei/i, 'JP'], [/south china|scmp/i, 'HK']];
function newsLand(n, region, sym) {
  if (sym) return landOf(sym);
  if (region === 'se') return 'SE';
  const src = `${n.kalla || ''} ${(() => { try { return new URL(n.lank).hostname; } catch { return ''; } })()}`;
  for (const [re, c] of SRC_LAND) if (re.test(src)) return c;
  if (/\.se$/.test(src.trim())) return 'SE';
  return null;
}

const ICON = {
  scale: 'M12 4v16M5 8h14M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0zM8 20h8',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-6',
  build: 'M4 20V8l6-4 6 4v12M16 12h4v8M8 10h4M8 14h4',
  line: 'M3 17l5-6 4 3 8-9',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  bars: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  note: 'M6 4h9l4 4v12H6zM14 4v5h5M9 13h7M9 16h5',
  home: 'M4 11l8-7 8 7v9H4z',
  search: 'M11 5a6 6 0 1 0 0.01 0M20 20l-4.5-4.5',
  news: 'M5 5h11v14H6a1 1 0 0 1-1-1zM16 9h3v9a1 1 0 0 1-2 0V9M8 9h5M8 12h5M8 15h3',
  star: 'M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4-3.9-3.8 5.4-.8z',
  logo: 'M4 17l5-6 4 3 7-9',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  globe: 'M12 3a9 9 0 1 0 0.01 0M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  chat: 'M4 5h16v11H9l-5 4z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  pie: 'M12 3v9h9M12 3a9 9 0 1 0 9 9',
  play: 'M4 19V9M10 19V5M16 19v-7M22 19H2',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  compare: 'M8 4v16M16 4v16M4 9h8M12 15h8',
  list: 'M4 6h16M4 12h16M4 18h10',
  check: 'M5 12l5 5 9-10',
  share: 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  plus: 'M12 5v14M5 12h14',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  calendar: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4',
  chart: 'M4 19h16M7 15l3-4 3 2 4-6',
  panel: 'M4 5h16v14H4zM9 5v14',
  chevL: 'M14 7l-5 5 5 5',
  chevR: 'M10 7l5 5-5 5',
  menu: 'M4 7h16M4 12h16M4 17h16'
};
// Bara vanliga webblänkar släpps igenom (inga javascript:- eller data:-länkar)
const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };
const svg = (name, size = 20, stroke = 'currentColor') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[name] || ICON.news}"></path></svg>`;

/* ================= Live-data ================= */
const memo = new Map();
async function api(path, ttlMs = 60e3) {
  const hit = memo.get(path);
  if (hit && Date.now() - hit.t < ttlMs) return hit.p;
  const p = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(path, { signal: ctrl.signal, headers: { accept: 'application/json' } });
      const body = await res.json().catch(() => null);
      return res.ok ? body : { error: body?.error || 'upstream', status: res.status };
    } catch { return { error: 'network' }; } finally { clearTimeout(timer); }
  })();
  memo.set(path, { t: Date.now(), p });
  const v = await p;
  if (!v || v.error) memo.delete(path); // misslyckade svar sparas inte
  return v;
}
// Finansinspektionens register svarar ibland långsamt första gången. Då provas samma fråga en gång till.
async function apiRetry(path, ttlMs) {
  const v = await api(path, ttlMs);
  if (!v || !v.error || v.error === 'no_data') return v;
  await new Promise((ok) => setTimeout(ok, 1500));
  return api(path, ttlMs);
}
// Datakällan taggar ibland nyheter med ett bolag som bara nämns i förbigående eller inte alls.
// Vi visar bara nyheter där bolagets namn eller ticker står i rubriken eller ingressen.
const NAME_NOISE = /\b(inc|corp|corporation|company|co|ltd|limited|plc|ab|publ|asa|oyj|abp|a\/s|as|se|sa|nv|ag|holdings?|group|class|ser|series|the)\b\.?/gi;
function relevantNews(n, namn, sym) {
  if (!n || n.error || !Array.isArray(n.items)) return n;
  const words = String(namn || '').replace(/\([^)]*\)/g, ' ').replace(NAME_NOISE, ' ').split(/[\s,.&-]+/).filter((w) => w.length >= 3);
  const tick = String(sym || '').replace(/\.[A-Z]{1,3}$/, '').split('-')[0];
  const amp = String(namn || '').match(/\b(\w)\s*&\s*(\w)\b/);
  const keys = [words[0], amp ? `${amp[1]}&${amp[2]}` : null].filter(Boolean).map((w) => w.toLowerCase());
  const tickRe = tick.length >= 2 ? new RegExp(`(^|[^A-Za-z])${tick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`) : null;
  if (!keys.length && !tickRe) return n;
  const hit = (x) => { const t = `${x.rubrik || ''} ${x.text || ''}`; const lo = t.toLowerCase(); return keys.some((k) => lo.includes(k)) || (tickRe && tickRe.test(t)); };
  return { ...n, items: n.items.filter(hit) };
}
const liveTag = (iso) => `<span class="pill outline" title="Hämtat live från datakällan">● Live · ${esc(clock(iso))}</span>`;
const ERR = {
  no_key: 'API-nyckeln saknas i Netlify.',
  no_access: 'Datakällorna ger oss inte tillgång till det här värdepappret just nu.',
  no_data: 'Vi hittade ingen data för det här värdepappret. Kontrollera tickern, till exempel VOLV-B.ST för Volvo B.',
  limit: 'Datakällans gräns för antal anrop är nådd. Vänta en minut och prova igen.'
};
const errText = (r) => ERR[r?.error] || 'Datakällan svarar inte just nu. Prova igen om en stund.';
const loading = (txt = 'Hämtar …') => `<div class="empty" aria-busy="true">${esc(txt)}</div>`;
const nf = (n, d) => nfmt(d).format(Number(n));
const mny = (n, c = 'SEK') => { if (n == null) return '–'; const a = Math.abs(n); const u = cur(c); return a >= 1e9 ? `${nf(n / 1e9, 1)} ${EN ? 'bn' : 'mdr'} ${u}` : a >= 1e6 ? `${nf(n / 1e6, 1)} ${EN ? 'm' : 'mn'} ${u}` : `${nf(n, 0)} ${u}`; };
const pc = (n) => (n == null ? '–' : nf(n, 2) + ' %');
const dag = (d) => { try { return DAGF.format(new Date(d + 'T12:00:00')).replace('.', ''); } catch { return d || ''; } };
const isSwedish = (sym) => /\.ST$/.test(sym);

/* ================= Marknaden: börsfonder som följer index ================= */
const MARKET = [
  { sym: '^OMX', kort: 'OMX', namn: 'OMX Stockholm 30', sub: 'Stockholmsbörsen', enhet: 'poäng' },
  { sym: 'EWD', namn: 'Sverige', sub: 'iShares MSCI Sweden' },
  { sym: 'SPY', namn: 'USA, S&P 500', sub: 'SPDR S&P 500' },
  { sym: 'QQQ', namn: 'Nasdaq 100', sub: 'Invesco QQQ' },
  { sym: 'DIA', namn: 'Dow Jones', sub: 'SPDR Dow Jones' },
  { sym: 'GLD', namn: 'Guld', sub: 'SPDR Gold Shares' },
  { sym: 'USO', namn: 'Olja', sub: 'United States Oil Fund' }
];

// Har aktien handlats i dag? Före börsöppning skickar källan gårdagens förändring, och den ska inte räknas som i dag.
const sthlmDay = (d) => dayKey(new Date(d));
const tradedToday = (tid) => !!tid && sthlmDay(tid) === sthlmDay(Date.now());
const dayShort = (iso) => new Date(iso).toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' });
const d1Label = (d1, tid) => `${pct(d1)} ${tid && !tradedToday(tid) ? dayShort(tid) : EN ? 'today' : 'i dag'}`;
async function getQuotes(syms) {
  const out = {};
  const list = [...new Set(syms)];
  if (!list.length) return out;
  // Servern tar max 12 tickers per anrop, så längre listor delas upp
  const chunks = [];
  for (let i = 0; i < list.length; i += 12) chunks.push(list.slice(i, i + 12));
  const res = await Promise.all(chunks.map((c) => api('/api/quote?s=' + c.map(encodeURIComponent).join(','), 30e3)));
  for (const r of res) {
    if (r?.quotes) { out.__hamtad = out.__hamtad || r.hamtad; for (const q of r.quotes) out[q.sym] = { ...q, idag: tradedToday(q.tid) }; }
    else out.__error = out.__error || r;
  }
  if (out.__hamtad) delete out.__error;
  return out;
}

/* ================= Bevakningslista (sparas i webbläsaren) ================= */
const WKEY = 'mk-bevakning-v3';
const NKEY = 'mk-namn';
const DEFAULT_WATCH = ['VOLV-B.ST', 'INVE-B.ST', 'AAPL', 'NVDA', 'SPY'];
const DEFAULT_NAMES = { AAPL: 'Apple', MSFT: 'Microsoft', NVDA: 'Nvidia', TSLA: 'Tesla', SPY: 'SPDR S&P 500 ETF', EWD: 'iShares MSCI Sweden ETF', QQQ: 'Invesco QQQ', 'VOLV-B.ST': 'Volvo B', 'EVO.ST': 'Evolution', 'SAAB-B.ST': 'Saab B', 'INVE-B.ST': 'Investor B', 'ERIC-B.ST': 'Ericsson B', '^OMX': 'OMX Stockholm 30' };
const readLS = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch { return fb; } };
const KKEY = 'mk-koll'; // val för insyns- och blankningslarm och vad man redan sett
// Varje del sparas för sig. Bara det som ändrats i just den här fliken skickas, så en äldre flik eller enhet kan aldrig skriva över något den inte själv ändrat.
const PRKEY = 'mk-profil'; // profilsidan: färg, ISK-belopp, dagens portföljbrev, Riskvakten, tema och språk
const FIELD = { [PRKEY]: 'profil', [WKEY]: 'bevakning', 'mk-larm': 'larm', 'mk-portfolj': 'portfolj', 'mk-ova': 'ova', 'mk-koll': 'koll', 'mk-anteckningar': 'anteckningar', 'mk-ritningar': 'ritningar' };
const DIRTY = new Set();
// Senaste version av varje del som den här fliken vet att kontot har. Används för att räkna ut vad man själv ändrat.
const SNAP = {};
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
function mergeField(f, cloud, local, snap) {
  if (cloud === undefined || snap === undefined) return local;
  if (f === 'bevakning' && Array.isArray(cloud) && Array.isArray(local) && Array.isArray(snap)) {
    const removed = new Set(snap.filter((x) => !local.includes(x))); const added = local.filter((x) => !snap.includes(x));
    const out = cloud.filter((x) => !removed.has(x)); for (const x of added) if (!out.includes(x)) out.push(x); return out;
  }
  if (f === 'portfolj' && Array.isArray(cloud) && Array.isArray(local) && Array.isArray(snap)) {
    const key = (x) => x.id || JSON.stringify(x); const sm = new Map(snap.map((x) => [key(x), JSON.stringify(x)])); const lm = new Map(local.map((x) => [key(x), x]));
    const out = cloud.filter((x) => !(sm.has(key(x)) && !lm.has(key(x)))).map((x) => (lm.has(key(x)) && JSON.stringify(lm.get(key(x))) !== sm.get(key(x)) ? lm.get(key(x)) : x));
    for (const x of local) if (!sm.has(key(x)) && !out.some((y) => key(y) === key(x))) out.push(x); return out;
  }
  if ((f === 'larm' || f === 'anteckningar' || f === 'ritningar' || f === 'profil' || f === 'koll') && cloud && local && snap && typeof cloud === 'object' && !Array.isArray(cloud)) {
    const out = { ...cloud }; for (const k of Object.keys(snap)) if (!(k in local)) delete out[k];
    for (const [k, v] of Object.entries(local)) if (JSON.stringify(v) !== JSON.stringify(snap[k])) out[k] = v; return out;
  }
  return local;
}
const getProfil = () => { const v = readLS(PRKEY, {}); return v && typeof v === 'object' ? v : {}; };
const setProfil = (o) => writeLS(PRKEY, { ...getProfil(), ...o });
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat läge */ } const f = FIELD[k]; if (f && !SYNCING) { DIRTY.add(f); saveCloud(); } };
let SYNCING = false;
const LKEY = 'mk-larm';
const getLarm = () => { const v = readLS(LKEY, {}); return v && typeof v === 'object' ? v : {}; };
const getWatch = () => { const v = readLS(WKEY, null); return Array.isArray(v) ? v : DEFAULT_WATCH.slice(); };
const nameOf = (sym) => readLS(NKEY, {})[sym] || DEFAULT_NAMES[sym] || sym;
function rememberName(sym, namn) { if (!sym || !namn || namn === sym) return; const m = readLS(NKEY, {}); m[sym] = namn; writeLS(NKEY, m); }
// Besökare utan konto: be dem skapa ett konto och kom tillbaka hit efteråt
function askLogin(what = 'bevaka aktier') {
  if (!locked()) return false;
  writeLS('mk-efter-login', location.pathname + location.search);
  toast(`Skapa ett gratis konto för att ${what}`, 'Det tar en halv minut. Du kommer tillbaka hit efteråt.');
  navigate('/konto?ny=1');
  return true;
}
function toggleWatch(sym, namn) {
  const w = getWatch(); const i = w.indexOf(sym);
  if (i >= 0) w.splice(i, 1); else { w.push(sym); rememberName(sym, namn); }
  writeLS(WKEY, w);
  return w.includes(sym);
}

/* ================= Gemensamma delar ================= */
const NAV = [
  { group: 'Översikt', items: [
    { id: 'oversikt', href: '/oversikt', label: 'Översikt', icon: 'home' },
    { id: 'varlden', href: '/varlden', label: 'Världen', icon: 'globe' },
    { id: 'nyheter', href: '/nyheter', label: 'Nyheter', icon: 'news' },
    { id: 'portfolj', href: '/portfolj', label: 'Min portfölj', icon: 'pie' }
  ] },
  { group: 'Börsen', items: [
    { id: 'sok', href: '/sok', label: 'Bolag', icon: 'search' },
    { id: 'aktier', href: '/aktier', label: 'Utforska', icon: 'list' },
    { id: 'jamfor', href: '/jamfor', label: 'Jämför', icon: 'compare' },
    { id: 'bevakning', href: '/bevakning', label: 'Bevakning', icon: 'star', badge: true }
  ] },
  { group: 'Konto', items: [{ id: 'konto', href: '/konto', label: 'Logga in', icon: 'user' }, { id: 'start', href: '/start', label: 'Startsidan', icon: 'logo' }, { id: 'om', href: '/om', label: 'Om oss', icon: 'info' }] }
];

function sidebar(active) {
  const watchCount = getWatch().length;
  return `
  <nav class="nav" aria-label="Huvudmeny">
    <a class="brand" href="/" data-link aria-label="Finanskollen">
      <span class="brand-word" aria-hidden="true">FINANSKOLLEN<span>.</span></span>
    </a>
    <button type="button" class="nav-hide" data-navtoggle aria-label="${EN ? 'Hide menu' : 'Dölj menyn'}" title="${EN ? 'Hide menu' : 'Dölj menyn'}">${svg('chevL', 18)}</button>
    ${NAV.map((g) => `
      <div class="nav-group">
        <span class="nav-label">${g.group}</span>
        ${g.items.map((it) => `
          <a class="nav-link" href="${it.href}" data-link ${it.id === active ? 'aria-current="page"' : ''}>
            ${svg(it.icon)}<span>${it.id === 'konto' && ACC.user ? 'Mitt konto' : it.label}</span>${it.badge && watchCount && !locked() ? `<span class="nav-badge">${watchCount}</span>` : ''}
          </a>`).join('')}
      </div>`).join('')}
    <button type="button" class="nav-install" data-installapp ${canInstall() ? '' : 'hidden'}>${svg('plus', 16)}<span>${EN ? 'Install the app' : 'Installera appen'}</span></button>
    <div class="nav-theme"><span class="nav-label">${EN ? 'Appearance' : 'Utseende'}</span>${themeSwitch(true)}</div>
    ${isAdmin() ? `<div class="nav-group"><span class="nav-label">Ägare</span><a class="nav-link" href="/statistik" data-link ${active === 'statistik' ? 'aria-current="page"' : ''}>${svg('chart')}<span>Statistik</span></a></div>` : ''}
  </nav>`;
}

function topbar(crumbs, withSearch = true) {
  const parts = crumbs.map((c, i) => (i === crumbs.length - 1 ? `<span class="here">${esc(c[0])}</span>` : `<a href="${c[1]}" data-link>${esc(c[0])}</a><span>/</span>`)).join('');
  return `
  <div class="topbar">
    <nav class="sr-only" aria-label="${EN ? 'You are here' : 'Du är här'}">${parts}</nav>
    ${langSwitch()}
    ${withSearch ? `
    <form class="searchbar" role="search" data-topsearch>
      ${svg('search', 18, '#6B6F76')}
      <label class="sr-only" for="topq">Sök bolag eller ticker</label>
      <input id="topq" name="q" type="search" placeholder="Sök bolag eller ticker" autocomplete="off">
      <button class="btn small" type="submit">Sök</button>
    </form>` : ''}
  </div>`;
}

const footer = (extra = '') =>
  `<footer class="foot"><nav class="foot-links" aria-label="Om sidan"><a href="/om" data-link>Om oss</a><a href="/integritet" data-link>Integritet</a><a href="/ordlista" data-link>Ordlista</a><a href="/metod" data-link>Så räknas riskkollen</a></nav>${extra}</footer>`;

/* ================= Nyheter ================= */
async function getNews(region) {
  const r = await api(`/api/news?region=${region}`, 5 * 60e3);
  if (r?.items) return { ok: true, hamtad: r.hamtad, items: r.items.map((n) => prepNews(n, region)), ingenAtkomst: !!r.ingenAtkomst };
  return { ok: false, error: r, items: [] };
}
// Vad en nyhet handlar om, utifrån rubrik och ingress. Används för att sortera och filtrera.
const TOPICS = [
  ['Vinstvarning', /vinstvarning|profit warning|sänker (sin )?prognos|cuts? (its )?(guidance|forecast|outlook)|lowers (its )?(guidance|forecast|outlook)/i, 5],
  ['Rapport', /rapport|kvartal|delårs|bokslut|resultat|earnings|quarter|\bq[1-4]\b|results|eps\b|revenue|omsättning|rörelseresultat/i, 4],
  ['Affär', /förvärv|uppköp|\bbud\b|köper .*(bolag|verksamhet)|avyttr|acquir|merger|takeover|buyout|\bdeal\b|to buy\b|to sell\b/i, 3],
  ['Utdelning', /utdelning|dividend|återköp|buyback|share repurchase/i, 3],
  ['Ledning', /\b(ny|nya|new|interim) (vd|ceo|cfo|ordförande|chairman)\b|avgår|lämnar (som|posten)|steps? down|resign|appoint|utnämn|utses|utsedd|names? .{0,30}\b(ceo|cfo|chairman)\b/i, 2],
  ['Analys', /riktkurs|price target|upgrade|downgrade|uppgrader|nedgrader|analyti?ker|analyst/i, 1]
];
const topicOf = (n) => { const t = `${n.rubrik || ''} ${n.text || ''}`; for (const [k, re, w] of TOPICS) if (re.test(t)) return { amne: k, vikt: w }; return { amne: null, vikt: 0 }; };
const prepNews = (n, region, sym) => ({ ...n, ...topicOf(n), tidTxt: when(n.datum), bolagTxt: (n.bolag || []).join(', '), land: newsLand(n, region, sym) });

// Nyheter visas på det språk de skrevs. Är det ett annat språk än sidans märks rubriken med språket.
const SV_W = /\b(och|att|för|med|på|är|som|av|till|det|inte|från|efter|vd|vinst|ökar|minskar|köper|säljer|aktien|börsen|bolaget|miljoner|kronor)\b/gi;
const EN_W = /\b(the|and|of|to|for|with|on|is|are|from|after|shares|stock|profit|says|its|will|has|new|than)\b/gi;
const newsLangOf = (t) => { const s = String(t || ''); const sv = (s.match(SV_W) || []).length + (/[åäö]/i.test(s) ? 2 : 0); const en = (s.match(EN_W) || []).length; return sv > en ? 'sv' : en > sv ? 'en' : null; };
const langTag = (n) => { const l = newsLangOf(`${n.rubrik || ''} ${n.text || ''}`); return l && l !== LANG ? ` <span class="news-lang" data-noi18n title="${EN ? 'The news is in Swedish' : 'Nyheten är på engelska'}">${EN ? 'SV' : 'EN'}</span>` : ''; };
function newsTitle(n) {
  const u = safeUrl(n.lank);
  return u ? `<a class="news-title" href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none">${esc(n.rubrik)} <span class="sr-only">${EN ? '(opens in a new tab)' : '(öppnas i ny flik)'}</span></a>${langTag(n)}` : `<span class="news-title">${esc(n.rubrik)}</span>${langTag(n)}`;
}
const sourceLink = (n) => { const u = safeUrl(n.lank); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="margin-left:auto;display:inline-flex;gap:6px;align-items:center">Läs hos källan ${svg('ext', 15)}</a>` : ''; };

function frontNewsHTML(data, region) {
  if (!data.ok) return `<div class="empty">${esc(errText(data.error))}</div>`;
  if (!data.items.length) return `<div class="empty">${region === 'se' ? 'Inga nyheter om svenska bolag just nu.' : 'Inga nyheter just nu.'}</div>`;
  const [top, ...rest] = data.items;
  return `
  <div class="split" style="align-items:stretch">
    <article class="wide card dark rings stack" style="gap:12px;padding:26px;justify-content:space-between;min-height:${top.text ? 260 : 190}px">
      <div class="stack" style="gap:12px">
        <div class="meta" style="color:rgba(var(--wt),0.62)"><span class="pill inv src">${flag(top.land)}${esc(top.kalla)}</span><span class="num">${esc(top.tidTxt)}</span>${top.bolagTxt ? `<span>${esc(top.bolagTxt)}</span>` : ''}</div>
        <h3 style="margin:0;font-size:clamp(22px,3vw,30px);font-weight:400;letter-spacing:-0.01em;line-height:1.22">${newsTitle(top)}</h3>
        ${top.text ? `<p class="news-text" style="margin:0;color:rgba(var(--wt),0.75);font-size:15.5px;max-width:640px">${esc(top.text)}</p>` : ''}
      </div>
      <div class="meta" style="color:rgba(var(--wt),0.62)">${sourceLink(top)}</div>
    </article>
    <div class="narrow card" style="padding:10px 22px">
      ${rest.slice(0, 5).map((n) => `
        <div class="row-link" style="align-items:flex-start;gap:14px">
          <span class="grow"><span style="display:block;font-weight:500;line-height:1.35">${newsTitle(n)}</span><span class="small muted num src">${flag(n.land)}${esc(n.tidTxt)} · ${esc(n.kalla)}</span></span>
        </div>`).join('') || '<p class="muted">Inga fler nyheter.</p>'}
    </div>
  </div>
  <p class="small faint" style="margin:8px 0 0">Nyheterna visas på originalspråket, oftast engelska.</p>`;
}

/* ================= Finansinspektionen: insynshandel och blankning ================= */
const FI_DOWN = 'Finansinspektionens register svarar inte just nu. Prova igen om en stund.';
const INT_DOWN = 'Datakällan för insynshandel svarar inte just nu. Prova igen om en stund.';
const INT_LAND = { OL: 'Norge', CO: 'Danmark', HE: 'Finland', DE: 'Tyskland', F: 'Tyskland', L: 'Storbritannien', PA: 'Frankrike', AS: 'Nederländerna', MI: 'Italien', MC: 'Spanien', SW: 'Schweiz', TO: 'Kanada', HK: 'Hongkong', T: 'Japan' };
// Utanför Sverige och USA finns sällan en öppen källa för insynshandel som vi kan hämta. Då säger vi det rakt ut.
const intlMiss = (sym) => { const land = INT_LAND[String(sym).split('.')[1]]; return `Vi har ingen öppen källa för insynshandel i ${land ? `bolag noterade i ${land}` : 'bolag på den här börsen'} ännu. Bolagets egna pressmeddelanden och börsens register visar ledningens affärer.`; };
const intlSrc = (d) => d.us ? 'Källa: anmälningar till den amerikanska finansinspektionen SEC (Form 4) och börsernas blankningsrapporter, via Yahoo Finance.' : 'Källa: Yahoo Finance.';
// Optioner i bolagets program visas för sig och räknas inte som köp av aktier
const tradePill = (t, a) => (a?.option ? '<span class="pill">Option</span>' : `<span class="pill ${t === 'Köp' ? 'up' : t === 'Sälj' ? 'down' : ''}">${esc(t)}</span>`);

function insynRows(list, withBolag) {
  return list.map((a) => `
    <div class="row-link" style="align-items:flex-start;gap:14px">
      <span class="small muted num" style="width:58px;flex:none;padding-top:2px">${esc(dag(a.datum))}</span>
      <span class="grow" style="min-width:0">
        <span style="display:block;font-weight:500">${esc(withBolag ? a.bolag : a.person)}</span>
        <span class="small muted">${esc([withBolag ? a.person : null, a.roll, a.narstaende ? 'närstående' : null, a.program ? 'aktieprogram' : null].filter(Boolean).join(' · '))}</span>
      </span>
      <span class="stack" style="gap:4px;align-items:flex-end;flex:none">${tradePill(a.typ, a)}<span class="small num muted">${a.varde != null ? esc(mny(a.varde, a.valuta)) : a.volym != null ? esc(nf(a.volym, 0)) + ' st' : ''}</span></span>
    </div>`).join('');
}

// När FI inte svarar oss kan läsaren ändå se affärerna direkt i FI:s register
const fiLink = (namn) => `https://marknadssok.fi.se/Publiceringsklient/sv-SE/Search/Search?SearchFunctionType=Insyn&Utgivare=${encodeURIComponent(namn)}&button=search`;
const fiDownHTML = (d) => `<p class="muted" style="margin:0">${FI_DOWN}${d?.fiNamn ? ` <a href="${esc(fiLink(d.fiNamn))}" target="_blank" rel="noopener noreferrer">Se bolagets insynsaffärer hos Finansinspektionen ↗</a>` : ''}</p>`;
function insynHTML(d) {
  if (d?.intl) return insynIntlHTML(d);
  if (!d || d.error) return fiDownHTML(d);
  if (d.saknas) return '<p class="muted" style="margin:0">Vi hittade inte bolaget i Finansinspektionens insynsregister.</p>';
  const list = d.affarer || [];
  if (!list.length) return '<p class="muted" style="margin:0">Inga anmälda insynsaffärer de senaste tolv månaderna.</p>';
  return `<div class="statbar" style="padding:0">
      <div class="stat"><span class="small muted">Köp, 12 mån</span><span class="num">${d.kop.antal} st · ${esc(mny(d.kop.varde, d.valuta))}</span></div>
      <div class="stat"><span class="small muted">Sälj, 12 mån</span><span class="num">${d.salj.antal} st · ${esc(mny(d.salj.varde, d.valuta))}</span></div>
      ${d.optioner?.antal ? `<div class="stat"><span class="small muted">Optioner i program</span><span class="num">${d.optioner.antal} st</span></div>` : ''}
    </div>
    ${d.optioner?.antal ? '<p class="small faint" style="margin:0">Optioner och aktier i bolagets incitamentsprogram visas för sig och räknas inte som köp av aktier.</p>' : ''}
    <div>${insynRows(list.slice(0, 8), false)}</div>
    <p class="small faint" style="margin:0">Källa: Finansinspektionens insynsregister${safeUrl(d.lank) ? `. <a href="${esc(safeUrl(d.lank))}" target="_blank" rel="noopener noreferrer">Se alla affärer hos FI</a>` : ''}. Värdet är antal gånger pris. Köp och sälj av insynspersoner kan ha många skäl och är inget råd.</p>`;
}

function insynIntlHTML(d) {
  if (d.error) return `<p class="muted" style="margin:0">${INT_DOWN}</p>`;
  const list = d.affarer || [];
  if (!list.length) return `<p class="muted" style="margin:0">${d.us ? 'Inga anmälda insynsaffärer de senaste tolv månaderna.' : intlMiss(d.sym)}</p>`;
  return `<div class="statbar" style="padding:0">
      <div class="stat"><span class="small muted">Köp, 12 mån</span><span class="num">${d.kop.antal} st · ${esc(mny(d.kop.varde, d.valuta))}</span></div>
      <div class="stat"><span class="small muted">Sälj, 12 mån</span><span class="num">${d.salj.antal} st · ${esc(mny(d.salj.varde, d.valuta))}</span></div>
    </div>
    <div>${insynRows(list.slice(0, 8), false)}</div>
    <p class="small faint" style="margin:0">${intlSrc(d)}${safeUrl(d.lank) ? ` <a href="${esc(safeUrl(d.lank))}" target="_blank" rel="noopener noreferrer">Se alla affärer</a>.` : ''} Övrigt är till exempel aktier som delats ut som lön, gåvor och lösta optioner. Köp och sälj av insynspersoner kan ha många skäl och är inget råd.</p>`;
}

function blankIntlHTML(d) {
  if (d.error) return `<p class="muted" style="margin:0">${INT_DOWN}</p>`;
  const k = d.kort;
  if (!k || (k.andel == null && k.aktier == null)) return `<p class="muted" style="margin:0">${d.us ? 'Datakällan har inga siffror om blankning för bolaget just nu.' : 'Det finns ingen öppen källa för blankning i det här landet som vi kan visa ännu.'}</p>`;
  const ch = k.aktier != null && k.forraManaden ? (k.aktier / k.forraManaden - 1) * 100 : null;
  return `<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num" style="font-size:34px;letter-spacing:-0.02em">${k.andel != null ? esc(pc(k.andel)) : '–'}</span><span class="muted">av de fritt handlade aktierna är blankade</span></div>
    <div>
      ${k.aktier != null ? `<div class="b-kv"><span>Blankade aktier</span><b class="num">${esc(nf(k.aktier, 0))} st</b></div>` : ''}
      ${ch != null ? `<div class="b-kv"><span>Mot förra rapporten</span><b class="num ${ch > 0 ? 'down' : ch < 0 ? 'up' : ''}">${ch > 0 ? '+' : ''}${esc(nf(ch, 1))} %</b></div>` : ''}
      ${k.dagar != null ? `<div class="b-kv"><span>Dagar att täcka${tip('Dagar att täcka')}</span><b class="num">${esc(nf(k.dagar, 1))}</b></div>` : ''}
      ${k.datum ? `<div class="b-kv"><span>Uppgiften gäller</span><b class="num">${esc(bDate(k.datum))}</b></div>` : ''}
    </div>
    <p class="small faint" style="margin:0">Blankning betyder att någon har lånat och sålt aktier för att tjäna på att kursen faller. I USA rapporteras den totala blankningen två gånger i månaden, men inte vem som blankar. Källa: ${d.us ? 'börsernas blankningsrapporter via ' : ''}Yahoo Finance.</p>`;
}

function blankHTML(d) {
  if (d?.intl) return blankIntlHTML(d);
  if (!d || d.error) return `<p class="muted" style="margin:0">${FI_DOWN}</p>`;
  const b = d.bolag;
  if (!b) return '<p class="muted" style="margin:0">Ingen investerare har en anmäld blankning på 0,5 % eller mer i bolaget just nu.</p>';
  return `<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num" style="font-size:34px;letter-spacing:-0.02em">${esc(pc(b.summa))}</span><span class="muted">av aktierna är blankade av ${b.positioner.length} ${b.positioner.length === 1 ? 'investerare' : 'investerare'} med minst 0,5 % var</span></div>
    <div>${b.positioner.map((x) => `
      <div class="row-link" style="gap:14px"><span class="grow">${esc(x.innehavare)}</span><span class="small muted num">${esc(x.datum ? dag(x.datum) : '')}</span><span class="pill num">${esc(pc(x.procent))}</span></div>`).join('')}</div>
    <p class="small faint" style="margin:0">Blankning betyder att någon har lånat och sålt aktier för att tjäna på att kursen faller. Mindre positioner än 0,5 % syns inte, så den verkliga blankningen kan vara högre. Källa: <a href="${esc(safeUrl(d.lank) || 'https://www.fi.se')}" target="_blank" rel="noopener noreferrer">Finansinspektionens blankningsregister</a>.</p>`;
}

function insynOverviewHTML(d) {
  if (!d || d.error) return `<p class="muted" style="margin:0">${FI_DOWN}</p>`;
  const list = d.storsta?.length ? d.storsta : d.senaste || [];
  if (!list.length) return '<p class="muted" style="margin:0">Inga insynsaffärer den senaste veckan.</p>';
  return `<div>${insynRows(list.slice(0, 6), true)}</div><p class="small faint" style="margin:8px 0 0">Största köpen och försäljningarna i kronor de senaste sju dagarna. Källa: Finansinspektionen.</p>`;
}

function blankOverviewHTML(d) {
  if (!d || d.error) return `<p class="muted" style="margin:0">${FI_DOWN}</p>`;
  const list = d.topp || [];
  if (!list.length) return '<p class="muted" style="margin:0">Inga anmälda blankningspositioner just nu.</p>';
  const max = Math.max(...list.map((b) => b.summa), 1);
  return `<div>${list.slice(0, 6).map((b) => `
    <div class="row-link" style="gap:14px;flex-wrap:wrap">
      <span class="grow" style="min-width:0"><span style="display:block;font-weight:500">${esc(b.emittent)}</span><span class="small muted">${b.positioner.length} ${b.positioner.length === 1 ? 'investerare' : 'investerare'}</span></span>
      <span class="perf-track" style="width:90px;flex:none" aria-hidden="true"><span class="perf-bar neg" style="left:0;width:${(b.summa / max) * 100}%"></span></span>
      <span class="pill num">${esc(pc(b.summa))}</span>
    </div>`).join('')}</div><p class="small faint" style="margin:8px 0 0">Andel av aktierna som är blankade, räknat på positioner från 0,5 %. Källa: Finansinspektionen.</p>`;
}

/* ================= Översikt ================= */
// Startsidan för besökare utan konto: vad Finanskollen är, och en väg in
// Startsidan för den som inte har någon portfölj än: sök, några exempelbolag och vad som gör Finanskollen annorlunda
const START_EX = ['VOLV-B.ST', 'INVE-B.ST', 'SAAB-B.ST', 'ERIC-B.ST', 'NVDA', 'AAPL'];
const visitorHero = () => `
  <section class="card visitor-hero start-hero" aria-labelledby="vh-h">
    <div class="stack" style="gap:14px;min-width:0">
      <span class="pill outline" style="align-self:flex-start">${EN ? 'Free · No ads · No buy tips' : 'Gratis · Ingen reklam · Inga köptips'}</span>
      <h2 id="vh-h" class="vh-title">${EN ? 'See the risk in a stock before you buy' : 'Se risken i en aktie innan du köper'}</h2>
      <p class="muted" style="margin:0;font-size:16px;max-width:620px">${EN ? 'Every stock gets a risk check from 1 to 10, calculated with fixed rules you can read. Next to it you see what the management buys and sells and how many are betting on a fall. Free and without buy tips.' : 'Varje aktie får en riskkoll från 1 till 10, räknad med fasta regler som du kan läsa. Bredvid ser du vad ledningen köper och säljer och hur många som satsar på att kursen ska falla. Gratis och utan köptips.'}</p>
      <form class="searchbar sh-search" role="search" data-topsearch>
        ${svg('search', 18, '#6B6F76')}
        <label class="sr-only" for="shq">${EN ? 'Search company or ticker' : 'Sök bolag eller ticker'}</label>
        <input id="shq" name="q" type="search" placeholder="${EN ? 'Search a company, e.g. Volvo or Apple' : 'Sök ett bolag, t.ex. Volvo eller Apple'}" autocomplete="off" data-noi18n>
        <button class="btn small" type="submit">${EN ? 'Search' : 'Sök'}</button>
      </form>
      <div class="sh-ex" id="sh-ex" aria-label="${EN ? 'Examples' : 'Exempel'}">${START_EX.map((x) => `<a class="sh-tile" href="/bolag/${encodeURIComponent(x)}" data-link data-shx="${esc(x)}"><span class="sh-n">${av(x)}<b>${esc(ovName(x))}</b></span><span class="sh-v"><span class="faint small">…</span></span></a>`).join('')}</div>
      <div class="chips small sh-go">
        <a class="btn ghost small" href="/portfolj?flik=kop" data-link>${EN ? 'Import from Avanza or Nordnet' : 'Importera från Avanza eller Nordnet'}</a>
        ${locked() ? `<button type="button" class="btn ghost small" data-demo-load="/oversikt">${EN ? 'See an example portfolio' : 'Se en exempelportfölj'}</button><a class="btn ghost small" href="/konto?ny=1" data-link>${EN ? 'Create free account' : 'Skapa gratis konto'}</a>` : ''}
      </div>
    </div>
    <ul class="vh-points">
      <li>${svg('check', 16)}<span><b>${EN ? 'Risk check for every stock' : 'Riskkoll för varje aktie'}</b> ${EN ? 'from 1 to 10, part by part, with open rules' : 'från 1 till 10, del för del, med öppna regler'}</span></li>
      <li>${svg('check', 16)}<span><b>${EN ? 'Insider trading and short selling' : 'Insynshandel och blankning'}</b> ${EN ? 'from Finansinspektionen on every Swedish stock' : 'från Finansinspektionen på varje svensk aktie'}</span></li>
      <li>${svg('check', 16)}<span><b>${EN ? 'Your portfolio' : 'Din portfölj'}</b> ${EN ? 'with your day, dividends and report dates' : 'med din dag, utdelningar och rapportdagar'}</span></li>
      <li>${svg('check', 16)}<span><b>${EN ? 'Alerts' : 'Larm'}</b> ${EN ? 'when the price moves, the management trades or short selling increases' : 'när kursen rör sig, ledningen handlar eller blankningen ökar'}</span></li>
      <li>${svg('check', 16)}<span><b>${EN ? 'Import' : 'Import'}</b> ${EN ? 'of your trades from Avanza and Nordnet, read only in your browser' : 'av dina affärer från Avanza och Nordnet, läses bara i din webbläsare'}</span></li>
    </ul>
  </section>`;
// Fyll exempelbolagen med kurs och riskkoll
async function fillStartEx(quotes) {
  const box = $('#sh-ex'); if (!box) return;
  const st = await Promise.all(START_EX.map((x) => getStock(x).catch(() => null)));
  START_EX.forEach((x, i) => {
    const el = box.querySelector(`[data-shx="${CSS.escape(x)}"] .sh-v`); if (!el) return;
    const q = quotes?.[x]; const s = st[i] && !st[i].error ? st[i] : null; const l = s?.poang != null ? lvlOf(s.poang) : null;
    el.innerHTML = `${l ? `<span class="pill ${LV[l].c}" title="${EN ? 'Risk check' : 'Riskkoll'}">${s.poang} / 10</span>` : `<span class="faint small">${EN ? 'Risk missing' : 'Riskkoll saknas'}</span>`}<span class="num small ${tone(q?.d1)}">${q?.d1 != null ? esc(pct(q.d1)) : ''}</span>`;
  });
}

/* ================= Landningssidan ================= */
// Startsidan för den som inte är inloggad och inte har någon portfölj. Egen meny, ingen sidomeny.
// Alla siffror hämtas live. Saknas något står det Saknas.
const LP_EX = ['VOLV-B.ST', 'SAAB-B.ST', 'AAPL'];
const LP_DEMO = 'VOLV-B.ST';
const lpT = (sv, en) => (EN ? en : sv);
const lpSeg = (p) => { const c = p == null ? '' : p <= 3 ? 'up' : p <= 6 ? 'warn' : 'down'; return `<span class="lp-seg ${c}" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${p != null && i < p ? 'on' : ''}"></i>`).join('')}</span>`; };
const lpBg = () => `<div class="lp-bgw" aria-hidden="true"><svg class="lp-bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice"><defs><filter id="lpc1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter><filter id="lpc2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>
<radialGradient id="lppl" cx="50%" cy="0%" r="75%"><stop offset="0" stop-color="#5A2207"/><stop offset=".35" stop-color="#2A1006"/><stop offset=".8" stop-color="#0D0806"/></radialGradient></defs>
<g class="lp-ring"><circle cx="720" cy="1210" r="600" fill="none" stroke="#FF5A00" stroke-width="140" stroke-opacity=".55" filter="url(#lpc1)"/><circle cx="720" cy="1210" r="580" fill="none" stroke="#FF7A1A" stroke-width="30" stroke-opacity=".9" filter="url(#lpc2)"/></g>
<circle cx="720" cy="1210" r="566" fill="url(#lppl)"/><circle cx="720" cy="1210" r="567" fill="none" stroke="#FFD2AE" stroke-opacity=".9" stroke-width="1.5"/></svg></div>`;

function viewLanding() {
  const faq = [
    [lpT('Vad kostar det?', 'What does it cost?'), lpT('Inget. Ingen betalversion och ingen reklam.', 'Nothing. No paid version and no ads.')],
    [lpT('Behöver jag ett konto?', 'Do I need an account?'), lpT('Nej, sök och bolagssidor är öppna för alla. Ett gratis konto behövs bara för portfölj, bevakning och notiser.', 'No, search and company pages are open to everyone. A free account is only needed for portfolio, watchlist and alerts.')],
    [lpT('Får jag köptips?', 'Do I get buy tips?'), lpT('Nej. Du får risk och fakta. Besluten fattar du själv.', 'No. You get risk and facts. You make the decisions.')],
    [lpT('Var kommer siffrorna ifrån?', 'Where do the numbers come from?'), lpT('Insyn och blankning från Finansinspektionen. Kurser, nyckeltal och rapportdagar från Yahoo Finance. Hur riskkollen räknas står öppet på sidan Så räknas riskkollen.', 'Insider trading and short selling from Finansinspektionen. Prices, key figures and report dates from Yahoo Finance. How the risk check is calculated is open on the page How the risk check works.')],
    [lpT('Vad gör ni med mina uppgifter?', 'What do you do with my data?'), lpT('Sparar det som behövs för ditt konto. Vi säljer dem aldrig.', 'We store what your account needs. We never sell it.')]
  ];
  const step = (n, t, x, d = '') => `<div class="lp-step lp-rv ${d}"><span class="lp-n">${n}</span><b>${t}</b><span class="lp-k">${x}</span></div>`;
  const small = (lbl, t, x, d = '') => `<div class="lp-card lp-rv ${d}"><span class="lp-lbl">${lbl}</span><p class="lp-p">${t}</p>${x ? `<span class="lp-k lp-sm">${x}</span>` : ''}</div>`;
  return `<div class="lp" data-noi18n>
  <section class="lp-hero">${lpBg()}<div class="lp-fade"></div>
    <nav class="lp-w lp-nav lp-in" aria-label="${lpT('Huvudmeny', 'Main menu')}"><a class="lp-logo brand-word" href="/" data-link>FINANSKOLLEN<span>.</span></a>
      <span class="lp-links"><a href="/oversikt" data-link>${lpT('Översikt', 'Overview')}</a><a href="#lp-risk">${lpT('Riskkoll', 'Risk check')}</a><a href="/portfolj" data-link>${lpT('Portfölj', 'Portfolio')}</a><a href="/metod" data-link>${lpT('Så räknas den', 'How it works')}</a><a href="#lp-faq">${lpT('Frågor', 'Questions')}</a></span>
      <span class="lp-acts">${ACC.user ? '' : `<a class="lp-pill lp-ghost" href="/konto" data-link>${lpT('Logga in', 'Log in')}</a>`}${ACC.user || minOversikt() ? `<a class="lp-pill lp-white" href="/oversikt" data-link>${lpT('Till översikten', 'Go to overview')}</a>` : `<a class="lp-pill lp-white" href="/konto?ny=1" data-link>${lpT('Skapa konto', 'Sign up')}</a>`}</span></nav>
    <div class="lp-w lp-hc">
      <h1 class="lp-in" style="animation-delay:.1s">${lpT('Se risken innan du köper', 'See the risk before you buy')}</h1>
      <p class="lp-sub lp-in" style="animation-delay:.25s">${lpT('Riskkoll för varje aktie, med regler du kan läsa.', 'A risk check for every stock, with rules you can read.')}</p>
      <div class="lp-tabs lp-in" style="animation-delay:.4s"><span class="lp-pill on">${lpT('Sök aktie', 'Search stock')}</span><a class="lp-pill" href="/portfolj?flik=kop" data-link>${lpT('Importera portfölj', 'Import portfolio')}</a></div>
      <form class="lp-search lp-in" style="animation-delay:.5s" role="search" data-topsearch>${svg('search', 20, '#8D9097')}<label class="sr-only" for="lpq">${lpT('Sök bolag eller fond', 'Search company or fund')}</label><input id="lpq" name="q" type="search" autocomplete="off" placeholder="${lpT('Sök ett bolag, t.ex. Volvo eller Apple …', 'Search a company, e.g. Volvo or Apple …')}"><button type="submit" class="lp-pill lp-or">${lpT('Sök', 'Search')}</button></form>
      <div class="lp-ex lp-in" style="animation-delay:.65s" aria-label="${lpT('Exempel', 'Examples')}">${LP_EX.map((x) => `<a class="lp-pill lp-chip" href="/bolag/${encodeURIComponent(x)}" data-link data-lpx="${esc(x)}">${esc(ovName(x))} ${lpSeg(null)}<b class="lp-m">…</b></a>`).join('')}</div>
    </div>
  </section>

  <section class="lp-w lp-bors" aria-label="${lpT('Börsen just nu', 'The market right now')}"><div class="lp-bh"><span class="lp-lbl">${lpT('Börsen just nu', 'The market right now')}</span><span class="lp-k lp-xs">${lpT('Beskriver läget, säger inget om vad som händer härnäst.', 'Describes the situation, says nothing about what happens next.')}</span></div><div class="lp-bjs" id="lp-bj">${[0, 1, 2].map(() => '<div class="lp-bj"><span class="lp-skel"></span></div>').join('')}</div></section>

  <section class="lp-w lp-sec" id="lp-risk">
    <div class="lp-h lp-rv"><span class="lp-lbl">${lpT('Det här får du', 'What you get')}</span><h2>${lpT('Allt om risken i en aktie, på en sida', 'Everything about the risk in a stock, on one page')}</h2><p>${lpT('Sök ett bolag och se direkt hur riskabelt det är, vad siffran bygger på och vad det kan betyda i kronor. Ingen inloggning behövs för att söka.', 'Search a company and see right away how risky it is, what the number is based on and what it can mean in money. No login needed to search.')}</p></div>
    <div class="lp-g2 lp-g2a">
      <a class="lp-card lp-rv lp-link" href="/bolag/${LP_DEMO}?flik=risk" data-link><span class="lp-lbl">${lpT('Riskkoll del för del', 'Risk check part by part')}</span><div class="lp-score"><b class="lp-m" id="lp-p">…</b><span class="lp-k">${lpT('av 10', 'of 10')} · ${esc(ovName(LP_DEMO))}</span><span id="lp-plv"></span></div><div id="lp-f"></div></a>
      <div class="lp-col">
        <div class="lp-card lp-rv d2"><span class="lp-lbl">${lpT('Risken i kronor', 'The risk in money')}</span><p class="lp-k" style="margin:6px 0 12px">${lpT('Per 10 000 kr i', 'Per 10,000 SEK in')} ${esc(ovName(LP_DEMO))}</p><div class="lp-kr" id="lp-kr">${[lpT('Dålig dag', 'Bad day'), lpT('Dålig månad', 'Bad month'), lpT('Börsen −20 %', 'Market −20 %'), lpT('Största fallet', 'Largest fall')].map((t, i) => `<div><span class="lp-k lp-xs">${t}</span><b class="lp-m" data-kr="${i}">…</b></div>`).join('')}</div></div>
        <div class="lp-card lp-rv d3"><span class="lp-lbl">${lpT('Insyn och blankning', 'Insiders and short selling')}</span><p class="lp-p">${lpT('Vad ledningen köper och säljer, och hur mycket som är blankat. Från Finansinspektionen, på varje svensk aktie.', 'What the management buys and sells, and how much is shorted. From Finansinspektionen, on every Swedish stock.')}</p></div>
      </div>
    </div>
    <div class="lp-g2 lp-g2b">
      <div class="lp-card lp-rv"><span class="lp-lbl">${lpT('Notiser', 'Alerts')}</span><div class="lp-ntf">
        <div style="--c:#FF5A00"><b>${lpT('Ledningen köpte aktier', 'The management bought shares')}</b><span class="lp-k">${lpT('Vem, hur många och för hur mycket, så fort det anmälts.', 'Who, how many and for how much, as soon as it is reported.')}</span></div>
        <div style="--c:var(--warn)"><b>${lpT('Riskkollen ändrades', 'The risk check changed')}</b><span class="lp-k">${lpT('Från vilken nivå till vilken, och vilken del som ändrades.', 'From which level to which, and which part changed.')}</span></div>
        <div style="--c:#60A5FA"><b>${lpT('Rapport i morgon', 'Report tomorrow')}</b><span class="lp-k">${lpT('Dagen före och samma dag för bolag du äger eller bevakar.', 'The day before and the same day for companies you own or watch.')}</span></div>
      </div><p class="lp-k lp-xs" style="margin:10px 0 0">${lpT('Du väljer själv vilka notiser du vill ha, per bolag.', 'You choose which alerts you want, per company.')}</p></div>
      <div class="lp-card lp-rv d2"><span class="lp-lbl">${lpT('Din portfölj', 'Your portfolio')}</span><p class="lp-p" style="font-size:19px">${lpT('Se hela portföljens risk, din dag i kronor, utdelningar och rapportdagar. Och hur du gått mot börsen.', "See your whole portfolio's risk, your day in money, dividends and report dates. And how you did against the market.")}</p>
        <ul class="lp-ul"><li>${lpT('Importera dina affärer från Avanza och Nordnet', 'Import your trades from Avanza and Nordnet')}</li><li>${lpT('Filen läses bara i din webbläsare', 'The file is only read in your browser')}</li><li>${lpT('Testa utan konto, spara med ett gratis konto', 'Try without an account, save with a free account')}</li></ul>
        <div class="lp-row">${ACC.user || minOversikt() ? `<a class="lp-pill lp-or" href="/portfolj" data-link>${lpT('Till din portfölj', 'Go to your portfolio')}</a>` : `<button type="button" class="lp-pill lp-or" data-demo-load="/portfolj">${lpT('Se en exempelportfölj', 'See an example portfolio')}</button>`}<a class="lp-pill lp-ghost" href="/portfolj?flik=kop" data-link>${lpT('Importera', 'Import')}</a></div></div>
    </div>
    <div class="lp-card lp-rv lp-rules"><div><span class="lp-lbl">${lpT('Öppna regler', 'Open rules')}</span><h3>${lpT('Samma regler för alla aktier. Ingen AI sätter siffran.', 'The same rules for every stock. No AI sets the number.')}</h3><p class="lp-k" style="margin:0">${lpT('Varje del blir Låg, Medel eller Hög. Snittet räknas om till 1–10, och har någon del Hög blir det minst 4.', 'Each part becomes Low, Medium or High. The average is converted to 1–10, and if any part is High it is at least 4.')}</p></div>
      <div class="lp-f lp-m">(${lpT('snitt', 'avg')} − 1) ÷ 2 × 9 + 1<br><span class="lp-k" id="lp-calc">…</span></div></div>
  </section>

  <section class="lp-w lp-sec"><div class="lp-h lp-rv"><span class="lp-lbl">${lpT('Så funkar det', 'How it works')}</span><h2>${lpT('Tre steg, inget konto', 'Three steps, no account')}</h2></div>
    <div class="lp-g3">${step('01', lpT('Sök ett bolag', 'Search a company'), lpT('Svenska och amerikanska aktier och fonder. Skriv namnet, inte tickern.', 'Swedish and US stocks and funds. Type the name, not the ticker.'))}${step('02', lpT('Se riskkollen', 'See the risk check'), lpT('En siffra 1–10, och under den varje del som drar upp eller ner.', 'A number 1–10, and under it every part that pulls it up or down.'), 'd2')}${step('03', lpT('Bevaka om du vill', 'Watch if you want'), lpT('Med ett gratis konto sparas portfölj och bevakning, och du får notiser.', 'With a free account your portfolio and watchlist are saved, and you get alerts.'), 'd3')}</div></section>

  <section class="lp-w lp-sec"><div class="lp-h lp-rv"><span class="lp-lbl">${lpT('Mer på varje bolag', 'More on every company')}</span><h2>${lpT('Det som annars ligger utspritt', 'What is otherwise spread out')}</h2></div>
    <div class="lp-g3 lp-gap">
      ${small(lpT('Rapporter', 'Reports'), lpT('Nästa rapportdag och hur kursen rörde sig efter de senaste.', 'The next report date and how the price moved after the latest ones.'), lpT('Notis dagen före om du bevakar bolaget.', 'Alert the day before if you watch the company.'))}
      ${small(lpT('Mot index', 'Against the index'), lpT('Hur aktien gått de senaste fem åren jämfört med börsen.', 'How the stock did over the last five years compared to the market.'), `<span class="lp-m" id="lp-5y">…</span>`, 'd2')}
      ${small(lpT('Fonder', 'Funds'), lpT('Riskkoll, beta och utveckling för fonder, på samma sätt som för aktier.', 'Risk check, beta and returns for funds, the same way as for stocks.'), lpT('Sök på fondens namn.', "Search for the fund's name."), 'd3')}
      ${small(lpT('Nyheter', 'News'), lpT('Rubriker om bolaget med länk till källan, märkta med språk.', 'Headlines about the company with a link to the source, marked with language.'), '')}
      ${small(lpT('Varningslistan', 'Warning list'), lpT('Fått ett tips om en aktie i ett DM? Kolla avsändaren mot Finansinspektionens varningslista.', "Got a stock tip in a DM? Check the sender against Finansinspektionen's warning list."), '', 'd2')}
      ${small(lpT('Dela', 'Share'), lpT('Gör en bild av riskkollen och dela den med en vän eller i en tråd.', 'Make an image of the risk check and share it with a friend or in a thread.'), '', 'd3')}
    </div></section>

  <section class="lp-w lp-promise lp-rv">${[lpT('Gratis', 'Free'), lpT('Inga köptips', 'No buy tips'), lpT('Ingen reklam', 'No ads'), lpT('Vi säljer aldrig din data', 'We never sell your data')].map((t) => `<div><b>${t}</b></div>`).join('')}</section>

  <section class="lp-w lp-sec lp-rv" id="lp-faq"><h2 class="lp-h2">${lpT('Frågor', 'Questions')}</h2>${faq.map(([q, a]) => `<div class="lp-faq"><b>${q}</b><span class="lp-k">${a}</span></div>`).join('')}</section>

  <section class="lp-w lp-cta lp-rv"><h2>${lpT('Se risken innan du köper', 'See the risk before you buy')}</h2><p>${ACC.user ? lpT('Sök ett bolag eller gå till din översikt.', 'Search a company or go to your overview.') : lpT('Gratis, utan konto.', 'Free, no account.')}</p>
    <div class="lp-row" style="justify-content:center"><a class="lp-pill lp-or lp-big" href="#lpq">${lpT('Sök en aktie', 'Search a stock')}</a>${ACC.user || minOversikt() ? `<a class="lp-pill lp-ghost lp-big" href="/oversikt" data-link>${lpT('Till översikten', 'Go to overview')}</a>` : `<a class="lp-pill lp-ghost lp-big" href="/konto?ny=1" data-link>${lpT('Skapa gratis konto', 'Create free account')}</a>`}</div></section>

  <footer class="lp-w lp-foot"><div class="lp-fr"><span class="brand-word lp-flogo">FINANSKOLLEN<span>.</span></span><nav class="lp-fl" aria-label="${lpT('Om sidan', 'About')}"><a href="/metod" data-link>${lpT('Så räknas riskkollen', 'How the risk check works')}</a><a href="/om" data-link>${lpT('Om oss', 'About us')}</a><a href="/integritet" data-link>${lpT('Integritet', 'Privacy')}</a><a href="/ordlista" data-link>${lpT('Ordlista', 'Glossary')}</a>${langSwitch()}</nav></div>
    <p class="lp-k lp-xs">${lpT('Finanskollen visar information, inte investeringsrådgivning. Historisk utveckling säger inget om framtiden.', 'Finanskollen shows information, not investment advice. Past performance says nothing about the future.')}</p></footer>
</div>`;
}

async function mountLanding() {
  const root = $('.lp'); if (!root) return;
  borsenFill('#lp-bj', 'lp');
  // Korten glider in när de kommer i bild
  const rv = root.querySelectorAll('.lp-rv');
  if (REDUCED || !('IntersectionObserver' in window)) rv.forEach((x) => x.classList.add('is-in'));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }); rv.forEach((x) => io.observe(x)); }
  // Ankarlänkar på samma sida
  root.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const t = document.getElementById(a.getAttribute('href').slice(1)); if (!t) return; t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' }); if (t.id === 'lpq') t.focus({ preventScroll: true }); });
  const miss = `<span class="lp-miss">${lpT('Saknas', 'Missing')}</span>`;
  // Exempelbolagen i toppen
  LP_EX.forEach((x) => getStock(x).catch(() => null).then((s) => {
    const a = root.querySelector(`[data-lpx="${CSS.escape(x)}"]`); if (!a) return; const p = s && !s.error ? s.poang : null;
    a.querySelector('.lp-seg').outerHTML = lpSeg(p); a.querySelector('b').textContent = p != null ? p : '–';
  }));
  // Riskkollen del för del och regeln, för exempelbolaget
  getStock(LP_DEMO).catch(() => null).then((s) => {
    if (!$('#lp-f')) return;
    const ok = s && !s.error && s.poang != null && s.faktorer?.length;
    $('#lp-p').textContent = ok ? s.poang : '–';
    if (!ok) { $('#lp-f').innerHTML = `<p class="lp-k">${lpT('Riskkollen kunde inte hämtas just nu.', 'The risk check could not be fetched right now.')}</p>`; $('#lp-calc').innerHTML = miss; return; }
    const l = lvlOf(s.poang); $('#lp-plv').innerHTML = `<span class="lp-lv ${LV[l].c}">${trS(LV[l].t)}</span>`;
    $('#lp-f').innerHTML = s.faktorer.map(([n, lv, v]) => `<div class="lp-fr2"><span>${esc(trS(n))}</span><span class="lp-k lp-m">${esc(trS(String(v).split(' · ')[0]))}</span><span class="lp-lv ${LV[lv].c}">${trS(LV[lv].t)}</span></div>`).join('');
    const avg = s.faktorer.reduce((a, f) => a + f[1], 0) / s.faktorer.length; const raw = (avg - 1) / 2 * 9 + 1; const hasHigh = s.faktorer.some((f) => f[1] === 3);
    $('#lp-calc').innerHTML = `${esc(ovName(LP_DEMO))}: (${bn(avg, 2)} − 1) ÷ 2 × 9 + 1 = ${bn(raw, 1)} → <b class="lp-orange">${s.poang}</b>${hasHigh && Math.round(raw) < s.poang ? ` <span class="lp-xs">(${lpT('minst 4, en del är Hög', 'at least 4, one part is High')})</span>` : ''}`;
  });
  // Risken i kronor och fem år mot index, från stängningskurserna
  const [px, idx, st] = await Promise.all([api(`/api/chart?s=${encodeURIComponent(LP_DEMO)}&r=5yd`, 30 * 60e3).then(bOnePerDay).catch(() => null), api('/api/chart?s=%5EOMX&r=5yd', 30 * 60e3).then(bOnePerDay).catch(() => null), getStock(LP_DEMO).catch(() => null)]);
  if (!$('#lp-kr')) return;
  const x = bStats(px?.punkter, null); const beta = st && !st.error ? st.beta : null;
  const money = (p) => (p == null || !Number.isFinite(p) ? null : `${p < 0 ? '−' : p > 0 ? '+' : ''}${nf(Math.abs(p * 100), 0)} ${EN ? 'SEK' : 'kr'}`);
  const vals = [money(x.var95), money(x.vol1 != null ? -1.2816 * (x.vol1 / Math.sqrt(12)) : null), money(beta != null ? -20 * beta : null), money(x.maxDd?.v)];
  vals.forEach((v, i) => { const el = root.querySelector(`[data-kr="${i}"]`); if (el) el.innerHTML = v ? esc(v) : miss; });
  const P = px?.punkter || []; const I = idx?.punkter || []; const el5 = $('#lp-5y');
  if (P.length >= 200 && I.length >= 200) {
    const t0 = Math.max(P[0][0], I[0][0]); const a0 = P.find((p) => p[0] >= t0)?.[1]; const b0 = I.find((p) => p[0] >= t0)?.[1];
    if (a0 && b0) { const ra = (P[P.length - 1][1] / a0 - 1) * 100; const rb = (I[I.length - 1][1] / b0 - 1) * 100; el5.textContent = `${ovName(LP_DEMO)} ${pct(ra, 0)} · OMXS30 ${pct(rb, 0)}`; return; }
  }
  el5.innerHTML = miss;
}

const minOversikt = () => getPort().length > 0;
function viewOversikt() {
  if (minOversikt()) return viewOversiktF();
  return `
  ${topbar([['Översikt', '/oversikt']])}
  ${visitorHero()}
  <div class="ticker num" aria-label="Marknaden" id="ticker">
    ${MARKET.map((m) => `<span><span class="muted">${esc(m.namn)}</span><span data-q="${m.sym}">…</span></span>`).join('')}
  </div>
  <div class="stack" style="gap:6px">
    ${firstName() ? `<span class="greet-mobile">Välkommen tillbaka, ${esc(firstName())}</span>` : ''}
    <span class="eyebrow" id="market-status">Hämtar marknaden …</span>
    <h1 class="title">Börsen i dag</h1>
  </div>

  ${locked() ? '' : `<div id="koll"></div>`}

  ${borsenCard('card')}

  <section class="watch-strip" aria-labelledby="mina-h">
    <div class="watch-head"><h2 class="label-up" id="mina-h" style="margin:0">${locked() ? 'Populära aktier' : 'Din bevakning'}</h2><a class="more small" href="${locked() ? '/aktier' : '/bevakning'}" data-link>Visa alla →</a></div>
    <div id="mine" class="watch-row">${getWatch().slice(0, 12).map(() => '<span class="watch-tile is-skel"></span>').join('') || ''}</div>
  </section>

  <section class="stack" style="gap:14px" aria-labelledby="nyh-h">
    <div class="section-head" style="align-items:center">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h2 class="section" id="nyh-h">Senaste nyheterna</h2><span id="news-status"></span></div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <div class="tabs" role="tablist" aria-label="Region">
          <button role="tab" data-oregion="se" aria-selected="true">Sverige</button>
          <button role="tab" data-oregion="world" aria-selected="false">Världen</button>
        </div>
        <a class="more" href="/nyheter" data-link>Alla nyheter →</a>
      </div>
    </div>
    <div id="frontnews">${loading('Hämtar dagens nyheter …')}</div>
  </section>

  <div class="grid g3" id="heroes">
    ${MARKET.slice(0, 3).map((m, i) => `
      <a class="card hero hero-link tilt glare ${i === 0 ? 'dark rings' : ''}" href="/bolag/${encodeURIComponent(m.sym)}" data-link><span class="glare-layer" aria-hidden="true"></span>
        <div style="display:flex;align-items:center;gap:12px">
          ${av(m.sym, m.kort || m.sym)}
          <div><div class="small muted">${esc(m.sub)}</div><div style="font-size:17px;font-weight:500">${esc(m.namn)}</div></div>
        </div>
        <div><div class="small muted">Senast, ${esc(m.enhet || 'USD')}</div><div class="big num" data-hero="${m.sym}">…</div></div>
        <div class="chips"><span class="pill" data-hero-d="${m.sym}">…</span></div>
      </a>`).join('')}
  </div>

  <div class="grid g2">
    <section class="card" aria-labelledby="insyn-o-h" style="padding:24px">
      <div class="section-head" style="margin-bottom:6px"><h2 class="section" id="insyn-o-h" style="font-size:22px">Insynshandel i veckan</h2><span class="small muted">Sverige</span></div>
      <div id="insyn-o">${loading('Hämtar från Finansinspektionen …')}</div>
    </section>
    <section class="card" aria-labelledby="blank-o-h" style="padding:24px">
      <div class="section-head" style="margin-bottom:6px"><h2 class="section" id="blank-o-h" style="font-size:22px">Mest blankade</h2><span class="small muted">Sverige</span></div>
      <div id="blank-o">${loading('Hämtar från Finansinspektionen …')}</div>
    </section>
  </div>

  <div>
    <div class="card dark rings stack" style="padding:24px;gap:14px">
      <div class="orb" aria-hidden="true"><div class="orb-tilt"><div class="orb-spin"><i></i><i></i><i></i></div><b></b></div></div>
      <span class="small muted">Bolag</span>
      <span style="font-size:28px;letter-spacing:-0.01em;line-height:1.2">Hur riskabel är aktien du funderar på?</span>
      <span class="muted" style="font-size:14.5px">Sök bland aktier och fonder och se svängningar, skulder, värdering och lönsamhet förklarat på enkel svenska.</span>
      <form class="searchbar" role="search" data-topsearch style="flex:none;max-width:none">
        ${svg('search', 18, '#6B6F76')}
        <label class="sr-only" for="heroq">Sök bolag eller ticker</label>
        <input id="heroq" name="q" type="search" placeholder="Till exempel Apple, Nvidia eller Volvo" autocomplete="off">
        <button class="btn small" type="submit">Sök</button>
      </form>
    </div>
  </div>
  ${footer('OMX Stockholm 30 visas i indexpoäng. Övriga marknader visas med börsfonder (ETF:er) som följer respektive index, priser i USD.')}`;
}

async function mountOversikt() {
  if (minOversikt()) return mountOversiktF();
  borsenFill('#bs-box');
  // Nyheter: Sverige först, och finns inga svenska nyheter växlar vi till Världen
  let region = 'se';
  const tabs = $('[aria-labelledby="nyh-h"] .tabs');
  const setTab = (r) => tabs.querySelectorAll('[data-oregion]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.oregion === r)));
  const draw = async (auto) => {
    const r = region;
    const data = await getNews(r);
    if (r !== region || !$('#frontnews')) return;
    if (auto && r === 'se' && !data.items.length) { region = 'world'; setTab('world'); return draw(false); }
    $('#frontnews').innerHTML = frontNewsHTML(data, r);
    $('#news-status').innerHTML = data.ok && data.items.length ? liveTag(data.hamtad) : '';
  };
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-oregion]'); if (!b) return;
    region = b.dataset.oregion; setTab(region);
    $('#frontnews').innerHTML = loading('Hämtar nyheter …');
    draw(false);
  });
  draw(true);

  // Finansinspektionen, parallellt med kurserna
  api('/api/insyn', 30 * 60e3).then((d) => { const b = $('#insyn-o'); if (b) b.innerHTML = insynOverviewHTML(d); });
  api('/api/blankning', 30 * 60e3).then((d) => { const b = $('#blank-o'); if (b) b.innerHTML = blankOverviewHTML(d); });

  // Marknaden och mina aktier i ett anrop
  const watch = getWatch().slice(0, 12);
  const quotes = await getQuotes([...new Set([...MARKET.map((m) => m.sym), ...watch, ...START_EX, ...(ACC.user ? mySyms().all.slice(0, 30) : [])])]);
  fillStartEx(quotes);
  if (ACC.user) drawKoll(quotes);
  if (!$('#ticker')) return;
  for (const m of MARKET) {
    const q = quotes[m.sym];
    const el = $(`[data-q="${m.sym}"]`);
    if (el) el.outerHTML = q?.kurs != null ? `<span>${kr(q.kurs)}</span><span class="small" style="color:var(--${tone(q.d1)})">${pct(q.d1)}</span>` : '<span class="faint">saknas</span>';
    const h = $(`[data-hero="${m.sym}"]`); if (h) { if (q?.kurs != null) { countUp(h, q.kurs, kr, 900); flash(h, q.d1); } else h.textContent = 'Saknas'; }
    const hd = $(`[data-hero-d="${m.sym}"]`); if (hd) { hd.className = 'pill ' + tone(q?.d1); hd.textContent = q?.d1 != null ? pct(q.d1) + ' i dag' : '–'; }
  }
  $('#market-status').innerHTML = quotes.__hamtad ? `<span style="display:inline-flex;align-items:center;gap:8px"><span class="dot"></span>Uppdaterad kl ${esc(clock(quotes.__hamtad))}</span>` : esc(errText(quotes.__error));
  const el = $('#mine'); if (!el) return;
  el.innerHTML = watch.length ? watch.map((s) => {
    const q = quotes[s];
    return `<a class="watch-tile" href="/bolag/${encodeURIComponent(s)}" data-link>
      <span class="watch-name">${av(s)}<b>${esc(nameOf(s))}</b></span>
      <span class="watch-nums"><span class="num">${q?.kurs != null ? esc(kr(q.kurs)) + ' <span class="small faint">' + esc(cur(q.valuta)) + '</span>' : '<span class="faint small">Kurs saknas</span>'}</span><span class="pill ${tone(q?.d1)}">${q?.d1 != null ? pct(q.d1, 1) : '–'}</span></span>
    </a>`;
  }).join('') : `<a class="watch-tile watch-empty" href="/sok" data-link>${svg('plus', 16)}<span>Du bevakar inga aktier än. Sök på ett bolag och tryck på <b>Bevaka</b>, så syns det här.</span></a>`;
}

/* ================= Översikt för inloggade: portfölj, bevakning, dagens koll och nyheter ================= */
const OV_MARKET = [{ sym: '^OMX', namn: 'OMXS30' }, { sym: '^GSPC', namn: 'S&P 500' }, { sym: '^IXIC', namn: 'Nasdaq' }, { sym: 'GC=F', namn: 'Guld' }];
// Kortare bolagsnamn på översikten, samma i alla kort: "AB Volvo (publ), B-aktie" blir "Volvo B"
const ovName = (s) => (DEFAULT_NAMES[s] || nameOf(s)).replace(/\s*\(publ\.?\)/i, '').replace(/^AB\s+/, '').replace(/\s+AB(?=,|$)/, '').replace(/,\s*ser\.\s*([A-Z])$/i, ' $1').replace(/,\s*([A-Z])-aktie$/i, ' $1').trim();
const pmSign = (n) => (n >= 0 ? '+' : '−');
const krDiff = (n) => (Math.abs(n) < 0.5 ? sekBig(0) : `${pmSign(n)}${sekBig(Math.abs(n))}`);
const pctDiff = (n) => { const r = Math.abs(n).toFixed(1); return `${Number(r) === 0 ? '' : pmSign(n)}${r.replace('.', EN ? '.' : ',')} %`; };
// Liten kurva som SVG-väg, för bevakningen
function sparkPath(pts, w = 56, h = 18) {
  const v = pts.map((p) => p[1]).filter((x) => x != null); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v);
  return v.map((y, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * w).toFixed(1)} ${(2 + (1 - (y - lo) / ((hi - lo) || 1)) * (h - 4)).toFixed(1)}`).join(' ');
}
// Litet diagram över portföljens värde, med insatta pengar som streckad linje
function miniMoney(V, I) {
  const W = 300, H = 84, P = 6; const all = [...V, ...I].map((p) => p[1]);
  const lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.08 || hi * 0.03 || 1;
  const t0 = V[0][0], t1 = V[V.length - 1][0];
  const X = (t) => ((t - t0) / ((t1 - t0) || 1)) * W; const Y = (v) => P + (1 - (v - (lo - pad)) / ((hi + pad) - (lo - pad))) * (H - P * 2);
  const path = (pts) => pts.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const line = path(V);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="ov-chart" role="img" aria-label="Diagram över portföljens värde">
    <path d="${line} L${W} ${H} L0 ${H} Z" fill="rgba(155,227,184,0.14)"></path>
    <path d="${path(I)}" fill="none" stroke="rgba(var(--wt),0.3)" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"></path>
    <path d="${line}" fill="none" stroke="#9BE3B8" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path></svg>`;
}
function donut(rows) {
  const C = ['var(--ink)', '#3A8FD6', '#8FB3E3', '#E7B547', '#B48EE6', '#5B626D'];
  const tot = rows.reduce((a, x) => a + x[1], 0); if (!tot) return { svg: '', legend: '' };
  let ang = -Math.PI / 2; const P = (a, r) => `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`;
  const list = rows.length > 6 ? [...rows.slice(0, 5), [EN ? 'Other' : 'Övrigt', rows.slice(5).reduce((a, x) => a + x[1], 0)]] : rows;
  const parts = list.map(([name, v], i) => {
    const a0 = ang, a1 = ang + (v / tot) * Math.PI * 2; ang = a1;
    const d = list.length === 1 ? 'M60 4 A56 56 0 1 1 59.99 4 Z' : `M60 60 L${P(a0, 56)} A56 56 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${P(a1 - 0.0001, 56)} Z`;
    return { name, c: C[i % C.length], d, pct: Math.round((v / tot) * 100) };
  });
  return {
    svg: `<svg viewBox="0 0 120 120" class="ov-donut" aria-hidden="true">${parts.map((x) => `<path d="${x.d}" fill="${x.c}" stroke="var(--card)" stroke-width="1.5"></path>`).join('')}<circle cx="60" cy="60" r="34" fill="var(--card)"></circle></svg>`,
    legend: parts.map((x) => `<div class="ov-leg"><i style="background:${x.c}"></i><span>${esc(x.name)}</span><b class="num">${x.pct} %</b></div>`).join('')
  };
}
const newsRow = (n) => { const u = safeUrl(n.lank); return `
  <div class="ov-nrow">${flag(n.land)}
    <span class="grow"><span class="ov-ntitle">${newsTitle(n)}</span><span class="small muted num">${esc(n.tidTxt)}${n.bolagTxt ? ' · ' + esc(n.bolagTxt) : ''}</span></span>
    ${u ? `<a class="ov-src" href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="${esc((EN ? 'Read at ' : 'Läs hos ') + (n.kalla || ''))}">${esc(n.kalla || (EN ? 'Source' : 'Källa'))} ${svg('ext', 11)}</a>` : ''}
  </div>`; };

/* ================= Översikt: din portfölj som en cockpit =================
   Överst en mening om dagen och tre nyckeltal, sedan en stor kurva och vad som drev dagen,
   och under det det som är bra att hålla koll på, viktigaste nyheterna och risken.
   Allt räknas från riktiga kurser. Saknas något skrivs det ut. */
const N_TICK = [{ sym: '^OMX', namn: 'OMXS30' }, { sym: '^GSPC', namn: 'S&P 500' }, { sym: '^IXIC', namn: 'Nasdaq' }, { sym: '^GDAXI', namn: 'DAX' }, { sym: 'GC=F', namn: 'Guld' }, { sym: 'USDSEK=X', namn: 'USD/SEK' }];
const N_PER = [['1d', '1D'], ['1m', '1M'], ['6m', '6M'], ['1y', '1Å'], ['all', 'Allt']];
const nGreet = () => { const h = Number(new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', hour12: false, timeZone: 'Europe/Stockholm' })); const n = firstName();
  const g = EN ? (h < 10 ? 'Good morning' : h < 18 ? 'Hello' : 'Good evening') : (h < 10 ? 'God morgon' : h < 18 ? 'Hej' : 'God kväll');
  return n ? `${g}, ${n}` : (EN ? 'Overview' : 'Översikt'); };
const nTopic = (n) => ({ Vinstvarning: 'var(--down)', Rapport: 'var(--info)', Affär: 'var(--up)', Utdelning: 'var(--up)', Ledning: 'var(--warn)', Analys: 'var(--b-ma200)' }[n.amne] || 'var(--line)');

function viewOversiktA5() {
  return `
  ${topbar([['Översikt', '/oversikt']])}
  <div class="n-head">
    <div class="n-hl"><h1>${esc(nGreet())}${locked() && isDemo() ? ' <span class="pill outline ov-expill">Exempel</span>' : ''}</h1><div class="n-story a5-story" id="n-story"></div><span class="small muted" id="market-status">${EN ? 'Fetching the market …' : 'Hämtar marknaden …'}</span></div>
    <div class="n-bors" id="n-bors">${['VOLV-B.ST', 'AAPL'].map((s) => { const b = borsStatus(s); return `<span class="n-pill ${b.kod}"><i></i>${esc(b.bors)} · ${esc(b.txt)}</span>`; }).join('')}</div>
  </div>
  <div class="n-ticker" id="ov-market" aria-label="${EN ? 'Markets' : 'Marknaden'}"><div class="n-track">${[0, 1].map((k) => N_TICK.map((m) => `<span class="n-tk" ${k ? 'aria-hidden="true"' : ''}><span class="muted">${esc(m.namn)}</span><b class="num" data-q="${m.sym}">…</b><span class="num small" data-qd="${m.sym}"></span><svg viewBox="0 0 56 18" class="n-spark" aria-hidden="true"><path data-qs="${m.sym}" d="" fill="none" stroke-width="1.4"></path></svg></span>`).join('')).join('')}</div></div>
  ${guestBar()}
  <div class="a5">
    <aside class="a5-col">
      <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'My holdings' : 'Mina innehav'} <span class="a5-n num" id="n-holdn"></span></h2><a class="b-more" href="/portfolj" data-link>${EN ? 'My portfolio' : 'Min portfölj'} →</a></div><div id="n-hold">${loading()}</div></section>
      <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Allocation' : 'Fördelning'}</h2><span class="small faint">${EN ? 'by sector' : 'bransch'}</span></div><div id="n-alloc">${loading()}</div></section>
      <section class="b-card a5-grow"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Things to watch' : 'Att hålla koll på'}</h2><a class="b-more" href="/portfolj?flik=kalender" data-link>${EN ? 'Calendar' : 'Kalender'} →</a></div><div id="n-todo">${loading()}</div></section>
    </aside>
    <section class="a5-col">
      <div class="a5-kpis">
        <section class="b-card n-kpi"><span class="n-k">${EN ? 'Value now' : 'Värde nu'}</span><b class="num" id="k-tot">–</b><span class="small faint" id="k-tot-s"></span><span class="small num a5-since"><span class="faint">${EN ? 'Since purchase' : 'Sedan köp'}</span> <b class="num" id="k-since">–</b> <span id="k-since-s"></span></span></section>
        <section class="b-card n-kpi"><span class="n-k" id="k-day-l">${EN ? 'Today' : 'I dag'}</span><b class="num" id="k-day">–</b><span class="small num" id="k-day-s"></span><div class="a5-bars" id="k-bars"></div></section>
        <section class="b-card n-kpi"><span class="n-k">${EN ? 'Portfolio risk check' : 'Riskkoll för portföljen'}${tip('Riskkoll')}</span><div id="n-risk">${loading()}</div></section>
      </div>
      <section class="b-card n-curve a5-grow"><div class="b-ch"><div class="b-chl"><h2 class="b-lbl">${EN ? 'Portfolio value' : 'Portföljens värde'}</h2><span class="small" id="n-chg"></span></div>
        <div class="b-segc" role="tablist" aria-label="Period">${N_PER.map(([k, l]) => `<button type="button" role="tab" data-nper="${k}" aria-selected="${k === '1d'}">${l}</button>`).join('')}</div></div>
        <div id="n-chart" class="n-chart">${loading('Hämtar kurser …')}</div><div class="b-xt num" id="n-axis"></div></section>
      <div hidden><div id="n-drv"></div><span id="n-drv-s"></span></div>
    </section>
    <aside class="a5-col">
      <section class="b-card a5-grow"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Most important for you' : 'Viktigast för dig'}</h2><a class="b-more" href="/nyheter" data-link>${EN ? 'All news' : 'Alla nyheter'} →</a></div><div id="n-news">${loading('Hämtar nyheter …')}</div></section>
      ${borsenCard('b-card')}
    </aside>
  </div>
  ${footer()}`;
}

async function mountOversiktA5() {
  borsenFill('#bs-box');
  const port = getPort(); const watch = getWatch().slice(0, 8);
  const { all } = mySyms();
  const quotes = await getQuotes([...new Set([...N_TICK.map((m) => m.sym), ...watch, ...all.slice(0, 30)])]);
  if (!$('#ov-market')) return;
  /* ---- Marknaden ---- */
  for (const m of N_TICK) {
    const q = quotes[m.sym];
    document.querySelectorAll(`[data-q="${CSS.escape(m.sym)}"]`).forEach((el) => { el.textContent = q?.kurs != null ? kr(q.kurs) + (m.sym === 'GC=F' && q.valuta ? ' ' + cur(q.valuta) : '') : (EN ? 'missing' : 'saknas'); if (q?.kurs == null) el.classList.add('faint'); });
    document.querySelectorAll(`[data-qd="${CSS.escape(m.sym)}"]`).forEach((el) => { el.textContent = q?.d1 != null ? pct(q.d1) : ''; el.style.color = `var(--${tone(q?.d1) || 'muted'})`; });
  }
  Promise.all(N_TICK.map((m) => api(`/api/chart?s=${encodeURIComponent(m.sym)}&r=1m`, 30 * 60e3).catch(() => null))).then((cs) => N_TICK.forEach((m, i) => {
    const d = sparkPath(cs[i]?.punkter || []); const q = quotes[m.sym];
    document.querySelectorAll(`[data-qs="${CSS.escape(m.sym)}"]`).forEach((p) => { p.setAttribute('d', d); p.setAttribute('stroke', `var(--${q?.d1 != null && q.d1 < 0 ? 'down' : 'up'})`); });
  }));
  $('#market-status').textContent = quotes.__hamtad ? `${new Date().toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long' })} · ${EN ? 'updated' : 'uppdaterad'} ${clock(quotes.__hamtad)}` : errText(quotes.__error);

  // Nyheter, kalender och insyn hämtas parallellt med portföljen
  const newsP = all.length ? getMyNews().catch(() => ({ ok: false, items: [] })) : Promise.resolve({ ok: true, items: [] });
  nTodo(all, port);
  nNews(newsP, all);

  /* ---- Portföljen ---- */
  const story = $('#n-story');
  if (!port.length) {
    story.innerHTML = `<span>${EN ? 'Add your purchases and see here how your stocks move every day.' : 'Lägg in dina köp så ser du här hur dina aktier rör sig varje dag.'}</span><span class="chips"><a class="btn small" href="/portfolj" data-link>${EN ? 'Add a purchase' : 'Lägg till ett köp'}</a>${locked() ? demoBtn() : ''}</span>`;
    $('#n-chart').innerHTML = `<p class="b-note">${EN ? 'The chart shows the value of your portfolio when you have added purchases.' : 'Kurvan visar värdet på din portfölj när du har lagt in köp.'}</p>`;
    $('#n-drv').innerHTML = `<p class="b-note">${EN ? 'Shows which of your stocks moved the most today.' : 'Här ser du vilka av dina aktier som rörde sig mest i dag.'}</p>`;
    $('#n-risk').innerHTML = `<p class="b-note">${EN ? 'Shows the risk in your whole portfolio when you have added purchases.' : 'Här ser du risken i hela portföljen när du har lagt in köp.'}</p>`;
    $('#n-hold').innerHTML = `<p class="b-note">${EN ? 'Your stocks show up here when you have added purchases.' : 'Dina aktier visas här när du har lagt in köp.'}</p>`; $('#n-alloc').innerHTML = `<p class="b-note">${EN ? 'Shows how your money is spread.' : 'Här ser du hur pengarna är fördelade.'}</p>`;
    return;
  }
  let pd;
  try { pd = await pfData(port); } catch { pd = null; }
  if (!$('#n-story')) return;
  if (!pd) { story.innerHTML = `<span>${EN ? 'The prices could not be fetched right now. Try again in a while.' : 'Kurserna kunde inte hämtas just nu. Prova igen om en stund.'}</span>`; return; }
  const m = { items: pd.hold, fx: pd.fxD, dag: pd.refDag, live: pd.dagIdag, ...pd.day };
  const items = pd.hold; const missing = items.filter((h) => h.missing);
  const allMissing = items.length && missing.length === items.length;
  // Nyckeltal
  $('#k-tot').textContent = pd.tot ? sekBig(pd.tot) : '–';
  $('#k-tot-s').textContent = missing.length ? (EN ? `${missing.length} without price` : `${missing.length} utan kurs`) : `${items.length} ${EN ? (items.length === 1 ? 'holding' : 'holdings') : 'innehav'}`;
  $('#k-day-l').textContent = pd.dagIdag || !pd.refDag ? (EN ? 'Today' : 'I dag') : dayShort(pd.refDag + 'T12:00:00');
  const chg = pd.day.change;
  if (allMissing || !pd.refDag) { $('#k-day').textContent = '–'; $('#k-day-s').textContent = EN ? 'Prices missing' : 'Kurser saknas'; }
  else { $('#k-day').textContent = Math.round(chg) ? krDiff(chg) : '0 kr'; $('#k-day').className = 'num ' + tone(chg); $('#k-day-s').textContent = pd.day.pct != null ? pctDiff(pd.day.pct) : ''; $('#k-day-s').className = 'small num ' + tone(chg); }
  if (pd.vinst != null) { $('#k-since').textContent = krDiff(pd.vinst); $('#k-since').className = 'num ' + tone(pd.vinst); $('#k-since-s').textContent = pd.insatt ? pctDiff((pd.vinst / pd.insatt) * 100) + (pd.okanda ? ` · ${pd.okanda} ${EN ? 'without price paid' : 'utan köppris'}` : '') : ''; $('#k-since-s').className = 'small num ' + tone(pd.vinst); }
  else $('#k-since-s').textContent = EN ? 'Add the price you paid' : 'Lägg in vad du betalade';

  // Raderna: aktierna och valutan, hela kronor som summerar exakt till dagens resultat (som på Din dag)
  const stocks = items.filter((h) => h.idag != null && !h.missing);
  const fxRows = Object.entries(pd.day.fxEff || {}).map(([c, v]) => ({ fx: c, idag: v, pct: pd.fxD[c] ? (pd.fxD[c].F1 / pd.fxD[c].F0 - 1) * 100 : null }));
  const rows = [...stocks, ...fxRows].sort((a, b) => b.idag - a.idag);
  { const target = Math.round(chg); const fl = rows.map((x) => Math.floor(x.idag)); let left = target - fl.reduce((a, v) => a + v, 0);
    const order = rows.map((x, i) => [x.idag - Math.floor(x.idag), i]).sort((a, b) => b[0] - a[0]);
    rows.forEach((x, i) => { x.kr = fl[i]; }); for (const [, i] of order) { if (left <= 0) break; rows[i].kr += 1; left -= 1; } }
  const up = stocks.filter((h) => h.idag > 0).sort((a, b) => b.idag - a.idag); const down = stocks.filter((h) => h.idag < 0).sort((a, b) => a.idag - b.idag);
  const omx = quotes['^OMX'];
  const why = [up[0] ? `${EN ? 'Biggest lift' : 'Mest upp'}: ${ovName(up[0].sym)} ${krDiff(up[0].kr)}` : '', down[0] ? `${EN ? 'Biggest drag' : 'Mest ner'}: ${ovName(down[0].sym)} ${krDiff(down[0].kr)}` : '', omx?.d1 != null && omx.idag ? `OMXS30 ${pct(omx.d1)}` : ''].filter(Boolean).join(' · ');
  // Meningen överst
  const dayTxt = pd.dagIdag ? (EN ? 'Today your stocks have moved' : 'I dag har dina aktier gått') : (EN ? `On the last trading day (${dayShort(pd.refDag + 'T12:00:00')}) your stocks moved` : `Senaste börsdagen (${dayShort(pd.refDag + 'T12:00:00')}) gick dina aktier`);
  story.innerHTML = allMissing || !pd.refDag ? `<span>${EN ? 'The prices could not be fetched right now, so your day cannot be calculated.' : 'Kurserna kunde inte hämtas just nu, så din dag kan inte räknas ut.'}</span>`
    : `<span class="n-say">${esc(dayTxt)} <b class="${tone(chg)}">${Math.round(chg) ? krDiff(chg) : '0 kr'}</b>${pd.day.pct != null ? ` <span class="${tone(chg)} n-sayp">(${pctDiff(pd.day.pct)})</span>` : ''}</span>${why ? `<span class="small muted">${esc(why)}</span>` : ''}${missing.length ? `<span class="small warn">${EN ? `${missing.length} of your stocks could not be fetched and are not included.` : `${missing.length} av dina aktier kunde inte hämtas och räknas inte med.`}</span>` : ''}`;

  /* ---- Vad drev dagen ---- */
  const maxAbs = Math.max(1, ...rows.map((h) => Math.abs(h.idag)));
  const notYet = items.filter((h) => h.idag == null && !h.missing);
  let selSym = null;
  const drawDrv = () => {
    const el = $('#n-drv'); if (!el) return;
    if (allMissing) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing right now.' : 'Kurserna saknas just nu.'}</p>`; return; }
    $('#n-drv-s').textContent = EN ? 'in kronor' : 'i kronor';
    const row = (h) => { const w = (Math.abs(h.idag) / maxAbs) * 50; const t = tone(h.idag);
      if (h.fx) return `<div class="n-drow"><span class="n-av">${esc(h.fx)}</span><span class="n-dn"><span>${EN ? `Currency ${esc(h.fx)}/SEK` : `Valutan ${esc(h.fx)}/SEK`} <span class="${t}">${h.pct != null ? pct(h.pct, Math.abs(h.pct) < 0.1 ? 2 : 1) : ''}</span></span><span class="n-bar"><i class="z"></i><i class="${t}" style="left:${h.idag >= 0 ? 50 : 50 - w}%;width:${w}%"></i></span></span><b class="num ${t}">${krDiff(h.kr)}</b></div>`;
      return `<button type="button" class="n-drow ${selSym === h.sym ? 'on' : ''}" data-nsel="${esc(h.sym)}"><span class="n-av">${esc(short(h.sym))}${symFlag(h.sym, 'on-avatar')}</span><span class="n-dn"><span>${esc(ovName(h.sym))} <span class="${t}">${h.d1Dag != null ? pct(h.d1Dag, 1) : ''}</span></span><span class="n-bar"><i class="z"></i><i class="${t}" style="left:${h.idag >= 0 ? 50 : 50 - w}%;width:${w}%"></i></span></span><b class="num ${t}">${krDiff(h.kr)}</b></button>`; };
    const sel = selSym ? items.find((h) => h.sym === selSym) : null;
    el.innerHTML = (rows.length ? rows.slice(0, 7).map(row).join('') : `<p class="b-note">${EN ? 'None of your stocks have traded yet.' : 'Ingen av dina aktier har handlats än.'}</p>`)
      + (rows.length > 7 ? `<a class="b-more" href="/portfolj?flik=dagen" data-link>${EN ? `All ${rows.length} in Your portfolio →` : `Alla ${rows.length} under Dagen →`}</a>` : '')
      + (notYet.length ? `<p class="b-src">${EN ? 'Not traded yet' : 'Inte handlade än'}: ${esc(notYet.map((h) => ovName(h.sym)).join(', '))}</p>` : '')
      + (sel ? `<div class="n-sel"><span><span class="n-k">${EN ? 'Value' : 'Värde'}</span><b class="num">${sel.varde != null ? sekBig(sel.varde) : '–'}</b></span><span><span class="n-k">${EN ? 'Since purchase' : 'Sedan köp'}</span><b class="num ${tone(sel.vinst)}">${sel.vinst != null && sel.insatt ? pctDiff((sel.vinst / sel.insatt) * 100) : '–'}</b></span><span><span class="n-k">${EN ? 'Risk check' : 'Riskkoll'}</span><b class="num">${sel.poang != null ? sel.poang + ' / 10' : '–'}</b></span><a class="b-more" href="/bolag/${encodeURIComponent(sel.sym)}" data-link>${EN ? 'Company page' : 'Bolagssidan'} →</a></div>` : '')
      + '';
  };
  drawDrv();
  $('#n-drv').addEventListener('click', (e) => { const b = e.target.closest('[data-nsel]'); if (!b) return; selSym = selSym === b.dataset.nsel ? null : b.dataset.nsel; drawDrv(); });

  /* ---- Kurvan ---- */
  let per = '1d'; let ser = null; let curve = null; let news = [];
  const chartEl = () => $('#n-chart');
  const msg = (t) => { const el = chartEl(); if (el) el.innerHTML = `<p class="b-note">${esc(t)}</p>`; $('#n-axis').innerHTML = ''; $('#n-chg').textContent = ''; };
  const draw = () => {
    const el = chartEl(); if (!el) return;
    if (per === '1d') {
      if (!curve) { el.innerHTML = loading(EN ? 'Loading the day …' : 'Hämtar dagens kurser …'); return; }
      if (curve.error) { const T = { old: ['', ''], fetch: ['The prices for the curve could not be fetched right now. The numbers above are still correct.', 'Kurserna för kurvan kunde inte hämtas just nu. Siffrorna ovan stämmer ändå.'], none: ['None of your stocks have traded yet, so there is no curve to show.', 'Ingen av dina aktier har handlats än, så det finns ingen kurva att visa.'], live: ['The curve appears when there are prices from today for all your stocks.', 'Kurvan visas när det finns kurser från i dag för alla dina aktier.'], partial: ['Prices every five minutes are missing for some of your stocks, so the curve cannot be shown. The numbers above are still correct.', 'Kurser var femte minut saknas för några av dina aktier, så kurvan kan inte visas. Siffrorna ovan stämmer ändå.'] }[curve.error] || ['The curve cannot be shown right now.', 'Kurvan kan inte visas just nu.']; msg(EN ? T[0] : T[1]); return; }
      const pts = curve.pts; const t0 = pts[0][0]; const t1 = pts[pts.length - 1][0];
      const dots = []; for (const nn of news.slice().sort((a, b) => b.poang - a.poang)) { const t = new Date(nn.datum).getTime() / 1000; if (t < t0 || t > t1) continue; if (dots.some((d) => Math.abs(new Date(d.datum).getTime() / 1000 - t) < (t1 - t0) * 0.03)) continue; dots.push(nn); if (dots.length === 6) break; }
      nDraw(el, pts, { base: 0, money: false, dots });
      const last = pts[pts.length - 1][1];
      $('#n-chg').innerHTML = `<span class="${tone(last)}">${krDiff(last)}</span> <span class="faint">${pd.dagIdag ? (EN ? 'today' : 'i dag') : esc(dayShort(pd.refDag + 'T12:00:00'))}</span>`;
      const hm = (t) => HMF.format(new Date(t * 1000));
      $('#n-axis').innerHTML = `<span>${hm(t0)}</span><span></span><span>${hm(t1)}</span>`;
      return;
    }
    if (!ser) { el.innerHTML = loading(EN ? 'Loading the history …' : 'Hämtar historiken …'); return; }
    if (ser.error) { msg(ser.error === 'nobuys' ? (EN ? 'The chart needs purchases with a date.' : 'Kurvan kräver köp med datum.') : ser.error === 'fetch' ? (EN ? 'The prices for the chart could not be fetched right now. Try again in a while.' : 'Kurserna för kurvan kunde inte hämtas just nu. Prova igen om en stund.') : (EN ? 'The chart appears when there are at least two days of prices.' : 'Kurvan visas när det finns minst två dagars kurser.')); return; }
    const V = rangeCut(ser.value, per, ser.tNow); const I = rangeCut(ser.invested, per, ser.tNow);
    if (V.length < 2) { msg(EN ? 'Too few days in the period.' : 'För få dagar i perioden.'); return; }
    nDraw(el, V, { invested: I, money: true });
    // Förändringen i perioden räknas som värdeökning minus pengar som satts in under perioden
    const dv = V[V.length - 1][1] - V[0][1]; const di = I[I.length - 1][1] - I[0][1]; const g = dv - di;
    $('#n-chg').innerHTML = `<span class="${tone(g)}">${krDiff(g)}</span> <span class="faint">${EN ? 'in the period' : 'under perioden'}${di > 0.5 ? (EN ? `, not counting ${sekBig(di)} added` : `, utan ${sekBig(di)} som satts in`) : ''}</span>`;
    const d = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: per === '1m' ? undefined : 'numeric', timeZone: 'Europe/Stockholm' });
    $('#n-axis').innerHTML = `<span>${esc(d(V[0][0]))}</span><span></span><span>${esc(d(V[V.length - 1][0]))}</span>`;
  };
  $('.n-curve').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nper]'); if (!b) return;
    per = b.dataset.nper; $('.n-curve').querySelectorAll('[data-nper]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    if (per !== '1d' && !ser) pfSeries(pd).then((x) => { ser = x; draw(); }).catch(() => { ser = { error: 'fetch' }; draw(); });
    draw();
  });
  if (allMissing) msg(EN ? 'The prices could not be fetched right now.' : 'Kurserna kunde inte hämtas just nu.');
  else {
    draw();
    newsP.then((d) => { news = (d.items || []).filter((n) => n.agd); if (curve && !curve.error && per === '1d') draw(); });
    dayCurve(m).then((c) => { curve = c; if (per === '1d') draw(); }).catch(() => { curve = { error: 'fetch' }; if (per === '1d') draw(); });
  }

  /* ---- Riskläge, innehav, fördelning och staplar för dagen ---- */
  nRisk5(pd); nHold(pd); nAlloc(pd); nBars(rows, notYet);
}


/* ---- Översikt A5: innehav, fördelning, dagens staplar och riskkoll i liten form ---- */
function nHold(pd) {
  const el = $('#n-hold'); if (!el) return;
  const hv = pd.hold.filter((h) => !h.missing).sort((a, b) => (b.varde || 0) - (a.varde || 0)); const tot = pd.tot || 0;
  const nEl = $('#n-holdn'); if (nEl) nEl.textContent = pd.hold.length;
  if (!hv.length) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing right now.' : 'Kurserna saknas just nu.'}</p>`; return; }
  el.innerHTML = hv.slice(0, 7).map((h) => `<a class="a5-hold" href="/bolag/${encodeURIComponent(h.sym)}" data-link><span class="n-av">${esc(short(h.sym))}${symFlag(h.sym, 'on-avatar')}</span>
    <span class="a5-hn"><b>${esc(ovName(h.sym))}</b><span class="num">${esc(short(h.sym))}${tot && h.varde ? ' · ' + nf((h.varde / tot) * 100, 1) + ' %' : ''}</span></span>
    <span class="a5-hv"><b class="num">${h.varde != null ? sekBig(h.varde) : '–'}</b><span class="num ${h.raknas && h.d1Dag != null ? tone(h.d1Dag) : 'faint'}">${h.raknas && h.d1Dag != null ? pct(h.d1Dag, 1) : (EN ? 'not traded' : 'ingen handel')}</span></span></a>`).join('')
    + (hv.length > 7 ? `<a class="b-more" href="/portfolj" data-link>${EN ? `All ${hv.length}` : `Alla ${hv.length}`} →</a>` : '');
}
function nAlloc(pd) {
  const el = $('#n-alloc'); if (!el) return;
  const hv = pd.hold.filter((h) => h.varde); const tot = hv.reduce((a, h) => a + h.varde, 0); if (!tot) { el.innerHTML = `<p class="b-note">${EN ? 'Missing' : 'Saknas'}</p>`; return; }
  const grp = (f) => { const m = {}; for (const h of hv) { const k = f(h) || (EN ? 'Other' : 'Övrigt'); m[k] = (m[k] || 0) + h.varde; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const C = ['#FF7A33', '#FFB27A', 'var(--ink-2)', '#8B919B', '#9A4A1F', '#5F6570'];
  const br = grp((h) => h.bransch); const land = grp((h) => (isSwedish(h.sym) ? (EN ? 'Sweden' : 'Sverige') : (FLAG[landOf(h.sym)]?.[EN ? 'en' : 'sv'] || (EN ? 'Other' : 'Övrigt')))); const val = grp((h) => h.valuta);
  const p = (v) => `${nf((v / tot) * 100, 0)} %`; const line = (rows) => rows.slice(0, 3).map(([k, v]) => `${esc(k)} ${p(v)}`).join(' · ');
  el.innerHTML = `<div class="a5-stack">${br.map(([, v], i) => `<i style="flex:${v};background:${C[i % C.length]}"></i>`).join('')}</div>
    <div class="a5-leg">${br.slice(0, 5).map(([k, v], i) => `<span><i style="background:${C[i % C.length]}"></i>${esc(k)} ${p(v)}</span>`).join('')}</div>
    <div class="r6-kv"><span>${EN ? 'Country' : 'Land'}</span><b>${line(land)}</b></div><div class="r6-kv"><span>${EN ? 'Currency' : 'Valuta'}</span><b>${line(val)}</b></div>`;
}
function nBars(rows, notYet) {
  const el = $('#k-bars'); if (!el) return;
  const st = rows.filter((r) => !r.fx); const all = [...st, ...notYet.map((h) => ({ sym: h.sym, idag: 0, none: true }))].slice(0, 7);
  if (!all.length) { el.innerHTML = ''; return; }
  const mx = Math.max(1, ...all.map((r) => Math.abs(r.idag)));
  el.innerHTML = all.map((r) => `<span title="${esc(ovName(r.sym))}: ${r.none ? (EN ? 'not traded' : 'inte handlad') : krDiff(r.kr ?? r.idag)}"><i class="${r.none ? 'none' : tone(r.idag)}" style="height:${r.none ? 4 : Math.max(4, (Math.abs(r.idag) / mx) * 48).toFixed(0)}px"></i><em>${esc(short(r.sym))}</em></span>`).join('');
}
function nRisk5(pd) {
  const el = $('#n-risk'); if (!el) return;
  const { hold, tot, risk } = pd; const hv = hold.filter((h) => h.varde);
  if (!hv.length || !tot || risk == null) { el.innerHTML = `<p class="b-note">${EN ? 'Too little data' : 'För lite data'}</p>`; return; }
  const lv = lvlOf(Math.round(risk)); const C = 2 * Math.PI * 40; const top = [...hv].sort((a, b) => b.varde - a.varde)[0];
  const msg = hv.length > 1 && top.varde / tot > 0.25 ? (EN ? `${ovName(top.sym)} is ${nf((top.varde / tot) * 100, 0)} % of the portfolio.` : `${ovName(top.sym)} är ${nf((top.varde / tot) * 100, 0)} % av portföljen.`) : (EN ? 'Good spread, no single stock dominates.' : 'Bra spridning, inget bolag dominerar.');
  el.innerHTML = `<div class="a5-rk"><svg viewBox="0 0 100 100" class="a5-ring" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(var(--wt),.08)" stroke-width="9"/><circle cx="50" cy="50" r="40" fill="none" stroke="var(--acc)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C * Math.min(1, risk / 10)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>
    <div class="a5-rv"><b class="num">${nf(risk, 1)}</b><span>${EN ? 'of 10' : 'av 10'}</span></div>
    <div class="a5-rt"><b style="color:var(--${LV[lv].c})">${LV[lv].t} risk</b><span>${esc(msg)}</span><a class="b-more" href="/portfolj?flik=risk" data-link>${EN ? 'Details' : 'Detaljer'} →</a></div></div>`;
}

// Kurvan: en linje med yta, streckad nivå (början av dagen eller insatta pengar), nyhetsprickar och värde när man håller över
function nDraw(el, pts, { base = null, invested = null, money = false, dots = [], color = null }) {
  const W = 1000, H = 210;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const vals = [...pts.map((p) => p[1]), ...(invested || []).map((p) => p[1]), ...(base != null ? [base] : [])];
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.02 || 10; lo -= pad; hi += pad;
  const X = (t) => ((t - t0) / ((t1 - t0) || 1)) * W; const Y = (v) => (1 - (v - lo) / (hi - lo)) * H;
  const path = (a) => a.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1][1]; const ref = base != null ? base : invested?.length ? invested[invested.length - 1][1] : pts[0][1];
  const col = color || (last >= ref ? 'var(--up)' : 'var(--down)');
  const valAt = (t) => { let v = pts[0][1]; for (const p of pts) { if (p[0] <= t) v = p[1]; else break; } return v; };
  el.innerHTML = `<div class="b-chart n-plot" style="--h:${H}px">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${EN ? 'Portfolio chart' : 'Portföljens kurva'}">
      <defs><linearGradient id="ng" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.26"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      ${base != null ? `<line x1="0" x2="${W}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="var(--muted)" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>` : ''}
      ${invested?.length > 1 ? `<path d="${path(invested)}" fill="none" stroke="var(--muted)" stroke-dasharray="5 5" stroke-width="1" vector-effect="non-scaling-stroke"/>` : ''}
      <path d="${path(pts)} L${W} ${H} L0 ${H} Z" fill="url(#ng)"/>
      <path class="n-line" d="${path(pts)}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>
    ${dots.map((n, i) => { const t = new Date(n.datum).getTime() / 1000; return `<button type="button" class="n-dot" data-ndot="${i}" style="left:${(X(t) / W * 100).toFixed(2)}%;top:${(Y(valAt(t)) / H * 100).toFixed(2)}%;--c:${nTopic(n)}" aria-label="${esc(n.rubrik || '')}"></button>`; }).join('')}
    <div class="n-pop" hidden></div>
    <span class="chart-cross" hidden></span><span class="chart-dot" hidden style="background:${col}"></span><div class="chart-tip" hidden></div>
  </div>`;
  const plot = el.querySelector('.n-plot'); const tipEl = plot.querySelector('.chart-tip'); const cross = plot.querySelector('.chart-cross'); const dot = plot.querySelector('.chart-dot'); const pop = plot.querySelector('.n-pop');
  const showPop = (i) => { const n = dots[i]; if (!n) return; const u = safeUrl(n.lank); const b = plot.querySelector(`[data-ndot="${i}"]`);
    pop.innerHTML = `<span class="small muted num">${esc(clock(n.datum))} · ${esc(ovName(n.min || ''))}${n.amne ? ' · ' + esc(n.amne) : ''}</span><b>${esc(n.rubrik || '')}</b>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n.kalla || (EN ? 'Read' : 'Läs'))} ↗</a>` : ''}`;
    pop.hidden = false; const x = b.offsetLeft; pop.style.left = Math.min(plot.clientWidth - 280, Math.max(0, x - 140)) + 'px'; };
  plot.addEventListener('click', (e) => { const b = e.target.closest('[data-ndot]'); if (b) { showPop(Number(b.dataset.ndot)); return; } if (!e.target.closest('.n-pop')) pop.hidden = true; });
  let fr = 0; let lx = 0;
  const move = () => { fr = 0; const r = plot.getBoundingClientRect(); const fx = Math.min(1, Math.max(0, (lx - r.left) / r.width)); const t = t0 + fx * (t1 - t0);
    let k = 0; for (let i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - t) < Math.abs(pts[k][0] - t)) k = i;
    const px = (X(pts[k][0]) / W) * r.width; const py = (Y(pts[k][1]) / H) * r.height;
    cross.hidden = false; cross.style.transform = `translateX(${px}px)`; dot.hidden = false; dot.style.transform = `translate(${px}px, ${py}px)`;
    const when = money ? new Date(pts[k][0] * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' }) : new Date(pts[k][0] * 1000).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' });
    const inv = invested ? (() => { let v = null; for (const p of invested) { if (p[0] <= pts[k][0]) v = p[1]; else break; } return v; })() : null;
    tipEl.hidden = false; tipEl.innerHTML = `<span class="small muted">${esc(when)}</span><b class="num">${money ? sekBig(pts[k][1]) : krDiff(pts[k][1])}</b>${inv != null ? `<span class="small muted num">${EN ? 'Put in' : 'Insatt'} ${sekBig(inv)}</span>` : ''}`;
    const tw = tipEl.offsetWidth; tipEl.style.transform = `translateX(${Math.min(r.width - tw, Math.max(0, px - tw / 2))}px)`; };
  plot.addEventListener('pointermove', (e) => { if (e.target.closest('.n-dot,.n-pop')) return; lx = e.clientX; if (!fr) fr = requestAnimationFrame(move); });
  plot.addEventListener('pointerleave', () => { tipEl.hidden = true; cross.hidden = true; dot.hidden = true; });
}

// Att hålla koll på: rapporter och utdelningsdagar de närmaste tre veckorna, och ledningens affärer i dina svenska bolag
async function nTodo(all, port) {
  const el = $('#n-todo'); if (!el) return;
  if (!all.length) { el.innerHTML = `<p class="b-note">${EN ? 'Watch some stocks or add your purchases, and their reports and dividends will show up here.' : 'Bevaka några aktier eller lägg in dina köp, så visas deras rapporter och utdelningar här.'}</p>`; return; }
  const owned = new Set(port.map((x) => x.sym)); const since = isoDay(Date.now() - 7 * dayMs);
  const se = all.filter(isSwedish).slice(0, 8);
  const [kal, fi] = await Promise.all([getKalender(all).catch(() => null), Promise.all(se.map((s) => getFI(s).catch(() => null)))]);
  if (!$('#n-todo')) return;
  const evAll = kal ? events(kal, 0, 21) : []; const ev = [...evAll.filter((e) => owned.has(e.k.sym)), ...evAll.filter((e) => !owned.has(e.k.sym))].slice(0, 4).sort((a, b) => a.dag.localeCompare(b.dag));
  const trades = fi.flatMap((f, i) => (f?.affarer || []).filter((a) => String(a.datum) >= since && !a.option && (a.typ === 'Köp' || a.typ === 'Sälj')).map((a) => ({ ...a, sym: se[i] })))
    .sort((a, b) => (b.varde || 0) - (a.varde || 0)).slice(0, Math.max(1, 5 - ev.length));
  const rowEv = (e) => { const d = new Date(e.dag + 'T12:00:00'); const nm = ovName(e.k.sym);
    const t = e.typ === 'rapport' ? (EN ? `${nm} reports` : `${nm} lämnar rapport`) : e.typ === 'ex' ? (EN ? `${nm} ex-dividend date` : `${nm} x-dag`) : (EN ? `${nm} pays dividend` : `${nm} betalar utdelning`);
    const sub = [whenTxt(e.dag), owned.has(e.k.sym) ? (EN ? 'you own it' : 'du äger') : (EN ? 'watched' : 'bevakad'), e.typ !== 'rapport' && e.k.utdelningPerAktie ? `${bn(e.k.utdelningPerAktie, 2)} ${cur(e.k.valuta)} ${EN ? 'per share' : 'per aktie'}` : '', e.typ === 'rapport' && e.k.rapportUppskattad ? (EN ? 'preliminary' : 'preliminärt') : ''].filter(Boolean).join(' · ');
    return `<a class="n-todo" href="/bolag/${encodeURIComponent(e.k.sym)}${e.typ === 'rapport' ? '?flik=rapporter' : '?flik=kalender'}" data-link><span class="n-date"><span>${esc(bMon(d.getMonth()))}</span><b class="num">${d.getDate()}</b></span><span class="n-tt"><b>${esc(t)}</b><span>${esc(sub)}</span></span><span class="pill ${e.typ === 'rapport' ? 'info' : 'up'}">${e.typ === 'rapport' ? 'Rapport' : 'Utdelning'}</span></a>`; };
  const rowTr = (a) => { const d = new Date(a.datum + 'T12:00:00');
    return `<a class="n-todo" href="/bolag/${encodeURIComponent(a.sym)}?flik=insyn" data-link><span class="n-date"><span>${esc(bMon(d.getMonth()))}</span><b class="num">${d.getDate()}</b></span><span class="n-tt"><b>${esc(EN ? `${a.typ === 'Köp' ? 'Insider bought' : 'Insider sold'} in ${ovName(a.sym)}` : `Ledningen ${a.typ === 'Köp' ? 'köpte' : 'sålde'} i ${ovName(a.sym)}`)}</b><span>${esc([a.person, a.roll, a.varde != null ? mny(a.varde, a.valuta || 'SEK') : ''].filter(Boolean).join(' · '))}</span></span>${tradePill(a.typ)}</a>`; };
  const html = ev.map(rowEv).join('') + trades.map(rowTr).join('');
  el.innerHTML = html || `<p class="b-note">${!kal ? (EN ? 'The calendar could not be fetched right now.' : 'Kalendern kunde inte hämtas just nu.') : (EN ? 'No reports, dividends or insider trades in your stocks the next three weeks.' : 'Inga rapporter, utdelningar eller insynsaffärer i dina aktier de närmaste tre veckorna.')}</p>`;
  if (html && !kal) el.insertAdjacentHTML('beforeend', `<p class="b-src">${EN ? 'Reports and dividends could not be fetched right now.' : 'Rapporter och utdelningar kunde inte hämtas just nu.'}</p>`);
}

// Viktigast för dig: nyheter om dina aktier, sorterade efter vikt
async function nNews(newsP, all) {
  const el = $('#n-news'); if (!el) return;
  let items = [];
  if (all.length) { const d = await newsP; if (!$('#n-news')) return; if (d.ok === false && !d.items.length) { el.innerHTML = `<p class="b-note">${EN ? 'The news could not be fetched right now.' : 'Nyheterna kunde inte hämtas just nu.'}</p>`; return; } items = d.items.slice().sort((a, b) => b.poang - a.poang); }
  else { const se = await getNews('se'); if (!$('#n-news')) return; items = se.items.length ? se.items : (await getNews('world')).items; }
  if (!items.length) { el.innerHTML = `<p class="b-note">${EN ? 'No news about your stocks in the last two weeks.' : 'Inga nyheter om dina aktier de senaste två veckorna.'}</p>`; return; }
  el.innerHTML = items.slice(0, 5).map((n) => `<div class="n-nrow"><span class="n-nc" style="background:${nTopic(n)}"></span><span class="n-nt"><span class="n-ntitle">${newsTitle(n)}</span><span class="small muted num">${esc(n.tidTxt)}${n.amne ? ' · ' + esc(n.amne) : ''}${n.min ? ' · ' + esc(ovName(n.min)) : n.bolagTxt ? ' · ' + esc(n.bolagTxt) : ''}</span></span></div>`).join('');
}

// Riskläge: snittet av riskkollen vägt efter värde, hur pengarna är fördelade och det som är värt att tänka på
function nRisk(pd) {
  const el = $('#n-risk'); if (!el) return;
  const { hold, tot, risk } = pd;
  const hv = hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde);
  if (!hv.length || !tot) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing, so the risk cannot be calculated right now.' : 'Kurserna saknas, så risken kan inte räknas just nu.'}</p>`; return; }
  const lv = risk != null ? lvlOf(Math.round(risk)) : null;
  const frac = risk != null ? Math.min(1, Math.max(0, risk / 10)) : 0; const C = 2 * Math.PI * 46;
  const flags = [];
  const top = hv[0]; const n = hv.length;
  if (n > 1 && top.varde / tot > 0.25) flags.push(['warn', `${ovName(top.sym)} är ${nf((top.varde / tot) * 100, 0)} % av portföljen. Faller den aktien märks det mycket på helheten.`]);
  const br = {}; for (const h of hv) br[h.bransch] = (br[h.bransch] || 0) + h.varde; const b0 = Object.entries(br).sort((a, b) => b[1] - a[1])[0];
  if (n > 1 && b0 && b0[1] / tot > 0.5) flags.push(['warn', `${nf((b0[1] / tot) * 100, 0)} % ligger i ${b0[0].toLowerCase()}. Går det dåligt för branschen påverkas en stor del av dina pengar samtidigt.`]);
  const hog = hv.filter((h) => h.poang != null && h.poang >= 7).reduce((a, h) => a + h.varde, 0);
  if (hog / tot > 0.3) flags.push(['warn', `${nf((hog / tot) * 100, 0)} % av pengarna ligger i aktier med hög riskkoll (7 eller mer).`]);
  if (!flags.length) flags.push(['ok', 'Bra spridning: inget enskilt bolag eller bransch dominerar portföljen.']);
  el.innerHTML = `<div class="n-rk"><svg viewBox="0 0 110 110" class="n-ring" role="img" aria-label="${EN ? 'Risk check' : 'Riskkoll'} ${risk != null ? nf(risk, 1) : '–'} ${EN ? 'of 10' : 'av 10'}"><circle cx="55" cy="55" r="46" fill="none" stroke="var(--line-soft)" stroke-width="9"/><circle class="n-ringv" cx="55" cy="55" r="46" fill="none" stroke="var(--${lv ? LV[lv].c : 'line'})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 55 55)"/><text x="55" y="59" text-anchor="middle" font-size="24" font-weight="500" fill="var(--ink)">${risk != null ? nf(risk, 1) : '–'}</text><text x="55" y="75" text-anchor="middle" font-size="9" fill="var(--muted)">${EN ? 'of 10' : 'av 10'}</text></svg>
    <div class="n-conc">${lv ? `<span class="pill ${LV[lv].c}" style="align-self:flex-start">${LV[lv].t} risk</span>` : `<span class="faint small">${EN ? 'Too little data' : 'För lite data'}</span>`}
    ${hv.slice(0, 4).map((h) => `<div><span>${esc(ovName(h.sym))}</span><span class="n-cb"><i style="width:${((h.varde / tot) * 100).toFixed(0)}%;background:var(--${h.poang != null ? LV[lvlOf(h.poang)].c : 'muted'})"></i></span><b class="num">${nf((h.varde / tot) * 100, 0)} %</b></div>`).join('')}</div></div>
    ${flags.slice(0, 2).map(([k, t]) => `<div class="n-flag"><i class="${k === 'ok' ? 'up' : 'warn'}"></i><span>${esc(t)}</span></div>`).join('')}
    <p class="b-src">${EN ? 'Average of the risk check for your stocks, weighted by value. Bars show share of the portfolio, colour shows each stock\'s risk.' : 'Snittet av riskkollen för dina aktier, vägt efter värde. Staplarna visar andel av portföljen, färgen aktiens risk.'}</p>`;
}

/* ================= Din dag: vad hände med portföljen i dag ================= */
// Öppettider per börs i börsens egen tidszon. Helgdagar räknas inte, men en aktie som inte handlats i dag visas som stängd.
const BORS = [
  [/\.ST$/, 'Stockholm', 'Europe/Stockholm', '09:00', '17:30'], [/\.OL$/, 'Oslo', 'Europe/Oslo', '09:00', '16:20'], [/\.CO$/, 'Köpenhamn', 'Europe/Copenhagen', '09:00', '17:00'],
  [/\.HE$/, 'Helsingfors', 'Europe/Helsinki', '10:00', '18:30'], [/\.(DE|F)$/, 'Frankfurt', 'Europe/Berlin', '09:00', '17:30'], [/\.L$/, 'London', 'Europe/London', '08:00', '16:30'],
  [/\.(PA|AS|BR|MI|MC)$/, 'Europa', 'Europe/Paris', '09:00', '17:30'], [/^[^.]+$/, 'USA', 'America/New_York', '09:30', '16:00']];
const borsOf = (sym) => { const b = BORS.find(([rx]) => rx.test(sym)) || BORS[0]; return { namn: b[1], tz: b[2], open: b[3], close: b[4] }; };
const localHm = (tz, d = new Date()) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(d); const g = (t) => p.find((x) => x.type === t)?.value; return { hm: `${g('hour')}:${g('minute')}`, wd: g('weekday') }; };
// Börsens öppning och stängning omräknat till svensk tid i dag
const toSthlm = (tz, hm) => { const [h, m] = hm.split(':').map(Number); const now = new Date(); const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
  for (let off = -14; off <= 14; off += 0.5) { const d = new Date(`${ymd}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`); const t = new Date(d.getTime() - off * 3600e3); if (localHm(tz, t).hm === hm) return t.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' }); } return hm; };
function borsStatus(sym, tid) {
  const b = borsOf(sym); const { hm, wd } = localHm(b.tz); const helg = wd === 'Sat' || wd === 'Sun';
  const opens = toSthlm(b.tz, b.open), closes = toSthlm(b.tz, b.close);
  if (helg) return { kod: 'stangd', txt: EN ? 'Closed today' : 'Stängd i dag', bors: b.namn };
  if (hm < b.open) return { kod: 'fore', txt: (EN ? 'Opens ' : 'Öppnar ') + opens, bors: b.namn };
  if (hm >= b.close) return { kod: 'stangd', txt: (EN ? 'Closed ' : 'Stängde ') + closes, bors: b.namn };
  if (tid && !tradedToday(tid)) return { kod: 'stangd', txt: EN ? 'Not traded today' : 'Ingen handel i dag', bors: b.namn };
  return { kod: 'oppen', txt: (EN ? 'Open until ' : 'Öppen till ') + closes, bors: b.namn };
}

// I dag: samma beräkning som översikten
async function ddToday(port) {
  const d = await pfData(port);
  for (const h of d.hold) h.status = borsStatus(h.sym, h.tid);
  return { items: d.hold, fx: d.fxD, dag: d.refDag, live: d.dagIdag, ...d.day, tot: d.tot };
}
// En tidigare dag: stängningskursen den dagen mot dagen innan, för de aktier man ägde när dagen var slut
async function ddPast(port, dag) {
  const end = new Date(dag + 'T23:59:59').getTime();
  const bys = port.filter((b) => !b.tid || new Date(b.tid).getTime() <= end);
  const syms = [...new Set(bys.map((b) => b.sym))];
  const from = new Date(new Date(dag + 'T12:00:00Z').getTime() - 12 * 864e5).toISOString().slice(0, 10);
  const charts = await Promise.all(syms.map((s) => api(`/api/chart?s=${encodeURIComponent(s)}&from=${from}`, 6 * 3600e3).catch(() => null)));
  const valuta = Object.fromEntries(syms.map((s, i) => [s, charts[i]?.valuta || bys.find((b) => b.sym === s)?.kursValuta || 'SEK']));
  const curs = [...new Set(Object.values(valuta).filter((v) => v !== 'SEK'))];
  const fxc = await Promise.all(curs.map((c) => api(`/api/chart?s=${encodeURIComponent(fxPair(c))}&from=${from}`, 6 * 3600e3).catch(() => null)));
  const fx = { SEK: { F0: 1, F1: 1 } };
  curs.forEach((c, i) => { const d = closesByDay(fxc[i]?.punkter).filter(([day]) => day <= dag); const last = d[d.length - 1]; const prev = d.filter(([day]) => day < dag).pop();
    if (last) fx[c] = { F1: last[1] * fxScale(c), F0: (prev || last)[1] * fxScale(c), pair: fxPair(c), scale: fxScale(c) }; });
  const items = syms.map((s, i) => {
    const d = closesByDay(charts[i]?.punkter).filter(([day]) => day <= dag);
    const last = d[d.length - 1]; const traded = !!last && last[0] === dag; const prev = traded ? d[d.length - 2] : null;
    return { sym: s, valuta: valuta[s], buys: bys.filter((b) => b.sym === s), traded, P1: last?.[1] ?? null, P0: traded ? prev?.[1] ?? null : last?.[1] ?? null,
      status: { kod: 'stangd', bors: borsOf(s).namn, txt: traded ? (EN ? 'Traded' : 'Handlades') : (EN ? 'No trading that day' : 'Ingen handel den dagen') } };
  });
  const day = dayMath(items, fx, dag);
  return { items, fx, dag, live: false, past: true, ...day, tot: day.end };
}
async function mountDinDag() {
  const port = getPort(); const box = $('#dd-body'); const today = sthlmDay(Date.now());
  const inp = $('#dd-date');
  const go = (d) => { const url = d && d < today ? `/portfolj?flik=dagen&dag=${d}` : '/portfolj?flik=dagen'; history.replaceState(null, '', url); render(); };
  inp.addEventListener('change', () => { if (inp.value) go(inp.value > today ? today : inp.value); });
  $('#dd-today').addEventListener('click', () => go(null));
  document.querySelectorAll('.dd-step').forEach((b) => b.addEventListener('click', () => {
    let d = new Date((inp.value || today) + 'T12:00:00Z'); const step = Number(b.dataset.step);
    do { d = new Date(d.getTime() + step * 864e5); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
    const iso = d.toISOString().slice(0, 10); if (iso <= today) go(iso);
  }));
  if (!port.length) { box.innerHTML = `<div class="empty">Du har inga köp i portföljen än. <button type="button" class="linkbtn" data-pfgo="kop" data-pffocus="pf-q">Lägg till ett köp</button> så ser du här hur din dag går.${locked() ? `<div class="chips" style="justify-content:center;margin-top:12px">${demoBtn()}</div>` : ''}</div>`; return; }
  const first = port.map((b) => b.tid).filter(Boolean).sort()[0]; if (first) inp.min = sthlmDay(first);
  const q = new URLSearchParams(location.search).get('dag');
  const past = !!(q && /^\d{4}-\d{2}-\d{2}$/.test(q) && q < today);
  const fail = (txt) => { box.innerHTML = `<div class="empty" style="margin-top:16px">${txt} <button class="btn btn-ghost" id="dd-retry" type="button" style="margin-left:6px">${EN ? 'Try again' : 'Försök igen'}</button></div>`; $('#dd-retry')?.addEventListener('click', () => { memo.clear?.(); render(); }); };
  let m;
  try { m = past ? await ddPast(port, q) : await ddToday(port); }
  catch { if ($('#dd-body')) fail(EN ? 'The prices could not be fetched right now, so your day cannot be calculated.' : 'Kurserna kunde inte hämtas just nu, så din dag kan inte räknas ut.'); return; }
  if (!$('#dd-body')) return;
  if (m.items.length && m.items.every((it) => it.missing)) {
    $('#dd-bors').hidden = true;
    fail(past ? (EN ? 'The prices for that day could not be fetched right now, so the day cannot be calculated.' : 'Kurserna för den dagen kunde inte hämtas just nu, så dagen kan inte räknas ut.')
      : (EN ? 'The prices could not be fetched right now, so your day cannot be calculated.' : 'Kurserna kunde inte hämtas just nu, så din dag kan inte räknas ut.'));
    return;
  }
  const { items, dag } = m; const change = m.change;
  const wd = new Date(dag + 'T12:00:00Z').getUTCDay();
  $('#dd-bors').hidden = past;
  if (past) {
    $('#dd-sub').textContent = `${dayShort(dag + 'T12:00:00')} · ${EN ? 'closing prices compared with the day before' : 'stängningskurser jämfört med dagen innan'}`;
    if (!items.length) { box.innerHTML = `<div class="empty" style="margin-top:16px">${EN ? "You didn't own any stocks in the portfolio that day." : 'Du ägde inga aktier i portföljen den dagen.'}</div>`; return; }
    if (wd === 0 || wd === 6 || items.every((it) => !it.traded)) { box.innerHTML = `<div class="empty" style="margin-top:16px">${EN ? 'The markets were closed that day. Pick another day.' : 'Börserna var stängda den dagen. Välj en annan dag.'}</div>`; return; }
  } else {
    const borser = {}; for (const h of items) borser[h.status.bors] = borser[h.status.bors] || h.status;
    $('#dd-bors').innerHTML = Object.values(borser).map((b) => `<span class="dd-bors ${b.kod}"><i></i>${esc(b.bors)} · ${esc(b.txt)}</span>`).join('');
    if (dag) $('#dd-sub').textContent = m.live ? `${dayShort(dag + 'T12:00:00')} · ${EN ? 'compared with the previous close' : 'jämfört med gårdagens stängning'}` : (EN ? `No trading yet today. Showing the last trading day, ${dayShort(dag + 'T12:00:00')}.` : `Ingen handel än i dag. Här är senaste börsdagen, ${dayShort(dag + 'T12:00:00')}.`);
  }
  // Rader: aktierna och valutans rörelse, sorterade efter påverkan i kronor
  const stocks = items.filter((h) => h.idag != null && !h.missing);
  const fxRows = Object.entries(m.fxEff || {}).map(([c, v]) => ({ fx: c, idag: v, pct: m.fx[c] ? (m.fx[c].F1 / m.fx[c].F0 - 1) * 100 : null }));
  const rows = [...stocks, ...fxRows].sort((a, b) => b.idag - a.idag);
  // Hela kronor som summerar exakt till dagens resultat (största rest får avrundningen)
  { const target = Math.round(change); const fl = rows.map((x) => Math.floor(x.idag)); let left = target - fl.reduce((a, v) => a + v, 0);
    const order = rows.map((x, i) => [x.idag - Math.floor(x.idag), i]).sort((a, b) => b[0] - a[0]);
    rows.forEach((x, i) => { x.kr = fl[i]; }); for (const [, i] of order) { if (left <= 0) break; rows[i].kr += 1; left -= 1; } }
  const notYet = items.filter((h) => h.idag == null && !h.missing); const missing = items.filter((h) => h.missing);
  const up = stocks.filter((h) => h.idag > 0).sort((a, b) => b.idag - a.idag), down = stocks.filter((h) => h.idag < 0).sort((a, b) => a.idag - b.idag);
  const sentence = [up[0] ? `${EN ? 'Biggest lift' : 'Mest upp'}: <b>${esc(ovName(up[0].sym))}</b> ${krDiff(up[0].kr ?? up[0].idag)}` : '', down[0] ? `${EN ? 'Biggest drag' : 'Mest ner'}: <b>${esc(ovName(down[0].sym))}</b> ${krDiff(down[0].kr ?? down[0].idag)}` : ''].filter(Boolean).join(' · ');
  const startLbl = EN ? 'Start of the day' : 'Början av dagen', endLbl = m.live ? (EN ? 'Now' : 'Nu') : (EN ? 'End of the day' : 'Slutet av dagen');
  const fxKr = rows.filter((x) => x.fx).reduce((a, x) => a + x.kr, 0);
  const dayLbl = m.live ? `${EN ? 'Your day' : 'Din dag'} · ${dayShort(dag + 'T12:00:00')}` : dayShort(dag + 'T12:00:00');
  // Från gårdagen till nu: varje rad flyttar summan uppåt eller nedåt
  let acc = 0; const steps = rows.map((x) => { const from = acc; acc += x.kr; return { x, from, to: acc }; });
  const wlo = Math.min(0, ...steps.map((s) => Math.min(s.from, s.to)), change), whi = Math.max(0, ...steps.map((s) => Math.max(s.from, s.to)), change); const wsp = whi - wlo || 1;
  const wbar = (a, b, cls) => `<span class="p-wfb"><i class="z" style="left:${((0 - wlo) / wsp * 100).toFixed(1)}%"></i><i class="${cls}" style="left:${((Math.min(a, b) - wlo) / wsp * 100).toFixed(1)}%;width:${Math.max(0.6, Math.abs(b - a) / wsp * 100).toFixed(1)}%"></i></span>`;
  const wrow = ({ x, from, to }) => `${x.fx ? '<div class="p-wf">' : `<a class="p-wf" href="/bolag/${encodeURIComponent(x.sym)}" data-link>`}<span class="p-wfn">${x.fx ? `${EN ? 'Currency' : 'Valutan'} ${esc(x.fx)}` : esc(ovName(x.sym))}</span>${wbar(from, to, x.kr >= 0 ? 'up' : 'down')}<b class="num ${tone(x.kr)}">${krDiff(x.kr)}</b><span class="num small muted">${x.fx ? (x.pct != null ? pct(x.pct, 2) : '') : x.d1Dag != null ? pct(x.d1Dag, 1) : ''}</span>${x.fx ? '</div>' : '</a>'}`;
  // Värmekarta: ytan efter värde, färgen efter dagens rörelse
  const heat = (c) => { if (c == null) return 'var(--surface)'; const t = Math.max(-1, Math.min(1, c / 3)); const a = Math.abs(t); const mix = (x, y) => Math.round(x + (y - x) * a); return t >= 0 ? `rgb(${mix(42, 35)},${mix(47, 130)},${mix(56, 79)})` : `rgb(${mix(42, 180)},${mix(47, 54)},${mix(56, 44)})`; };
  const hv = items.filter((h) => !h.missing && (h.end || 0) > 0).sort((a, b) => b.end - a.end);
  const nRows = hv.length <= 3 ? 1 : hv.length <= 7 ? 2 : 3; const per = Math.ceil(hv.length / nRows);
  const hRows = Array.from({ length: nRows }, (_, i) => hv.slice(i * per, (i + 1) * per)).filter((r) => r.length);
  const hTot = hv.reduce((a, h) => a + h.end, 0) || 1;
  box.innerHTML = `
    <div class="b-grid">
      <section class="b-card c8 p-dhero">
        <div class="p-dsay"><span class="b-lbl">${esc(dayLbl)}</span><span class="p-dbig">${EN ? (m.live ? 'Your stocks have moved' : 'Your stocks moved') : 'Dina aktier har gått'} <b class="num ${tone(change)}">${Math.round(change) ? krDiff(change) : '0 kr'}</b> <span class="num ${tone(change)}">${m.pct != null ? `(${pctDiff(m.pct)})` : ''}</span></span><span class="small muted">${sentence || (EN ? 'No movement.' : 'Ingen rörelse.')}</span></div>
        ${missing.length ? `<p class="dd-warn small">${EN ? `${missing.length === 1 ? '1 stock' : `${missing.length} stocks`} could not be fetched and ${missing.length === 1 ? 'is' : 'are'} not included in the numbers.` : `${missing.length === 1 ? '1 aktie' : `${missing.length} aktier`} kunde inte hämtas och räknas inte med i siffrorna.`}</p>` : ''}
        <div id="dd-chart" class="p-dchart">${loading(EN ? 'Loading the day …' : 'Hämtar dagens kurser …')}</div>
        <div class="dd-axis small num" id="dd-axis"></div>
        <div class="p-dflow">
          <div><span>${startLbl}</span><b class="num">${sekBig(m.start)}</b><span>${past ? (EN ? 'previous close' : 'föregående stängning') : (EN ? "yesterday's close" : 'gårdagens stängning')}</span></div>
          ${m.added ? `<div><span>${EN ? 'Added during the day' : 'Insatt under dagen'}</span><b class="num">+${sekBig(m.added)}</b><span>${EN ? 'purchases' : 'köp'}</span></div>` : ''}
          <div><span>${EN ? 'The stocks' : 'Aktierna'}</span><b class="num ${tone(change - fxKr)}">${krDiff(change - fxKr)}</b><span>${EN ? 'price moves' : 'kursernas rörelse'}</span></div>
          <div><span>${EN ? 'Currency effect' : 'Valutans effekt'}</span><b class="num ${tone(fxKr)}">${krDiff(fxKr)}</b><span>${EN ? 'exchange rates' : 'växelkurserna'}</span></div>
          <div><span>${endLbl}</span><b class="num">${sekBig(m.end)}</b><span>${m.live ? (EN ? 'latest prices' : 'senaste kurserna') : (EN ? 'at close' : 'vid stängning')}</span></div>
        </div>
      </section>
      <section class="b-card c4"><h2 class="b-lbl">${m.live ? (EN ? 'From yesterday until now' : 'Från gårdagen till nu') : (EN ? 'From start to end of the day' : 'Från början till slutet av dagen')}</h2><span class="small faint">${EN ? 'Each stock adds or subtracts' : 'Varje aktie lägger till eller drar ifrån'}</span>
        ${steps.map(wrow).join('')}
        ${notYet.length ? `<div class="dd-sep small muted">${past ? (EN ? 'No trading that day' : 'Ingen handel den dagen') : (EN ? 'Not traded yet today' : 'Har inte handlats i dag än')}: ${esc(notYet.map((h) => ovName(h.sym)).join(', '))}</div>` : ''}
        ${missing.length ? `<div class="dd-sep small muted">${EN ? 'Could not be fetched' : 'Kunde inte hämtas'}: ${esc(missing.map((h) => ovName(h.sym)).join(', '))}</div>` : ''}
        <div class="p-wf p-wft"><span class="p-wfn"><b>${EN ? 'Total' : 'Summa'}</b></span>${wbar(0, change, change >= 0 ? 'up' : 'down')}<b class="num ${tone(change)}">${krDiff(change)}</b><span class="num small muted">${m.pct != null ? pctDiff(m.pct) : ''}</span></div></section>
      <section class="b-card c7"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Heat map' : 'Värmekarta'}</h2><span class="small faint">${EN ? 'size = value, colour = the day\'s move' : 'storlek = värde, färg = dagens rörelse'}</span></div>
        <div class="p-heat">${hRows.map((r) => `<div class="p-hrow" style="flex:${r.reduce((a, h) => a + h.end, 0) / hTot}">${r.map((h) => `<a class="p-hc" href="/bolag/${encodeURIComponent(h.sym)}" data-link style="flex:${h.end / hTot};background:${heat(h.d1Dag)}" title="${esc(ovName(h.sym))}: ${h.d1Dag != null ? pct(h.d1Dag, 1) : ''} · ${sekBig(h.end)}"><b>${esc(ovName(h.sym))}</b><span class="num">${h.d1Dag != null ? pct(h.d1Dag, 1) : (EN ? 'no trading' : 'ingen handel')}</span></a>`).join('')}</div>`).join('')}</div></section>
      <section class="b-card c5"><h2 class="b-lbl">${EN ? 'The day in numbers' : 'Dagen i siffror'}</h2><div id="dd-kv">${loading()}</div></section>
      <section class="b-card c12"><div class="b-ch"><h2 class="b-lbl">${EN ? 'News about the stocks that moved most' : 'Nyheter om dem som rörde sig mest'}</h2></div><div id="dd-news">${loading('Hämtar nyheter …')}</div></section>
    </div>
    <p class="small faint" style="margin:0">${EN ? "Start of the day is what your stocks were worth at the previous close. End of the day is what they are worth now, or at the day's close. The difference is exactly the stocks' moves plus the currency's move. Purchases during the day count as money added, not as profit." : 'Början av dagen är vad dina aktier var värda vid föregående stängning. Slutet är vad de är värda nu, eller vid dagens stängning. Skillnaden är exakt aktiernas rörelse plus valutans rörelse. Köp under dagen räknas som insatta pengar, inte som vinst.'}</p>`;

  // Dagen i siffror, med OMXS30 samma dag
  const traded = stocks.filter((h) => h.d1Dag != null).sort((a, b) => b.d1Dag - a.d1Dag);
  const omxFrom = new Date(new Date(dag + 'T12:00:00Z').getTime() - 12 * 864e5).toISOString().slice(0, 10);
  api(`/api/chart?s=${encodeURIComponent('^OMX')}&from=${omxFrom}`, m.live ? 5 * 60e3 : 6 * 3600e3).catch(() => null).then((c) => {
    const el = $('#dd-kv'); if (!el) return;
    const cl = closesByDay(c?.punkter).filter(([d]) => d <= dag); const last = cl[cl.length - 1]; const prev = cl[cl.length - 2];
    const omx = last && prev && last[0] === dag ? (last[1] / prev[1] - 1) * 100 : null;
    const kv = (k, v, cls = '') => `<div class="b-kv"><span>${esc(k)}</span><b class="num ${cls}">${v}</b></div>`;
    el.innerHTML = [
      traded[0] ? kv(EN ? 'Best' : 'Bäst', `${esc(ovName(traded[0].sym))} ${pct(traded[0].d1Dag, 1)}`, tone(traded[0].d1Dag)) : '',
      traded.length > 1 ? kv(EN ? 'Worst' : 'Sämst', `${esc(ovName(traded[traded.length - 1].sym))} ${pct(traded[traded.length - 1].d1Dag, 1)}`, tone(traded[traded.length - 1].d1Dag)) : '',
      kv(EN ? 'Rose' : 'Steg', `${traded.filter((h) => h.d1Dag > 0).length} ${EN ? 'of' : 'av'} ${traded.length}`),
      ...Object.entries(m.fx || {}).filter(([k, f]) => k !== 'SEK' && f.F0 && items.some((h) => h.valuta === k)).map(([k, f]) => kv(`${EN ? 'Currency' : 'Valutan'} ${k}/SEK`, pct((f.F1 / f.F0 - 1) * 100, 2), tone(f.F1 / f.F0 - 1))),
      kv(EN ? 'OMXS30 that day' : 'OMXS30 samma dag', omx != null ? pct(omx, 2) : `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`, tone(omx)),
      omx != null && m.pct != null ? kv(EN ? 'Your portfolio vs OMXS30' : 'Din portfölj mot OMXS30', `${pct(m.pct - omx, 2).replace(' %', '')} ${EN ? 'pp' : 'p.e.'}`, tone(m.pct - omx)) : '',
      m.added ? kv(EN ? 'Bought during the day' : 'Köpt under dagen', sekBig(m.added)) : ''
    ].join('');
  });

  // Kurvan med nyheterna som prickar
  Promise.all([dayCurve(m), getMyNews().catch(() => ({ items: [] }))]).then(([c, nw]) => { const el = $('#dd-chart'); if (!el) return;
    if (c.error) { const T = {
        old: ['Prices every five minutes are only available for the last 60 days, so the curve for this day cannot be shown. The numbers are still correct.', 'Kurser var femte minut finns bara för de senaste 60 dagarna, så kurvan för den här dagen kan inte visas. Siffrorna stämmer ändå.'],
        fetch: ['The prices for the curve could not be fetched right now. The numbers are still correct. Try again in a while.', 'Kurserna för kurvan kunde inte hämtas just nu. Siffrorna stämmer ändå. Prova igen om en stund.'],
        none: ['None of your stocks have traded yet, so there is no curve to show.', 'Ingen av dina aktier har handlats än, så det finns ingen kurva att visa.'],
        live: ['The curve appears when there are prices from today for all your stocks.', 'Kurvan visas när det finns kurser från i dag för alla dina aktier.'],
        partial: ['Prices every five minutes are missing for some of your stocks that day, so the curve cannot be shown. The numbers are still correct.', 'Kurser var femte minut saknas för några av dina aktier den dagen, så kurvan kan inte visas. Siffrorna stämmer ändå.'] }[c.error] || ['The curve cannot be shown right now.', 'Kurvan kan inte visas just nu.'];
      el.innerHTML = `<p class="b-note">${EN ? T[0] : T[1]}</p>`; return; }
    const pts = c.pts; const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    const own = (nw.items || []).filter((n) => n.agd).sort((a, b) => b.poang - a.poang); const dots = [];
    for (const nn of own) { const t = new Date(nn.datum).getTime() / 1000; if (t < t0 || t > t1) continue; if (dots.some((d) => Math.abs(new Date(d.datum).getTime() / 1000 - t) < (t1 - t0) * 0.03)) continue; dots.push(nn); if (dots.length === 6) break; }
    nDraw(el, pts, { base: 0, money: false, dots });
    const hm = (t) => HMF.format(new Date(t * 1000));
    if ($('#dd-axis')) $('#dd-axis').innerHTML = `<span>${hm(t0)}</span><span></span><span>${hm(t1)}</span>`;
  }).catch(() => { const el = $('#dd-chart'); if (el) el.innerHTML = `<p class="b-note">${EN ? 'The curve could not be shown right now. The numbers are still correct.' : 'Kurvan kunde inte visas just nu. Siffrorna stämmer ändå.'}</p>`; });
  // Nyheter från dagen om de tre som påverkade mest
  const top = stocks.slice().sort((a, b) => Math.abs(b.idag) - Math.abs(a.idag)).slice(0, 3);
  Promise.all(top.map((h) => api('/api/news?s=' + encodeURIComponent(h.sym), 10 * 60e3).then((n) => (n?.error ? null : (n?.items || []).map((x) => prepNews(x, null, h.sym)))).catch(() => null))).then((res0) => {
    const el = $('#dd-news'); if (!el) return;
    if (!top.length) { el.innerHTML = `<p class="small muted" style="margin:0">${EN ? 'None of your stocks have moved yet, so there is no news to show.' : 'Ingen av dina aktier har rört sig än, så det finns inga nyheter att visa.'}</p>`; return; }
    if (res0.every((x) => x == null)) { el.innerHTML = `<p class="small muted" style="margin:0">${EN ? 'The news could not be fetched right now. Try again in a while.' : 'Nyheterna kunde inte hämtas just nu. Prova igen om en stund.'}</p>`; return; }
    const res = res0.map((x) => x || []);
    const dayStart = new Date(dag + 'T00:00:00').getTime(); const from = past ? dayStart - 6 * 3600e3 : Date.now() - 36 * 3600e3; const to = past ? dayStart + 30 * 3600e3 : Infinity; const seen = new Set();
    const list = res.flat().filter((n) => { const t = new Date(n.datum).getTime(); return t >= from && t <= to; }).filter((n) => { const k = n.lank || n.rubrik; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => String(b.datum).localeCompare(String(a.datum))).slice(0, 6);
    el.innerHTML = list.length ? list.map(newsRow).join('') : `<p class="small muted" style="margin:0">${past ? (EN ? 'No news saved from that day about these stocks. News is kept for a limited time.' : 'Inga nyheter från den dagen om de här aktierna. Nyheter finns bara kvar en begränsad tid.') : (EN ? 'No news in the last day about the stocks that moved most.' : 'Inga nyheter det senaste dygnet om aktierna som rörde sig mest.')}</p>`;
  });
}

/* ================= Sök ================= */
const POPULAR = [
  { sym: 'VOLV-B.ST', namn: 'Volvo B', typ: 'Aktie' },
  { sym: 'INVE-B.ST', namn: 'Investor B', typ: 'Aktie' },
  { sym: 'EVO.ST', namn: 'Evolution', typ: 'Aktie' },
  { sym: 'ERIC-B.ST', namn: 'Ericsson B', typ: 'Aktie' },
  { sym: 'AAPL', namn: 'Apple', typ: 'Aktie' },
  { sym: 'NVDA', namn: 'Nvidia', typ: 'Aktie' },
  { sym: 'SPY', namn: 'SPDR S&P 500 ETF', typ: 'ETF' },
  { sym: 'EWD', namn: 'iShares MSCI Sweden ETF', typ: 'ETF' }
];

function viewSok(params) {
  const q = params.get('q') || '';
  return `
  ${topbar([['Översikt', '/oversikt'], ['Bolag', '/sok']], false)}
  <div class="stack" style="gap:6px">
    <span class="eyebrow">Aktier, fonder, ETF:er, ETP:er och krypto. Samma riskkoll för allt.</span>
    <h1 class="title">Sök bland allt du kan spara i</h1>
  </div>
  <form class="big-search" role="search" data-sokform>
    ${svg('search', 22, '#6B6F76')}
    <label class="sr-only" for="sokq">Sök aktie, fond, ETF eller krypto</label>
    <input id="sokq" name="q" type="search" value="${esc(q)}" placeholder="Skriv ett namn eller en ticker, till exempel Volvo, Avanza Global eller Bitcoin" autocomplete="off">
    <button class="btn" type="submit">Sök</button>
  </form>
  <div class="chips sok-typ" role="group" aria-label="Typ av värdepapper">${SOK_TYP.map(([k, t]) => `<button type="button" class="chip-btn" data-styp="${k}" aria-pressed="${k === 'alla'}">${esc(t)}</button>`).join('')}</div>
  <section class="stack" style="gap:12px" aria-live="polite" id="sok-res" hidden>
    <span class="label-up" id="results-label"></span>
    <div id="results"></div>
  </section>
  <div id="sok-upptack">${loading('Hämtar …')}</div>
  ${footer()}`;
}
const SOK_TYP = [['alla', 'Alla'], ['aktie', 'Aktier'], ['fond', 'Fonder'], ['etf', 'ETF'], ['etp', 'ETP och certifikat'], ['krypto', 'Krypto']];
const SOK_GRUPP = { aktie: 'Aktier', fond: 'Fonder', etf: 'ETF', etp: 'ETP och certifikat', krypto: 'Krypto', index: 'Index' };
const typOfRes = (r) => { const t = String(r.typ || ''); return /Krypto/.test(t) ? 'krypto' : /^Fond/.test(t) ? 'fond' : /^ETF/.test(t) ? 'etf' : /^(ETP|Certifikat)/.test(t) ? 'etp' : /^Index/.test(t) ? 'index' : 'aktie'; };

// Senast besökta sidor, bara i den här webbläsaren
const SENKEY = 'mk-senast';
const getSenast = () => { try { const v = JSON.parse(localStorage.getItem(SENKEY)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : []; } catch { return []; } };
const pushSenast = (sym) => { try { localStorage.setItem(SENKEY, JSON.stringify([sym, ...getSenast().filter((x) => x !== sym)].slice(0, 8))); } catch { /* privat läge */ } };

function resultsHTML(list, q) {
  return list.map((r) => {
    const x = q?.[r.sym];
    return `<a class="result tilt" href="/bolag/${encodeURIComponent(r.sym)}" data-link data-namn="${esc(r.klass ? `${r.namn}, ${r.typ}` : r.namn)}" data-sym="${esc(r.sym)}">
      ${av(r.sym, null, r.namn)}
      <span style="flex:1;min-width:0"><span style="display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.namn)}</span><span class="small muted">${esc([r.typ, r.sym].filter(Boolean).join(' · '))}</span></span>
      ${x?.kurs != null ? `<span class="r" style="flex:none;text-align:right"><span class="num small" style="display:block">${esc(kr(x.kurs))} ${esc(cur(x.valuta))}</span><span class="pill ${tone(x.d1)} small">${x.d1 != null ? esc(pct(x.d1, 1)) : '–'}</span></span>` : '<span class="muted" aria-hidden="true">→</span>'}
    </a>`;
  }).join('');
}

// Upptäck: alla tillgångsslag med antal, störst rörelse i dag, största bolagen och det man tittade på senast
async function sokUpptack() {
  const box = $('#sok-upptack'); if (!box) return;
  const L = (u) => api(u, 10 * 60e3).then((d) => (d && !d.error ? d.aktier || d.items || [] : null)).catch(() => null);
  const [se, nord, us, fonder, etfSe, etfUs, etp, krypto] = await Promise.all(['/api/aktier?m=se', '/api/aktier?m=nord', '/api/aktier?m=us', '/api/lista?typ=fonder', '/api/lista?typ=etf&m=se', '/api/lista?typ=etf&m=us', '/api/lista?typ=etp', '/api/lista?typ=krypto'].map(L));
  if (!$('#sok-upptack')) return;
  const n = (a) => (a ? a.length.toLocaleString(L) : '–');
  const ex = (a, k = 3) => (a ? a.slice().sort((x, y) => (y.mcapSek ?? y.mcap ?? y.storlek ?? 0) - (x.mcapSek ?? x.mcap ?? x.storlek ?? 0)).slice(0, k).map((x) => x.namn.replace(/\s*\(publ\.?\)/i, '').replace(/,?\s*(ser\.?\s*)?[AB](-aktie)?$/i, '')).join(', ') + ' …' : '');
  const tile = (t, href, cnt, d, e) => `<a class="card up-tile" href="${href}" data-link><span class="up-h"><b>${esc(t)}</b><span class="or" aria-hidden="true">→</span></span><span class="small muted">${esc(d)}</span><span class="num up-n">${cnt}</span><span class="small faint">${esc(e)}</span></a>`;
  const etf = etfSe || etfUs ? [...(etfSe || []), ...(etfUs || [])] : null;
  const tiles = [
    tile('Svenska aktier', '/aktier', n(se), 'Stockholmsbörsen och First North', ex(se)),
    tile('Nordiska aktier', '/aktier?m=nord', n(nord), 'Oslo, Helsingfors och Köpenhamn', ex(nord)),
    tile('Amerikanska aktier', '/aktier?m=us', n(us), 'Bolag över 2 miljarder dollar', ex(us)),
    tile('Fonder', '/aktier?typ=fonder', n(fonder), 'Fonder som handlas i Sverige', ex(fonder)),
    tile('ETF och ETP', '/aktier?typ=etf', etf || etp ? ((etf?.length || 0) + (etp?.length || 0)).toLocaleString(L) : '–', 'Börshandlade fonder och produkter', ex(etfSe, 2)),
    tile('Krypto', '/aktier?typ=krypto', n(krypto), 'De största kryptovalutorna, i kronor', ex(krypto))
  ].join('');
  // Störst rörelse: bolag på minst en miljard och kryptovalutor som inte är stablecoins
  const movers = [...(se || []).filter((a) => (a.mcap || 0) >= 1e9).map((a) => ({ ...a, t: 'Aktie' })), ...(krypto || []).filter((a) => !a.stable).map((a) => ({ ...a, t: 'Krypto' }))].filter((a) => a.d1 != null).sort((a, b) => Math.abs(b.d1) - Math.abs(a.d1)).slice(0, 5);
  const big = (se || []).slice().sort((a, b) => (b.mcap || 0) - (a.mcap || 0)).slice(0, 5).map((a) => ({ ...a, t: 'Aktie' }));
  const row = (a) => `<a class="row-link up-row" href="/bolag/${encodeURIComponent(a.sym)}" data-link data-namn="${esc(a.namn)}"><span class="grow" style="min-width:0"><b class="up-nm">${esc(a.namn)}</b> <span class="small faint">${esc(a.kod || a.sym.split('.')[0])}</span></span>${a.t ? `<span class="pill outline small">${esc(a.t)}</span>` : ''}<b class="num ${tone(a.d1)}" style="width:64px;text-align:right">${a.d1 != null ? esc(pct(a.d1, 1)) : '–'}</b></a>`;
  const sen = getSenast();
  const senQ = sen.length ? await getQuotes(sen).catch(() => ({})) : {};
  if (!$('#sok-upptack')) return;
  box.innerHTML = `<div class="grid g3 up-grid">${tiles}</div>
    <div class="grid g3" style="margin-top:16px">
      <section class="card"><h2 class="label-up" style="margin:0 0 4px">Störst rörelse i dag</h2>${movers.map(row).join('') || '<p class="small muted">Saknas just nu.</p>'}<p class="small faint" style="margin:8px 0 0">Svenska bolag över en miljard kronor och kryptovalutor utom stablecoins.</p></section>
      <section class="card"><h2 class="label-up" style="margin:0 0 4px">Störst på Stockholmsbörsen</h2>${big.map(row).join('') || '<p class="small muted">Saknas just nu.</p>'}<p class="small faint" style="margin:8px 0 0">Efter börsvärde.</p></section>
      <section class="card"><h2 class="label-up" style="margin:0 0 4px">Du tittade senast på</h2>${sen.length ? sen.slice(0, 5).map((s) => row({ sym: s, namn: nameOf(s), d1: senQ[s]?.d1 ?? null, t: senQ[s]?.typ || '' })).join('') : '<p class="small muted">Sidor du öppnar visas här.</p>'}<p class="small faint" style="margin:8px 0 0">Sparas bara i den här webbläsaren.</p></section>
    </div>`;
}

function mountSok(params) {
  let q = params.get('q') || ''; let typ = 'alla';
  let timer;
  const label = (t) => { $('#results-label').textContent = t; };
  const showRes = (on) => { $('#sok-res').hidden = !on; $('#sok-upptack').hidden = on; };
  const search = async () => {
    const term = q.trim();
    history.replaceState(null, '', '/sok' + (term ? '?q=' + encodeURIComponent(term) : ''));
    if (term.length < 2) { showRes(false); return; }
    showRes(true); label('Söker …');
    const res = await api('/api/search?q=' + encodeURIComponent(term) + (typ !== 'alla' ? '&typ=' + typ : ''), 60 * 60e3);
    if (term !== q.trim() || !$('#results')) return;
    if (!res?.results) { label('Sökningen fungerar inte just nu'); $('#results').innerHTML = `<div class="empty">${esc(errText(res))}</div>`; return; }
    const n = res.results.length;
    label(n ? `${n} ${n === 1 ? 'träff' : 'träffar'} för "${term}"` : `Inga träffar för "${term}"`);
    if (!n) { $('#results').innerHTML = `<div class="empty">${typ !== 'alla' ? 'Prova att välja Alla, eller skriv' : 'Prova'} namnet eller tickern, till exempel "AAPL", "Investor" eller "Bitcoin".</div>`; return; }
    // Grupperat per sort, i samma ordning som träffarna
    const groups = []; for (const r of res.results) { const g = typOfRes(r); let x = groups.find((y) => y[0] === g); if (!x) groups.push(x = [g, []]); x[1].push(r); }
    const draw = (qq) => { $('#results').innerHTML = groups.map(([g, list]) => `<div class="sok-grp"><div class="sok-gh"><span class="label-up">${esc(SOK_GRUPP[g])}</span><span class="small faint">${list.length} ${list.length === 1 ? 'träff' : 'träffar'}</span></div><div class="results-grid">${resultsHTML(list, qq)}</div></div>`).join(''); };
    draw(null);
    const qq = await getQuotes(res.results.map((r) => r.sym)).catch(() => null);
    if (qq && term === q.trim() && $('#results')) draw(qq);
  };
  if (q) search(); else showRes(false);
  sokUpptack();
  const input = $('#sokq');
  input.addEventListener('input', () => { q = input.value; clearTimeout(timer); timer = setTimeout(search, 350); });
  $('[data-sokform]').addEventListener('submit', (e) => {
    e.preventDefault(); q = input.value; clearTimeout(timer);
    // Enter med en träff i listan går direkt till första träffen
    const first = $('#results a.result');
    if (first && q.trim().length >= 2 && $('#results-label').textContent.includes('träff')) { rememberName(first.dataset.sym, first.dataset.namn); navigate(first.getAttribute('href')); return; }
    search();
  });
  $('.sok-typ').addEventListener('click', (e) => { const b = e.target.closest('[data-styp]'); if (!b) return; typ = b.dataset.styp; document.querySelectorAll('[data-styp]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); if (q.trim().length >= 2) search(); else $('#sokq').focus(); });
  $('.main').addEventListener('click', (e) => { const a = e.target.closest('a.result, a.up-row'); if (a) rememberName(a.dataset.sym || decodeURIComponent(a.getAttribute('href').split('/').pop()), a.dataset.namn); });
}

async function getStock(sym) {
  const s = await api('/api/stock?s=' + encodeURIComponent(sym), 10 * 60e3);
  if (!s || s.error) return { error: s };
  if (s.namn === sym) { s.namn = nameOf(sym); if (s.sammanfattning) s.sammanfattning = s.sammanfattning.replace(sym + ':', s.namn + ':'); }
  else rememberName(sym, s.aktieslag ? `${s.namn}, ${s.aktieslag}` : s.namn);
  return s;
}

/* ================= Nyheter ================= */
// En spalt som en tidning: stor bild överst, sedan listan med små bilder. Trycker man på en nyhet öppnas den i en panel.
// Tidningarnas text får vi inte visa i sin helhet, så där visas källans bild och ingress och en knapp till artikeln.
// Bolagens egna meddelanden visas i sin helhet.
const NW_TABS = [['allt', 'Allt'], ['mina', 'Mina aktier'], ['se', 'Sverige'], ['world', 'Världen'], ['md', 'Bolagen själva'], ['insyn', 'Insyn']];
function viewNyheter() {
  const tabs = NW_TABS.filter(([k]) => k !== 'mina' || newsMine());
  return `
  ${topbar([['Översikt', '/oversikt'], ['Nyheter', '/nyheter']])}
  <div class="nw nx">
    <div class="nx-head">
      <div class="stack" style="gap:4px"><h1 class="title">${EN ? 'News' : 'Nyheter'}</h1><span class="eyebrow" id="news-status">${EN ? 'Fetching news …' : 'Hämtar nyheter …'}</span></div>
      <div class="ut-pills nw-tabs" role="tablist" aria-label="Nyheter">${tabs.map(([k, t]) => `<button type="button" role="tab" data-region="${k}">${esc(t)}</button>`).join('')}</div>
    </div>
    <div class="nw-sub" id="nw-sub"></div>
    <div class="nx-top" id="nx-top">
      <div class="nx-l"><div id="nw-lead"></div><section class="b-card nx-vik" id="nx-vik" hidden></section></div>
      <div class="nx-r"><section class="nx-ai" id="nx-ai" hidden aria-live="polite"></section><div class="nx-side" id="nx-side"></div></div>
    </div>
    <section aria-label="${EN ? 'News list' : 'Nyhetslista'}" id="newslist" class="nx-grid">${loading(EN ? 'Fetching news …' : 'Hämtar nyheter …')}</section>
    <p class="small faint nw-help" id="news-help"></p>
  </div>
  <div class="nw-back" id="nw-back" hidden></div>
  <aside class="nw-panel" id="nw-panel" role="dialog" aria-modal="true" aria-labelledby="nw-ph" hidden></aside>
  ${footer()}`;
}

// Fliken "Mina aktier" visas för den som har köp eller en egen bevakningslista
const newsMine = () => (ACC.user || getPort().length > 0) && mySyms().all.length > 0;
async function getMyNews() {
  const { port, all } = mySyms(); const syms = [...port, ...all.filter((x) => !port.includes(x))].slice(0, 20);
  const res = await Promise.all(syms.map((sym) => api('/api/news?s=' + encodeURIComponent(sym), 10 * 60e3).then((n) => (n?.error ? null : (n?.items || []).map((x) => ({ ...prepNews(x, null, sym), min: sym, agd: port.includes(sym) })))).catch(() => null)));
  if (res.every((x) => x == null)) return { ok: false, error: { error: 'upstream' }, items: [] };
  const seen = new Set(); const now = Date.now();
  const items = res.flat().filter(Boolean).filter((n) => { const k = n.lank || n.rubrik; if (seen.has(k)) return false; seen.add(k); return true; })
    .filter((n) => now - new Date(n.datum).getTime() < 14 * dayMs);
  return { ok: true, hamtad: new Date().toISOString(), items, mina: true };
}

// Börsens stängning (svensk tid) och jämförelseindex för en ticker
const mktOf = (sym) => { const x = String(sym).split('.')[1] || ''; return x === 'ST' ? { close: 17 * 60 + 30, idx: '^OMX', idxNamn: 'OMXS30' } : x === 'CO' ? { close: 17 * 60, idx: '^OMXC25', idxNamn: 'OMXC25' } : x === 'HE' ? { close: 17 * 60 + 30, idx: '^OMXH25', idxNamn: 'OMXH25' } : x === 'OL' ? { close: 16 * 60 + 20, idx: 'OSEBX.OL', idxNamn: 'OSEBX' } : x ? null : { close: 22 * 60, idx: '^GSPC', idxNamn: 'S&P 500' }; };
// Antal aktier man ägde när nyheten kom: bara köp gjorda före nyheten (äldre innehav utan datum räknas med)
const heldQty = (sym, iso) => { const t = iso ? Date.parse(iso) : NaN; return getPort().filter((b) => b.sym === sym && (!b.tid || !Number.isFinite(t) || Date.parse(b.tid) <= t)).reduce((s, b) => s + (b.antal || 0), 0); };
// "Det här betyder för dig": kursreaktionen gånger antal aktier, i kronor
function forDigHTML(sym, P, I, iso, fx) {
  const m = mktOf(sym); if (!m) return '';
  const r = mdReact(P, I, iso, m.close);
  const q = heldQty(sym, iso);
  const kr = r && r.after != null && q > 0 && fx ? (P[r.after][1] - P[r.b][1]) * q * fx : null;
  return kr != null ? `<div class="nx-me"><span><b>${EN ? 'What it means for you' : 'Det här betyder för dig'}</b> · ${EN ? `your ${nfAntal(q)} shares` : `dina ${nfAntal(q)} aktier`}${r.live ? (EN ? ', so far today' : ', hittills i dag') : ''}</span><b class="num ${tone(kr)}">${kr >= 0 ? '+' : '−'}${esc(sek(Math.abs(kr)))}</b></div>` : '';
}

// En nyhet, ett bolagsmeddelande eller en insynsaffär i samma form
const nwNews = (n) => { const sym = n.min || n.sym || null; return { k: 'nyhet', id: 'n:' + (n.lank || n.rubrik), tid: n.datum, rubrik: n.rubrik, text: n.text || '', kalla: n.kalla, lank: n.lank, bild: n.bild || null, sym, agd: !!n.agd, bolag: sym ? ovName(sym) : n.bolagTxt || '', n }; };
const nwMd = (it) => ({ k: 'md', id: 'm:' + it.id, mid: it.id, tid: it.tid, rubrik: it.rubrik, kalla: 'Nasdaq Nordic', lank: it.lank, sym: it.sym || null, bolag: it.sym ? ovName(it.sym) : it.bolag, bolagNamn: it.bolag, kat: it.kategori, g: mdGroup(it.kategori) });
const nwInsyn = (a, i) => ({ k: 'insyn', id: 'i:' + i + ':' + a.person + a.datum, tid: a.datum ? a.datum + 'T12:00:00Z' : null, dagOnly: true, rubrik: `${a.person}${a.roll ? `, ${a.roll.toLowerCase()}` : ''}${a.narstaende ? (EN ? ' (related party)' : ' (närstående)') : ''}: ${a.typ === 'Köp' ? (EN ? 'buys' : 'köper') : a.typ === 'Sälj' ? (EN ? 'sells' : 'säljer') : a.typ.toLowerCase()}${a.varde != null ? ` ${EN ? 'for' : 'för'} ${mny(a.varde, a.valuta)}` : ''}`, kalla: 'Finansinspektionen', bolag: a.bolag, a });

// Liten ruta till vänster: källans bild, eller typen i färg när bild saknas
function nwThumb(it, big = false) {
  const lbl = it.k === 'md' ? (it.g[0] === 'nyhet' ? (EN ? 'Announcement' : 'Meddelande') : { rapport: EN ? 'Report' : 'Rapport', insider: 'Insider', ledning: EN ? 'Management' : 'Ledning', rutin: EN ? 'Routine' : 'Rutin' }[it.g[0]])
    : it.k === 'insyn' ? it.a.typ : it.kalla || (EN ? 'News' : 'Nyhet');
  const col = it.k === 'md' ? it.g[3] : it.k === 'insyn' ? (it.a.typ === 'Köp' ? 'var(--up)' : it.a.typ === 'Sälj' ? 'var(--down)' : 'var(--muted)') : 'var(--muted)';
  const fb = `<span class="nw-tl" style="--c:${col}" data-noi18n>${esc(lbl)}</span>`;
  const u = it.bild ? safeUrl(it.bild) : null;
  return `<span class="nw-th${big ? ' big' : ''}${u ? ' has' : ''}">${u ? `<img class="nw-img" src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}${fb}</span>`;
}
const nwWhen = (it) => (it.dagOnly ? dag(it.tid.slice(0, 10)) : mdWhen(it.tid));
const nwChip = (it) => (it.agd ? `<span class="pill outline small or-pill">${EN ? 'You own' : 'Du äger'}</span>` : it.sym && mySyms().all.includes(it.sym) ? `<span class="pill outline small">${EN ? 'Watched' : 'Bevakad'}</span>` : '');
function nwRow(it, i) {
  const ex = it.k === 'nyhet' ? it.text : it.k === 'md' ? (EN ? 'Company announcement · the full text is here' : 'Bolagsmeddelande · hela texten finns här') : (EN ? 'Insider trade reported to Finansinspektionen' : 'Insynsaffär anmäld till Finansinspektionen');
  return `<button type="button" class="nw-row" data-nw="${i}"${it.sym && it.tid && !it.dagOnly ? ` data-rsym="${esc(it.sym)}" data-rtid="${esc(it.tid)}"` : ''}>${nwThumb(it)}<span class="nw-c">
    <span class="nw-meta">${it.bolag ? `<b data-noi18n>${esc(it.bolag)}</b>` : ''}<span class="faint num">${esc(nwWhen(it))} · ${esc(it.kalla)}</span><span class="nw-re"></span>${nwChip(it)}</span>
    <span class="nw-h" data-noi18n>${esc(it.rubrik)}</span>${ex ? `<span class="nw-x"${it.k === 'nyhet' ? ' data-noi18n' : ''}>${esc(ex)}</span>` : ''}</span></button>`;
}
function nwLeadHTML(it, i) {
  return `<button type="button" class="nw-lead" data-nw="${i}"${it.sym && it.tid ? ` data-rsym="${esc(it.sym)}" data-rtid="${esc(it.tid)}"` : ''}>${nwThumb(it, true)}
    <span class="nw-meta">${it.bolag ? `<b data-noi18n>${esc(it.bolag)}</b>` : ''}<span class="faint num">${esc(nwWhen(it))} · ${esc(it.kalla)}</span><span class="nw-re"></span>${nwChip(it)}</span>
    <span class="nw-lh" data-noi18n>${esc(it.rubrik)}</span>${it.text ? `<span class="nw-lx" data-noi18n>${esc(it.text)}</span>` : ''}</button>`;
}

// Nyhetssidan N2: toppnyhet med stor bild, två nyheter vid sidan och bildkort under
const nxRe = (it) => (it.sym && it.tid && !it.dagOnly ? ` data-rsym="${esc(it.sym)}" data-rtid="${esc(it.tid)}"` : '');
const nxNy = (it) => (it.tid && Date.now() - Date.parse(it.tid) < 3600e3 ? `<span class="nx-ny">${EN ? 'NEW' : 'NY'}</span>` : '');
const nxMeta = (it) => `<span class="nw-meta">${nxNy(it)}${it.bolag ? `<b data-noi18n>${esc(it.bolag)}</b>` : ''}<span class="faint num">${esc(nwWhen(it))} · ${esc(it.kalla || '')}</span><span class="nw-re"></span>${nwChip(it)}</span>`;
function nxLead(it, i) {
  return `<button type="button" class="nx-lead b-card" data-nw="${i}"${nxRe(it)}>${nwThumb(it, true)}<span class="nx-lb">${nxMeta(it)}<span class="nx-lh" data-noi18n>${esc(it.rubrik)}</span>${it.text ? `<span class="nx-lx" data-noi18n>${esc(it.text)}</span>` : ''}</span></button>`;
}
function nxSideCard(it, i) {
  return `<button type="button" class="nx-sc b-card" data-nw="${i}"${nxRe(it)}>${nwThumb(it)}<span class="nx-cb">${nxMeta(it)}<span class="nx-ch" data-noi18n>${esc(it.rubrik)}</span></span></button>`;
}
function nxCard(it, i) {
  return `<button type="button" class="nx-card b-card" data-nw="${i}"${nxRe(it)}>${nwThumb(it)}<span class="nx-cb">${nxMeta(it)}<span class="nx-ch" data-noi18n>${esc(it.rubrik)}</span></span></button>`;
}
// Viktigt om andra aktier: rapporter, kurspåverkande meddelanden, affärer och prognoser i bolag man inte äger, viktigast först
const NX_TYP = { prognos: [EN ? 'Forecast' : 'Prognos', 'var(--down)'], rapport: [EN ? 'Report' : 'Rapport', '#60A5FA'], kurs: [EN ? 'Price-sensitive' : 'Kurspåverkande', '#FF7A33'], affar: [EN ? 'Deal' : 'Affär', '#A78BFA'], utd: [EN ? 'Dividend' : 'Utdelning', 'var(--up)'], ledning: [EN ? 'Management' : 'Ledning', '#A78BFA'] };
function nxVik(list) {
  const { port, all } = mySyms(); const own = new Set(port); const watch = new Set(all); const since = Date.now() - 48 * 3600e3; const c = [];
  list.forEach((it, i) => {
    if (!it.sym || own.has(it.sym) || !it.tid || Date.parse(it.tid) < since) return;
    // Analyser och gissningar om aktien räknas inte som händelser
    if (it.k === 'nyhet' && /estimate|riktkurs|price target|analys|analyst|should you|is it time|\?$|stock (soars|jumps|falls|drops)|shares? (rise|fall|jump|drop)/i.test(it.rubrik || '')) return;
    let typ = null; let w = it.k === 'md' ? 0.3 : 0; const txt = `${it.rubrik || ''} ${it.kat || ''}`;
    if (/vinstvarning|profit warning|sänker (sin |sina )?(prognos|utsikter)|cuts? (its )?(guidance|forecast|outlook)/i.test(txt)) { typ = 'prognos'; w = 5; }
    else if (it.k === 'md') { const g = it.g[0]; if (g === 'rapport') { typ = 'rapport'; w += 4; } else if (g === 'insider') { typ = 'kurs'; w += 3.5; } else if (g === 'ledning') { typ = 'ledning'; w += 2; } }
    else if (it.k === 'nyhet') { const a = it.n?.amne; if (a === 'Rapport') { typ = 'rapport'; w = 4; } else if (a === 'Affär') { typ = 'affar'; w = 3; } else if (a === 'Utdelning') { typ = 'utd'; w = 3; } else if (a === 'Ledning') { typ = 'ledning'; w = 2; } }
    if (typ) c.push({ it, i, typ, w: w + (watch.has(it.sym) ? 0.5 : 0) });
  });
  c.sort((a, b) => b.w - a.w || String(b.it.tid).localeCompare(String(a.it.tid)));
  const seen = new Set(); return c.filter((x) => { if (seen.has(x.it.sym)) return false; seen.add(x.it.sym); return true; }).slice(0, 5);
}
function nxVikHTML(rows) {
  const watch = new Set(mySyms().all);
  return `<div class="b-ch"><h2 class="b-lbl">${EN ? 'Important in other stocks' : 'Viktigt om andra aktier'}</h2><span class="small muted">${EN ? 'most important first, last 48 hours' : 'viktigast först, senaste 48 timmarna'}</span></div>`
    + rows.map(({ it, i, typ }) => { const [t, c] = NX_TYP[typ]; return `<button type="button" class="nx-vr" data-nw="${i}"${nxRe(it)}><span class="nx-typ" style="--c:${c}">${esc(t)}</span><span class="nx-vt"><span><b data-noi18n>${esc(ovName(it.sym) !== it.sym ? ovName(it.sym) : it.bolagNamn || it.bolag || it.sym)}</b>${watch.has(it.sym) ? `<span class="muted"> · ${EN ? 'watched' : 'bevakar'}</span>` : ''}</span><span class="small muted" data-noi18n>${esc(it.rubrik)}</span></span><span class="small faint num nx-vw">${esc(nwWhen(it))}</span></button>`; }).join('');
}
// AI-rutan: en kort sammanfattning per aktie man äger. Utan köp: dagens viktigaste på börsen.
let NX_AI = null;
async function nxAi() {
  const box = $('#nx-ai'); if (!box) return;
  await accCfg(); if (!ACC.ai || !$('#nx-ai')) { box.hidden = true; return; }
  const note = `<p class="nx-fine">${EN ? 'Summarised by AI from the news. AI can make mistakes, so read the source before drawing conclusions. This is not buy or sell advice.' : 'Sammanfattat av AI utifrån nyheterna. AI kan göra fel, så läs källan innan du drar slutsatser. Det här är inga köp- eller säljråd.'}</p>`;
  const tag = `<span class="nx-aitag">✦ ${EN ? 'AI summary' : 'AI-sammanfattning'}</span>`;
  const port = getPort();
  if (port.length) {
    const qty = {}; for (const b of port) qty[b.sym] = (qty[b.sym] || 0) + (b.antal || 0);
    const syms = Object.keys(qty); const q = await getQuotes(syms).catch(() => ({})); if (!$('#nx-ai')) return;
    const top = syms.sort((a, b) => (qty[b] * (q[b]?.kurs || 0)) - (qty[a] * (q[a]?.kurs || 0))).slice(0, 5);
    box.innerHTML = `<div class="b-ch">${tag}<h2 class="b-lbl">${EN ? 'Your stocks' : 'Dina aktier'}</h2></div>${top.map((s) => `<div class="nx-ar" data-nxai="${esc(s)}"><a href="/bolag/${encodeURIComponent(s)}" data-link class="nx-an"><b data-noi18n>${esc(ovName(s))}</b>${q[s]?.d1 != null ? `<span class="num ${tone(q[s].d1)}">${pct(q[s].d1)} ${tradedToday(q[s].tid) ? (EN ? 'today' : 'i dag') : ''}</span>` : ''}</a><div class="nx-at">${loading(EN ? 'AI is reading the news …' : 'AI läser nyheterna …')}</div></div>`).join('')}${note}`;
    box.hidden = false;
    await Promise.all(top.map(async (s) => {
      const d = await api(`/api/summary?s=${encodeURIComponent(s)}&namn=${encodeURIComponent(ovName(s))}${EN ? '&lang=en' : ''}`, 60 * 60e3).catch(() => null);
      const el = document.querySelector(`[data-nxai="${CSS.escape(s)}"] .nx-at`); if (!el) return;
      el.innerHTML = d?.punkter?.length ? `<p data-noi18n>${esc(d.punkter[0])}</p><span class="small faint">${EN ? `From ${d.antalNyheter} headlines` : `Från ${d.antalNyheter} rubriker`}</span>`
        : `<p class="muted">${d?.saknas === 'no_news' ? (EN ? 'No news in the last two weeks.' : 'Inga nyheter de senaste två veckorna.') : (EN ? 'The summary could not be made right now.' : 'Sammanfattningen kunde inte göras just nu.')}</p>`;
    }));
  } else {
    box.innerHTML = `<div class="b-ch">${tag}<h2 class="b-lbl">${EN ? 'Most important today' : 'Dagens viktigaste'}</h2></div><div class="nx-at">${loading(EN ? 'AI is reading the news …' : 'AI läser nyheterna …')}</div>${note}`; box.hidden = false;
    const d = await api(`/api/summary?dagens=1${EN ? '&lang=en' : ''}`, 30 * 60e3).catch(() => null); if (!$('#nx-ai')) return;
    if (!d?.punkter?.length) { box.hidden = true; return; }
    box.querySelector('.nx-at').outerHTML = d.punkter.map((x) => `<div class="nx-ar nx-ar1"><b data-noi18n>${esc(x.rubrik)}</b><p data-noi18n>${esc(x.varfor)}</p><span class="small faint">${x.kallor.map((k) => { const u = safeUrl(k.lank); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(k.kalla)}</a>` : esc(k.kalla); }).join(' · ')}</span></div>`).join('');
  }
  NX_AI = true;
}

// Panelen: allt om en nyhet
async function nwOpen(it, back) {
  const p = $('#nw-panel'); if (!p) return;
  const u = safeUrl(it.lank);
  const head = `<div class="nw-ph"><span class="nw-meta">${it.k === 'md' ? `<span class="nw-tl small" style="--c:${it.g[3]}" data-noi18n>${esc(it.kat && it.kat.length <= 32 ? it.kat : mdLbl(it.g))}</span>` : ''}${it.sym ? `<a href="/bolag/${encodeURIComponent(it.sym)}" data-link data-noi18n><b>${esc(it.bolag)}</b></a>` : it.bolag ? `<b data-noi18n>${esc(it.bolag)}</b>` : ''}<span class="faint num">${esc(nwWhen(it))} · ${esc(it.kalla)}</span></span><button type="button" class="btn ghost small" data-nwclose>${EN ? 'Close' : 'Stäng'} ✕</button></div>`;
  const img = it.bild && safeUrl(it.bild) ? `<img class="nw-pimg" src="${esc(safeUrl(it.bild))}" alt="" referrerpolicy="no-referrer">` : '';
  let body = '';
  if (it.k === 'nyhet') {
    body = `${it.text ? `<p class="nw-ing" data-noi18n>${esc(it.text)}</p>` : `<p class="small muted">${EN ? 'The source does not send a summary with this news item.' : 'Källan skickar ingen ingress med den här nyheten.'}</p>`}
      ${u ? `<a class="btn nw-cta" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${EN ? `Read the full article at ${esc(it.kalla)}` : `Läs hela artikeln hos ${esc(it.kalla)}`} ${svg('ext', 15)}</a>` : ''}
      <p class="small faint" style="margin:8px 0 0">${EN ? 'The newspaper’s text belongs to them, so the whole article is read at the source.' : 'Tidningens text är deras, så hela artikeln läser man hos källan.'}</p>`;
  } else if (it.k === 'md') {
    body = `<div id="nw-mdtext">${loading(EN ? 'Fetching the announcement …' : 'Hämtar meddelandet …')}</div>`;
  } else {
    const a = it.a;
    const rows = [[EN ? 'Person' : 'Person', a.person], [EN ? 'Position' : 'Befattning', a.roll], [EN ? 'Related party' : 'Närstående', a.narstaende ? (EN ? 'Yes' : 'Ja') : null], [EN ? 'Transaction' : 'Affär', a.typ], [EN ? 'Shares' : 'Antal', a.volym != null ? nf(a.volym, 0) : null], [EN ? 'Price' : 'Pris', a.pris != null ? `${nf(a.pris, 2)} ${cur(a.valuta)}` : null], [EN ? 'Value' : 'Värde', a.varde != null ? mny(a.varde, a.valuta) : null], [EN ? 'Share programme' : 'Aktieprogram', a.program ? (EN ? 'Yes' : 'Ja') : null], [EN ? 'Date' : 'Datum', a.datum]].filter((r) => r[1] != null && r[1] !== '');
    body = `<div class="nw-kv">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b data-noi18n>${esc(v)}</b></div>`).join('')}</div><p class="small faint" style="margin:10px 0 0">${EN ? 'Insider trades are not a buy or sell signal. Source: Finansinspektionen’s insider register.' : 'Insynsaffärer är ingen köp- eller säljsignal. Källa: Finansinspektionens insynsregister.'}</p>`;
  }
  p.innerHTML = `${head}${img}<h2 class="nw-pt" id="nw-ph" data-noi18n>${esc(it.rubrik)}</h2>${it.sym && it.tid && !it.dagOnly ? `<div class="nw-me" id="nw-me"></div>` : ''}${body}<div id="nw-mer"></div>`;
  p.hidden = false; $('#nw-back').hidden = false; p.scrollTop = 0;
  p.querySelector('[data-nwclose]')?.focus({ preventScroll: true });
  // Kursreaktion, ord och "Senast det hände"
  if (it.sym && it.tid && !it.dagOnly) {
    merHTML({ sym: it.sym, tid: it.tid, rubrik: it.rubrik, grupp: it.k === 'md' ? it.g[0] : '', bolag: it.bolagNamn || '', id: it.mid || '' }).then((h) => { const el = $('#nw-mer'); if (el && $('#nw-panel') === p && !p.hidden) el.innerHTML = `<div class="nw-sec">${h}</div>`; }).catch(() => null);
    if (getPort().some((b) => b.sym === it.sym)) {
      const m = mktOf(it.sym);
      if (m) Promise.all([api(`/api/chart?s=${encodeURIComponent(it.sym)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null), api(`/api/chart?s=${encodeURIComponent(m.idx)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null), fxToSek(['USD', 'EUR', 'DKK', 'NOK']).catch(() => ({ SEK: 1 }))])
        .then(([c, I, fx]) => { const el = $('#nw-me'); if (el && c?.punkter) el.innerHTML = forDigHTML(it.sym, c.punkter, I?.punkter, it.tid, fx[c.valuta || 'SEK'] ?? (c.valuta === 'SEK' ? 1 : null)); });
    }
  } else if (it.k !== 'insyn') {
    const words = newsWords(it.rubrik);
    if (words.length) $('#nw-mer').innerHTML = `<div class="nw-sec"><div class="nm-sec"><span class="label-up">${EN ? 'Words in the headline' : 'Ord i rubriken'}</span>${words.map(([n, d]) => `<p class="nm-ord"><b>${esc(n)}</b> ${esc(d)}</p>`).join('')}</div></div>`;
  }
  if (it.k === 'md') {
    const d = u ? await api('/api/meddelande?u=' + encodeURIComponent(u), 24 * 3600e3).catch(() => null) : null;
    const el = $('#nw-mdtext'); if (!el || p.hidden) return;
    el.innerHTML = d?.stycken?.length
      ? `<div class="nw-text" data-noi18n>${d.stycken.map((x) => `<p>${esc(x)}</p>`).join('')}</div>${d.helt ? '' : `<p class="small muted">${EN ? 'The announcement is long. The rest is in the original.' : 'Meddelandet är långt. Resten finns i originalet.'}</p>`}
        ${d.bilagor?.length ? `<div class="nw-att">${d.bilagor.map((b) => `<a class="pill outline small" href="${esc(safeUrl(b.lank) || '#')}" target="_blank" rel="noopener noreferrer" data-noi18n>${esc(b.namn)} ↗</a>`).join('')}</div>` : ''}
        ${u ? `<a class="btn ghost small" href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="margin-top:12px">${EN ? 'Open the original at Nasdaq' : 'Öppna originalet hos Nasdaq'} ${svg('ext', 14)}</a>` : ''}`
      : `<p class="small muted">${EN ? 'The text could not be fetched right now.' : 'Texten kunde inte hämtas just nu.'}</p>${u ? `<a class="btn ghost small" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${EN ? 'Open the original at Nasdaq' : 'Öppna originalet hos Nasdaq'} ${svg('ext', 14)}</a>` : ''}`;
  }
}
// Esc stänger panelen. Lyssnaren läggs bara till en gång.
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#nw-panel') && !$('#nw-panel').hidden) nwClose(); });
function nwClose() {
  const p = $('#nw-panel'); if (!p || p.hidden) return;
  p.hidden = true; $('#nw-back').hidden = true; p.innerHTML = '';
}

function mountNyheter() {
  const q = new URLSearchParams(location.search);
  const tabs = NW_TABS.map((t) => t[0]).filter((k) => k !== 'mina' || newsMine());
  let region = q.get('flik') === 'meddelanden' ? 'md' : tabs.includes(q.get('flik')) ? q.get('flik') : 'allt';
  NX_AI = null;
  let mk = 'se'; let mdFilt = 'viktiga'; let items = []; let shown = 30; let hamtad = null; let leadIdx = -1;
  const sel = () => document.querySelectorAll('[data-region]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.region === region)));
  sel();
  const HELP = {
    allt: EN ? 'Everything in one list: world news, news about Swedish companies and the companies’ own announcements.' : 'Allt i en lista: världsnyheter, nyheter om svenska bolag och bolagens egna meddelanden.',
    mina: EN ? 'News about the stocks you own and watch.' : 'Nyheter om aktierna du äger och bevakar.',
    se: EN ? 'News about the largest Swedish companies.' : 'Nyheter om de största svenska bolagen.',
    world: EN ? 'Market news from around the world.' : 'Börsnyheter från hela världen.',
    md: EN ? 'The companies’ own announcements via Nasdaq Nordic. The full text is shown when you open one.' : 'Bolagens egna meddelanden via Nasdaq Nordic. Hela texten visas när du öppnar ett.',
    insyn: EN ? 'Purchases and sales by people in senior positions, reported to Finansinspektionen in the last seven days.' : 'Köp och försäljningar som personer i ledande ställning har anmält till Finansinspektionen de senaste sju dagarna.'
  };
  // Kursreaktionen i listan fylls i när raden syns
  const pxC = new Map(); const ixC = new Map(); let io = null;
  const chart = (s) => { if (!pxC.has(s)) pxC.set(s, api(`/api/chart?s=${encodeURIComponent(s)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null)); return pxC.get(s); };
  const ixChart = (s) => { if (!ixC.has(s)) ixC.set(s, api(`/api/chart?s=${encodeURIComponent(s)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null)); return ixC.get(s); };
  const fill = async (row) => {
    const sym = row.dataset.rsym; const tid = row.dataset.rtid; const m = mktOf(sym); const el = row.querySelector('.nw-re'); if (!m || !el) return;
    const [c, I] = await Promise.all([chart(sym), ixChart(m.idx)]);
    const r = c?.punkter ? mdReact(c.punkter, I?.punkter, tid, m.close) : null;
    if (!r) return;
    el.innerHTML = r.pct == null ? `<span class="faint">${EN ? 'no trading since' : 'ingen handel sedan dess'}</span>` : `<b class="num ${tone(r.pct)}" title="${esc(EN ? 'From the close before the news to the close after' : 'Från stängningen före nyheten till stängningen efter')}">${esc(pct(r.pct, 1))}</b>${r.live ? `<span class="faint"> ${EN ? 'today' : 'i dag'}</span>` : ''}`;
  };
  const watch = () => {
    io?.disconnect(); const rows = [...document.querySelectorAll('.nw [data-rsym]')];
    if (!('IntersectionObserver' in window)) { rows.forEach(fill); return; }
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), { rootMargin: '200px 0px' });
    rows.forEach((x) => io.observe(x));
  };
  const subHTML = () => region === 'md' ? `<div class="chips">${[['se', EN ? 'Sweden' : 'Sverige'], ['nord', EN ? 'Copenhagen and Helsinki' : 'Köpenhamn och Helsingfors']].map(([k, t]) => `<button type="button" class="chip-btn" data-mdm="${k}" aria-pressed="${k === mk}">${esc(t)}</button>`).join('')}<span class="nw-sep"></span>${[['viktiga', EN ? 'Important' : 'Viktiga'], ['rapport', EN ? 'Reports' : 'Rapporter'], ['insider', 'Insider'], ['allt', EN ? 'All, incl. routine' : 'Alla, även rutin']].map(([k, t]) => `<button type="button" class="chip-btn" data-mdf="${k}" aria-pressed="${k === mdFilt}">${esc(t)}</button>`).join('')}</div>` : '';
  const visible = () => (region === 'md' ? items.filter((it) => (mdFilt === 'allt' ? true : mdFilt === 'viktiga' ? it.g[0] !== 'rutin' : it.g[0] === mdFilt)) : items);
  const draw = () => {
    if (!$('#newslist')) return;
    $('#nw-sub').innerHTML = subHTML();
    $('#news-help').textContent = HELP[region];
    const list = visible();
    $('#news-status').innerHTML = hamtad ? `${list.length.toLocaleString(L)} ${list.length === 1 ? (EN ? 'item' : 'nyhet') : (EN ? 'items' : 'nyheter')} · ${liveTag(hamtad)}` : '';
    // Överst: toppnyheten med bild och två nyheter vid sidan (inte för meddelanden och insyn)
    const top = region !== 'md' && region !== 'insyn';
    leadIdx = top ? list.slice(0, 10).findIndex((it) => it.bild) : -1;
    let side = [];
    if (top) { const cand = list.map((it, i) => [it, i]).filter(([, i]) => i !== leadIdx).slice(0, 12); side = [...cand.filter(([it]) => it.bild), ...cand.filter(([it]) => !it.bild)].slice(0, 2).map((x) => x[1]); }
    $('#nw-lead').innerHTML = leadIdx >= 0 ? nxLead(list[leadIdx], leadIdx) : '';
    $('#nx-side').innerHTML = side.map((i) => nxSideCard(list[i], i)).join('');
    const vik = region === 'allt' ? nxVik(list) : [];
    $('#nx-vik').hidden = !vik.length; $('#nx-vik').innerHTML = vik.length ? nxVikHTML(vik) : '';
    const aiOn = region === 'allt' || region === 'mina';
    if (aiOn && NX_AI === null) { NX_AI = false; nxAi().catch(() => { const b = $('#nx-ai'); if (b) b.hidden = true; }); }
    else if ($('#nx-ai') && NX_AI) $('#nx-ai').hidden = !aiOn;
    if (!aiOn && $('#nx-ai')) $('#nx-ai').hidden = true;
    $('#nx-top').hidden = !(leadIdx >= 0 || side.length || vik.length || aiOn);
    const used = new Set([leadIdx, ...side]);
    const rest = list.map((it, i) => [it, i]).filter(([, i]) => !used.has(i));
    $('#newslist').innerHTML = rest.length ? `${rest.slice(0, shown).map(([it, i]) => nxCard(it, i)).join('')}${rest.length > shown ? `<div class="nw-more"><button type="button" class="btn ghost" data-nwmore>${EN ? 'Show more' : 'Visa fler'} (${(rest.length - shown).toLocaleString(L)})</button></div>` : ''}` : (leadIdx >= 0 || side.length ? '' : `<div class="empty">${EN ? 'Nothing here right now.' : 'Inget här just nu.'}</div>`);
    watch();
  };
  const fail = (txt) => { $('#nw-lead').innerHTML = ''; $('#newslist').innerHTML = `<div class="empty">${esc(txt)}</div>`; $('#news-status').textContent = ''; };
  const byTime = (a, b) => String(b.tid || '').localeCompare(String(a.tid || ''));
  const mdItems = async (m) => { const [d, map] = await Promise.all([getMdd(null, m).catch(() => null), mdSymMap(m)]); if (!d || d.error) return null; return { items: (d.items || []).map((it) => nwMd({ ...it, sym: mdSymOf(map, it.bolag) })), hamtad: d.hamtad }; };
  const markOwn = (list) => { const own = new Set(mySyms().port); for (const it of list) if (it.sym && own.has(it.sym)) it.agd = true; return list; };
  const load = async () => {
    const r = region; const m = mk;
    nwClose(); shown = 30; $('#nw-lead').innerHTML = ''; $('#nx-side').innerHTML = ''; $('#nx-vik').hidden = true; $('#nw-sub').innerHTML = subHTML(); $('#newslist').innerHTML = loading(EN ? 'Fetching news …' : 'Hämtar nyheter …');
    let list = null; let t = null; let err = null;
    if (r === 'allt') {
      const [w, s, md] = await Promise.all([getNews('world').catch(() => null), getNews('se').catch(() => null), mdItems('se').catch(() => null)]);
      list = [...(w?.ok ? w.items.map(nwNews) : []), ...(s?.ok ? s.items.map(nwNews) : []), ...(md ? md.items.filter((it) => it.g[0] !== 'rutin') : [])];
      const seen = new Set(); list = list.filter((it) => { const k = it.lank || it.rubrik; if (seen.has(k)) return false; seen.add(k); return true; });
      t = [w?.hamtad, s?.hamtad, md?.hamtad].filter(Boolean).sort().pop(); if (!list.length) err = EN ? 'The news could not be fetched right now. Try again in a while.' : 'Nyheterna kunde inte hämtas just nu. Prova igen om en stund.';
    } else if (r === 'md') {
      const md = await mdItems(m); if (md) { list = md.items; t = md.hamtad; } else err = EN ? 'The announcements could not be fetched right now.' : 'Meddelandena kunde inte hämtas just nu.';
    } else if (r === 'insyn') {
      const d = await api('/api/insyn', 30 * 60e3).catch(() => null);
      if (d && !d.error) { const seen = new Set(); list = [...(d.senaste || []), ...(d.storsta || [])].filter((a) => { const k = a.person + a.datum + a.varde; if (seen.has(k)) return false; seen.add(k); return true; }).map(nwInsyn); t = d.hamtad; } else err = FI_DOWN;
    } else {
      const d = r === 'mina' ? await getMyNews() : await getNews(r);
      if (d?.ok) { list = d.items.map(nwNews); t = d.hamtad; } else err = errText(d?.error);
    }
    if (r !== region || m !== mk) return;
    if (!list) { fail(err); return; }
    // Samma bild på flera nyheter är en logga eller standardbild, inte en bild till nyheten
    const cnt = {}; for (const it of list) if (it.bild) cnt[it.bild] = (cnt[it.bild] || 0) + 1;
    for (const it of list) if (it.bild && (cnt[it.bild] >= 2 || /logo|yahoo_finance_|placeholder|default|\/rz\/stage\//i.test(it.bild))) it.bild = null;
    items = markOwn(list.sort(byTime)); hamtad = t || new Date().toISOString();
    if (!items.length && err) { fail(err); return; }
    draw();
  };
  const tabsEl = $('.nw-tabs');
  tabsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-region]'); if (!b || b.dataset.region === region) return; region = b.dataset.region; sel(); history.replaceState(null, '', '/nyheter' + (region === 'allt' ? '' : '?flik=' + region)); load(); });
  $('#nw-sub').addEventListener('click', (e) => { const mm = e.target.closest('[data-mdm]'); if (mm && mm.dataset.mdm !== mk) { mk = mm.dataset.mdm; load(); return; } const f = e.target.closest('[data-mdf]'); if (f) { mdFilt = f.dataset.mdf; shown = 30; draw(); } });
  const openFrom = (e) => { const b = e.target.closest('[data-nw]'); if (!b) return false; const it = visible()[Number(b.dataset.nw)]; if (it) { nwOpen(it); } return true; };
  $('#nw-lead').addEventListener('click', openFrom);
  $('#nx-side').addEventListener('click', openFrom); $('#nx-vik').addEventListener('click', openFrom);
  $('#newslist').addEventListener('click', (e) => { if (e.target.closest('[data-nwmore]')) { shown += 40; draw(); return; } openFrom(e); });
  $('#nw-back').addEventListener('click', nwClose);
  $('#nw-panel').addEventListener('click', (e) => { if (e.target.closest('[data-nwclose]')) nwClose(); else if (e.target.closest('a[data-link]')) nwClose(); });
  // Bilder som inte går att ladda ersätts av typrutan
  $('.nw').addEventListener('error', (e) => { if (e.target.classList?.contains('nw-img')) e.target.closest('.nw-th')?.classList.remove('has'), e.target.remove(); }, true);
  load();
}

/* ================= Bevakning ================= */
function viewBevakning() {
  return `
  ${topbar([['Översikt', '/oversikt'], ['Bevakning', '/bevakning']])}
  <div class="stack" style="gap:6px">
    <span class="eyebrow">${ACC.user ? `Sparas på ditt konto (${esc(ACC.user.email)}) och följer med till alla dina enheter` : 'Sparas i den här webbläsaren. <a href="/konto" data-link>Logga in</a> för att få listan på alla enheter.'}</span>
    <h1 class="title">Mina aktier</h1>
  </div>
  <div id="alarms"></div>
  <section class="card" style="padding:10px" aria-labelledby="lista-h">
    <h2 id="lista-h" class="sr-only">Bevakade värdepapper</h2>
    <div id="watchtable">${loading('Hämtar kurser …')}</div>
  </section>
  ${footer()}`;
}

async function mountBevakning() {
  const draw = async () => {
    const watch = getWatch();
    if (!watch.length) {
      $('#alarms').innerHTML = '';
      $('#watchtable').innerHTML = '<div class="empty" style="margin:12px">Du bevakar inga aktier. Gå till <a href="/sok" data-link>Bolag</a> och tryck på Bevaka.</div>';
      return;
    }
    const quotes = await getQuotes(watch);
    if (!$('#watchtable')) return;
    const rows = watch.map((s) => ({ sym: s, namn: nameOf(s), q: quotes[s] || {} }));
    const larm = getLarm();
    const alarms = rows.filter((r) => larm[r.sym] && r.q.d1 != null && r.q.idag && Math.abs(r.q.d1) >= larm[r.sym]);
    $('#alarms').innerHTML = alarms.length ? `<div class="grid g3">${alarms.map((a, i) => `
      <div class="card ${i === 0 ? 'dark rings' : ''} stack" style="gap:8px">
        <span class="pill ${i === 0 ? 'inv' : tone(a.q.d1)}" style="align-self:flex-start">Larm · rörelse över ${larm[a.sym]} %</span>
        <span style="font-size:17px;font-weight:500">${esc(a.namn)} är ${a.q.d1 < 0 ? 'ner' : 'upp'} ${pct(Math.abs(a.q.d1), 1).replace('+', '')} i dag</span>
        <a class="small" href="/bolag/${encodeURIComponent(a.sym)}" data-link>Se riskkollen →</a>
      </div>`).join('')}</div>` : '';
    $('#watchtable').innerHTML = `${notifyBar()}<div class="table-wrap"><table>
      <thead><tr><th scope="col">Värdepapper</th><th scope="col" class="r">Kurs</th><th scope="col" class="r">I dag</th><th scope="col">Prislarm${tip('Prislarm')}</th><th scope="col">Riskkoll</th><th scope="col"><span class="sr-only">Ta bort</span></th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr>
          <td><a class="co" href="/bolag/${encodeURIComponent(r.sym)}" data-link>${av(r.sym, null, r.namn)}<span><span style="display:block;font-weight:500">${esc(r.namn)}</span><span class="small muted">${esc(r.sym)}</span></span></a></td>
          <td class="r num">${r.q.kurs != null ? kr(r.q.kurs) : '<span class="faint">saknas</span>'}</td>
          <td class="r"><span class="pill ${tone(r.q.d1)}">${r.q.d1 != null ? pct(r.q.d1, 1) : '–'}</span></td>
          <td><label class="sr-only" for="larm-${esc(r.sym)}">Prislarm för ${esc(r.namn)}</label><select class="select" id="larm-${esc(r.sym)}" data-larm="${esc(r.sym)}">${[0, 2, 3, 5, 10].map((v) => `<option value="${v}" ${(larm[r.sym] || 0) === v ? 'selected' : ''}>${v ? `± ${v} %` : 'Av'}</option>`).join('')}</select></td>
          <td><a href="/bolag/${encodeURIComponent(r.sym)}" data-link class="small">Visa →</a></td>
          <td class="r"><button class="btn ghost small" type="button" data-unwatch="${esc(r.sym)}" aria-label="Sluta bevaka ${esc(r.namn)}">Ta bort</button></td>
        </tr>`).join('')}</tbody>
    </table></div>
    <p class="small faint" style="margin:6px 14px 10px">${quotes.__hamtad ? `Kurser hämtade kl ${esc(clock(quotes.__hamtad))}. "Saknas" betyder att ingen datakälla har kursen just nu.` : esc(errText(quotes.__error))}</p>`;
  };
  $('.main').addEventListener('click', async (e) => {
    if (e.target.closest('[data-notify]')) { await askNotify(); draw(); return; }
    const b = e.target.closest('[data-unwatch]'); if (!b) return;
    const l = getLarm(); delete l[b.dataset.unwatch]; writeLS(LKEY, l);
    toggleWatch(b.dataset.unwatch); refreshNav('bevakning'); draw();
  });
  $('.main').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-larm]'); if (!sel) return;
    const l = getLarm(); const v = Number(sel.value);
    if (v) l[sel.dataset.larm] = v; else delete l[sel.dataset.larm];
    writeLS(LKEY, l);
    if (v && 'Notification' in window && Notification.permission === 'default') askNotify().then(draw); else draw();
  });
  draw();
}

/* ================= Bolagssida med riskkoll ================= */
function priceBlock(s, big = 40) {
  if (s.saknarKurs) return `<div class="stack" style="gap:4px;align-items:flex-end;text-align:right"><span class="muted" style="font-size:20px">Kurs saknas</span><span class="small faint" style="max-width:300px">Ingen datakälla har en kurs för ${esc(s.sym)} just nu.</span></div>`;
  return `<div class="stack" style="gap:8px;align-items:flex-end">
    <span class="num price-big" style="font-size:${big}px;letter-spacing:-0.02em;line-height:1">${kr(s.kurs)} <span class="muted" style="font-size:16px">${esc(cur(s.valuta))}</span></span>
    <span style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">${s.d1 != null ? `<span class="pill ${tone(s.d1)}">${esc(d1Label(s.d1, s.kursTid))}</span>` : ''}<span class="pill outline" title="Tid för senaste affären enligt ${esc(s.kalla || 'datakällan')}">Senaste kurs ${esc(when(s.kursTid || s.hamtad))}</span></span>
  </div>`;
}

const yahooDesc = (s) => `<div class="stack" style="gap:12px"><p class="lead co-desc">${esc(clipText(s.beskrivning, 700))}</p><p class="small faint" style="margin:0">Texten finns bara på engelska. Källa: ${esc(s.kalla || 'Yahoo Finance')}.</p></div>`;
const clipText = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' …' : t);

function aboutHTML(a, s) {
  if (!a || a.error || a.saknas) {
    if (s?.beskrivning) return yahooDesc(s);
    return `<p class="muted" style="margin:0">${a?.error ? esc(errText(a)) : 'Vi hittade ingen beskrivning av det här värdepappret. För fonder och mindre bolag saknas den ofta.'}</p>`;
  }
  const facts = a.fakta || [];
  if (!a.affarside && !a.historia?.length && s?.beskrivning) return yahooDesc(s) + (facts.length ? `<dl class="facts" style="margin-top:20px">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '');
  return `<div class="stack" style="gap:20px">
    ${a.affarside ? `<p class="lead co-desc">${esc(a.affarside)}</p>` : s?.beskrivning ? `<p class="lead">${esc(clipText(s.beskrivning, 520))}</p>` : ''}
    ${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${a.historia?.length ? `<div class="stack" style="gap:10px"><h3 class="sub">Historia</h3><div class="prose co-desc">${a.historia.map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>` : ''}
    <p class="small faint" style="margin:0">${a.sprak === 'en' ? 'Texten finns bara på engelska än. ' : ''}Källa: ${safeUrl(a.url) ? `<a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">Wikipedia</a> (CC BY-SA 4.0)` : 'Wikipedia'}${safeUrl(a.wikidata) ? ` och <a href="${esc(safeUrl(a.wikidata))}" target="_blank" rel="noopener noreferrer">Wikidata</a>` : ''}.</p></div>`;
}

/* ================= Bolagssidan =================
   En sida per bolag med egen flikmeny högst upp. All data är riktig och hämtas live:
   kurser och rapportsiffror från Yahoo Finance, insyn och blankning från Finansinspektionen.
   Det vi räknar fram själva (riskmått, medelvärden, marginaler) räknas från de siffrorna i webbläsaren.
   Saknas något skriver sidan det, inget fylls i. */
const B_TABS = [['oversikt', 'Översikt'], ['kurs', 'Kurs och diagram'], ['dagen', 'Dagen'], ['risk', 'Riskkoll'], ['rapporter', 'Rapporter och nyckeltal'], ['insyn', 'Insyn och blankning'], ['kalender', 'Kalender'], ['nyheter', 'Nyheter'], ['om', 'Om bolaget']];
const B_MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const B_MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const bMon = (i) => (EN ? B_MON_EN : B_MON)[i];
const bKey = (t) => dayKey(new Date(t * 1000));
const bDate = (iso, year = true) => { const d = new Date(String(iso).length === 10 ? iso + 'T12:00:00' : iso); return isNaN(d) ? '' : d.toLocaleDateString(L, { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'Europe/Stockholm' }).replace('.', ''); };
const bn = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : nfmt(d).format(Number(v)));
const bPct = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : bn(v, d) + ' %');
const bSign = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : (v > 0 ? '+' : v < 0 ? '−' : '') + bn(Math.abs(v), d) + ' %');
const bBig = (v, c) => { if (v == null || !Number.isFinite(v)) return null; const a = Math.abs(v); const s = v < 0 ? '−' : ''; const u = cur(c); return a >= 1e9 ? `${s}${bn(a / 1e9, 1)} ${EN ? 'bn' : 'mdr'} ${u}` : a >= 1e6 ? `${s}${bn(a / 1e6, 1)} ${EN ? 'm' : 'mn'} ${u}` : `${s}${bn(a, 0)} ${u}`; };
const bMiss = (v, txt) => (v == null ? `<span class="faint">${esc(txt || 'Saknas')}</span>` : esc(v));
const bTone = (v) => (v == null ? '' : v >= 0 ? 'up' : 'down');
const bH = (n, title, sub, id) => `<div class="b-sec" ${id ? `id="${id}"` : ''}><span class="b-sec-n">${n}</span><h2>${esc(title)}</h2>${sub ? `<span class="b-sec-sub">${sub}</span>` : ''}</div>`;
const bCard = (cls, inner, attrs = '') => `<section class="b-card ${cls}" ${attrs}>${inner}</section>`;
const bLabel = (t, k) => `<h3 class="b-lbl">${esc(t)}${k ? tip(k) : ''}</h3>`;
const bErr = (d, fallback) => `<p class="b-note">${esc(d?.error ? errText(d) : fallback)}</p>`;

/* ---------- Beräkningar från stängningskurser ---------- */
function bStats(pts, idx) {
  // pts: [[t, kurs]] dagliga. Returnerar riskmått för senaste året och fem år.
  const out = {};
  if (!pts || pts.length < 30) return out;
  const now = pts[pts.length - 1][0];
  const y1 = pts.filter((p) => p[0] >= now - 365 * 86400);
  const rets = (arr) => arr.slice(1).map((p, i) => ({ t: p[0], r: p[1] / arr[i][1] - 1 }));
  const r1 = rets(y1);
  const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
  const logs = (a) => a.map((x) => Math.log(1 + x.r));
  if (r1.length >= 60) {
    out.vol1 = sd(logs(r1)) * Math.sqrt(252) * 100;
    const sorted = [...r1].sort((a, b) => a.r - b.r);
    out.var95 = sorted[Math.floor(sorted.length * 0.05)].r * 100;
    out.worst = { v: sorted[0].r * 100, t: sorted[0].t };
    out.best = { v: sorted[sorted.length - 1].r * 100, t: sorted[sorted.length - 1].t };
    out.days = r1.length;
    out.hist = r1.map((x) => x.r * 100);
  }
  const r30 = rets(pts.slice(-22));
  if (r30.length >= 15) out.vol30 = sd(logs(r30)) * Math.sqrt(252) * 100;
  const y3 = pts.filter((p) => p[0] >= now - 3 * 365 * 86400);
  if (y3.length > 500) out.vol3 = sd(logs(rets(y3))) * Math.sqrt(252) * 100;
  // Fall från toppen: hur långt under den högsta kursen hittills
  let peak = pts[0][1]; let peakT = pts[0][0]; let maxDd = 0; let maxDdT = null; let maxDdPeakT = null;
  let runStart = null; let longest = 0; let longestFrom = null; let longestTo = null;
  out.dd = pts.map(([t, c]) => {
    if (c >= peak) {
      if (runStart != null && t - runStart > longest) { longest = t - runStart; longestFrom = runStart; longestTo = t; }
      peak = c; peakT = t; runStart = null;
    } else if (runStart == null) runStart = peakT;
    const d = (c / peak - 1) * 100;
    if (d < maxDd) { maxDd = d; maxDdT = t; maxDdPeakT = peakT; }
    return [t, d];
  });
  const ongoing = runStart != null ? now - runStart : 0;
  out.maxDd = { v: maxDd, t: maxDdT, from: maxDdPeakT };
  out.nowDd = out.dd[out.dd.length - 1][1];
  out.recovery = ongoing > longest ? { days: ongoing / 86400, from: runStart, to: null } : longest ? { days: longest / 86400, from: longestFrom, to: longestTo } : null;
  out.years = (now - pts[0][0]) / (365 * 86400);
  // Sämsta kalendermånaden
  const lastOf = {}; for (const [t, c] of pts) lastOf[bKey(t).slice(0, 7)] = c;
  const ms = Object.keys(lastOf).sort(); let wm = null;
  for (let i = 1; i < ms.length; i++) { const r = (lastOf[ms[i]] / lastOf[ms[i - 1]] - 1) * 100; if (!wm || r < wm.v) wm = { v: r, m: ms[i] }; }
  out.worstMonth = wm;
  // Fler mått för riskanalysen
  if (r1.length >= 60) { out.upDays = (r1.filter((x) => x.r > 0).length / r1.length) * 100; out.big2 = r1.filter((x) => Math.abs(x.r) >= 0.02).length; }
  // Rullande volatilitet över 21 börsdagar, senaste året
  const roll = (arr) => { const R = rets(arr.filter((p) => p[0] >= now - 400 * 86400)); const lg = logs(R); const o = []; for (let i = 21; i <= lg.length; i++) o.push([R[i - 1].t, sd(lg.slice(i - 21, i)) * Math.sqrt(252) * 100]); return o.filter((p) => p[0] >= now - 365 * 86400); };
  out.roll = roll(pts);
  // Varje fall från en topp tills kursen är tillbaka: hur många var större än 10 % och hur lång tid tog de
  { let ep = null; const eps = []; let pk = pts[0][1]; let pkT = pts[0][0];
    for (const [t, c] of pts) { if (c >= pk) { if (ep) { eps.push({ ...ep, end: t }); ep = null; } pk = c; pkT = t; } else { const d = (c / pk - 1) * 100; if (!ep) ep = { from: pkT, depth: d }; else if (d < ep.depth) ep.depth = d; } }
    if (ep) eps.push({ ...ep, end: null });
    const big = eps.filter((e) => e.depth <= -10); out.falls10 = big.length; const done = big.filter((e) => e.end);
    out.recAvg = done.length ? done.reduce((x, e) => x + (e.end - e.from), 0) / done.length / 86400 : null; out.recN = done.length; }
  out.months = ms.slice(1).map((m, i) => [m, (lastOf[m] / lastOf[ms[i]] - 1) * 100]);
  // Mot index: korrelation senaste året och de största börsfallen på fem år
  if (idx && idx.length > 60) {
    const map = new Map(pts.map(([t, c]) => [bKey(t), c]));
    const both = idx.map(([t, c]) => [bKey(t), c, map.get(bKey(t))]).filter((x) => x[2] != null);
    const b1 = both.filter((x) => x[0] >= bKey(now - 365 * 86400));
    const ra = []; const rb = [];
    for (let i = 1; i < b1.length; i++) { ra.push(b1[i][2] / b1[i - 1][2] - 1); rb.push(b1[i][1] / b1[i - 1][1] - 1); }
    if (ra.length >= 60) {
      const ma = ra.reduce((x, y) => x + y, 0) / ra.length; const mb = rb.reduce((x, y) => x + y, 0) / rb.length;
      let cov = 0; let va = 0; let vb = 0; for (let i = 0; i < ra.length; i++) { cov += (ra[i] - ma) * (rb[i] - mb); va += (ra[i] - ma) ** 2; vb += (rb[i] - mb) ** 2; }
      out.corr = cov / Math.sqrt(va * vb);
      out.betaOwn = cov / vb;
      out.idxVol1 = sd(rb.map((x) => Math.log(1 + x))) * Math.sqrt(252) * 100;
      // Hur mycket av börsens upp- och nedgångar aktien följer med i: snittrörelsen de dagar index steg respektive föll
      const upI = []; const dnI = []; rb.forEach((x, i) => { if (x > 0) upI.push(i); else if (x < 0) dnI.push(i); });
      const mean = (arr, ix) => ix.reduce((q, i) => q + arr[i], 0) / ix.length;
      if (upI.length >= 20) out.capUp = (mean(ra, upI) / mean(rb, upI)) * 100;
      if (dnI.length >= 20) out.capDn = (mean(ra, dnI) / mean(rb, dnI)) * 100;
      out.rollIdx = roll(idx);
    }
    // Största fallen för index under 20 börsdagar, som inte överlappar varandra
    const W = 20; const wins = [];
    for (let i = W; i < both.length; i++) wins.push({ i, r: both[i][1] / both[i - W][1] - 1 });
    wins.sort((a, b) => a.r - b.r);
    const picked = [];
    for (const w of wins) { if (w.r > -0.05) break; if (picked.every((p) => Math.abs(p.i - w.i) >= W)) picked.push(w); if (picked.length === 4) break; }
    out.falls = picked.sort((a, b) => b.i - a.i).map((w) => ({ from: both[w.i - W][0], to: both[w.i][0], idx: w.r * 100, own: (both[w.i][2] / both[w.i - W][2] - 1) * 100 }));
  }
  return out;
}
// En kurs per dag. Dagens senaste kurs kan komma som en extra punkt, då gäller den senaste.
const bOnePerDay = (d) => { if (!d?.punkter?.length) return d; const m = new Map(); for (const p of d.punkter) m.set(bKey(p[0]), p); return { ...d, punkter: [...m.values()] }; };
const bMA = (pts, k) => { const o = []; let s = 0; for (let i = 0; i < pts.length; i++) { s += pts[i][1]; if (i >= k) s -= pts[i - k][1]; o.push(i >= k - 1 ? s / k : null); } return o; };

/* ---------- Kursdiagram med glidande medelvärden ---------- */
const B_PER = [['1m', '1M', 31], ['3m', '3M', 91], ['6m', '6M', 182], ['1y', '1Å', 365], ['3y', '3Å', 1096], ['5y', '5Å', 1826]];
// Ett hopp till minst tre gånger eller en tredjedel på en dag är nästan alltid en split som datakällan inte räknat om
const bJump = (pts, from, to) => { for (let i = 1; i < (pts?.length || 0); i++) { const t = pts[i][0]; if (t <= from || t > to) continue; const q = pts[i][1] / pts[i - 1][1]; if (q >= 3 || q <= 1 / 3) return true; } return false; };
const bJumpTxt = () => (EN ? 'Change missing: the price jumps in a way that is probably a split the data source has not adjusted for' : 'Förändring saknas: kursen hoppar på ett sätt som troligen är en split som datakällan inte har räknat om');
function bPriceChart(box, pts, { per = '1y', ma50 = true, ma200 = true, from = null, to = null, valuta = '', h = 300 } = {}) {
  if (!pts?.length) { box.innerHTML = '<p class="b-note">Det finns inga kurser för det här värdepappret.</p>'; return null; }
  const A = bMA(pts, 50); const Bm = bMA(pts, 200);
  const last = pts[pts.length - 1][0];
  let i0 = 0; let i1 = pts.length - 1;
  if (from || to) {
    if (from) { const k = pts.findIndex((p) => bKey(p[0]) >= from); i0 = k < 0 ? pts.length - 1 : k; }
    if (to) { let k = -1; for (let i = pts.length - 1; i >= 0; i--) if (bKey(pts[i][0]) <= to) { k = i; break; } i1 = k < 0 ? 0 : k; }
  } else {
    const days = (B_PER.find((x) => x[0] === per) || B_PER[3])[2];
    // Perioden börjar på sista stängningen före gränsen, samma regel som "1 år" i listor och på sidan
    let k = -1; for (let i = 0; i < pts.length && pts[i][0] <= last - days * 86400; i++) k = i; i0 = k < 0 ? 0 : k;
  }
  if (i1 - i0 < 1) { box.innerHTML = '<p class="b-note">Det finns för få kurser mellan de datumen. Välj en längre period.</p>'; return null; }
  const P = pts.slice(i0, i1 + 1); const a = A.slice(i0, i1 + 1); const b = Bm.slice(i0, i1 + 1);
  const vals = [...P.map((p) => p[1]), ...(ma50 ? a.filter((v) => v != null) : []), ...(ma200 ? b.filter((v) => v != null) : [])];
  let lo = Math.min(...vals); let hi = Math.max(...vals); const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
  const W = 1000; const H = h; const t0 = P[0][0]; const t1 = P[P.length - 1][0];
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W; const Y = (v) => (1 - (v - lo) / (hi - lo)) * H;
  const line = (arr) => { let d = ''; let on = false; arr.forEach((v, i) => { if (v == null) { on = false; return; } d += `${on ? 'L' : 'M'}${X(P[i][0]).toFixed(1)},${Y(v).toFixed(1)}`; on = true; }); return d; };
  const main = line(P.map((p) => p[1]));
  const chg = (P[P.length - 1][1] / P[0][1] - 1) * 100;
  const col = chg >= 0 ? 'var(--up)' : 'var(--down)';
  const grid = [0.25, 0.5, 0.75].map((f) => `<line x1="0" x2="${W}" y1="${(f * H).toFixed(1)}" y2="${(f * H).toFixed(1)}" stroke="var(--line-soft)" vector-effect="non-scaling-stroke"/>`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => { const t = t0 + f * (t1 - t0); const d = new Date(t * 1000); const span = t1 - t0; return { f, l: span < 100 * 86400 ? `${d.getDate()} ${bMon(d.getMonth())}` : `${bMon(d.getMonth())} ${String(d.getFullYear()).slice(2)}` }; });
  const hiP = Math.max(...P.map((p) => p[1])); const loP = Math.min(...P.map((p) => p[1]));
  box.innerHTML = `
    <div class="b-chart" style="--h:${h}px">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Kursdiagram">
        <defs><linearGradient id="bpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.2"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
        ${grid}
        <path d="${main}L${W},${H}L0,${H}Z" fill="url(#bpg)"/>
        ${ma200 ? `<path d="${line(b)}" fill="none" stroke="var(--b-ma200)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}
        ${ma50 ? `<path d="${line(a)}" fill="none" stroke="var(--b-ma50)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}
        <path d="${main}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      </svg>
      <span class="b-yl top num">${esc(EN ? 'High' : 'Högst')} ${kr(hiP)}</span><span class="b-yl bot num">${esc(EN ? 'Low' : 'Lägst')} ${kr(loP)}</span>
      <span class="chart-cross" hidden></span><span class="chart-dot" hidden style="background:${col}"></span>
      <div class="chart-tip" hidden></div>
    </div>
    <div class="b-xt num">${ticks.map((x) => `<span>${esc(x.l)}</span>`).join('')}</div>`;
  const plot = box.querySelector('.b-chart'); const tipEl = plot.querySelector('.chart-tip'); const cross = plot.querySelector('.chart-cross'); const dot = plot.querySelector('.chart-dot');
  let fr = 0; let lx = 0;
  const move = () => {
    fr = 0; const r = plot.getBoundingClientRect(); const fx = Math.min(1, Math.max(0, (lx - r.left) / r.width)); const t = t0 + fx * (t1 - t0);
    let k = 0; for (let i = 0; i < P.length; i++) if (Math.abs(P[i][0] - t) < Math.abs(P[k][0] - t)) k = i;
    const px = (X(P[k][0]) / W) * r.width; const py = (Y(P[k][1]) / H) * r.height;
    cross.hidden = false; cross.style.transform = `translateX(${px}px)`; dot.hidden = false; dot.style.transform = `translate(${px}px, ${py}px)`;
    tipEl.hidden = false;
    tipEl.innerHTML = `<span class="small muted">${esc(bDate(bKey(P[k][0])))}</span><b class="num">${kr(P[k][1])} ${esc(cur(valuta))}</b>${ma50 && a[k] != null ? `<span class="small num" style="color:var(--b-ma50)">MA50 ${kr(a[k])}</span>` : ''}${ma200 && b[k] != null ? `<span class="small num" style="color:var(--b-ma200)">MA200 ${kr(b[k])}</span>` : ''}`;
    const tw = tipEl.offsetWidth; tipEl.style.transform = `translateX(${Math.min(r.width - tw, Math.max(0, px - tw / 2))}px)`;
  };
  plot.addEventListener('pointermove', (e) => { lx = e.clientX; if (!fr) fr = requestAnimationFrame(move); });
  plot.addEventListener('pointerleave', () => { tipEl.hidden = true; cross.hidden = true; dot.hidden = true; });
  return { chg, from: P[0][0], to: P[P.length - 1][0], ma50: A[A.length - 1], ma200: Bm[Bm.length - 1], t0, t1, lo, hi, W, H };
}

/* ---------- Små diagram ---------- */
const bGauge = (p) => {
  const arc = (a0, a1, r) => { const pt = (a) => `${(80 + r * Math.cos(a)).toFixed(2)} ${(80 + r * Math.sin(a)).toFixed(2)}`; return `M${pt(a0)} A${r} ${r} 0 0 1 ${pt(a1)}`; };
  return `<svg viewBox="0 0 160 92" class="b-gauge" role="img" aria-label="${p != null ? (EN ? `Risk check ${p} of 10` : `Riskkoll ${p} av 10`) : (EN ? 'Risk check missing' : 'Riskkoll saknas')}">${Array.from({ length: 10 }, (_, i) => { const a0 = Math.PI + i * Math.PI / 10 + 0.025; const a1 = Math.PI + (i + 1) * Math.PI / 10 - 0.025; const c = i < 3 ? 'var(--up)' : i < 6 ? 'var(--warn)' : 'var(--down)'; return `<path d="${arc(a0, a1, 62)}" stroke="${p != null && i < p ? c : 'var(--line)'}" stroke-width="12" fill="none"/>`; }).join('')}<text x="80" y="78" text-anchor="middle" font-size="32" font-weight="500" fill="var(--ink)">${p ?? '–'}</text><text x="80" y="91" text-anchor="middle" font-size="9.5" fill="var(--muted)">${EN ? 'of 10' : 'av 10'}</text></svg>`;
};
const bSeg = (l) => `<span class="b-seg" aria-hidden="true">${[1, 2, 3].map((i) => `<i style="background:${i <= l ? `var(--${LV[l].c})` : 'var(--line)'}"></i>`).join('')}</span>`;
const bLevel = (l) => `<span class="pill ${LV[l].c}">${LV[l].t}</span>`;
// Staplar per period. vals: [{l, v, txt}] där v kan vara null (visas som saknat)
function bBars(vals, { hl = vals.length - 1, h = 120 } = {}) {
  const ok = vals.filter((x) => x.v != null);
  if (!ok.length) return '<p class="b-note">Saknas i datakällan.</p>';
  const mx = Math.max(0, ...ok.map((x) => x.v)); const mn = Math.min(0, ...ok.map((x) => x.v)); const span = mx - mn || 1;
  return `<div class="b-bars" style="--bh:${h}px">${vals.map((x, i) => {
    if (x.v == null) return `<div class="b-bar"><span class="b-bar-v faint">–</span><span class="b-bar-area"></span><span class="b-bar-l">${esc(x.l)}</span></div>`;
    const top = ((mx - Math.max(x.v, 0)) / span) * 100; const hh = (Math.abs(x.v) / span) * 100;
    return `<div class="b-bar ${i === hl ? 'hl' : ''} ${x.v < 0 ? 'neg' : ''}" title="${esc(x.l + ': ' + x.txt)}"><span class="b-bar-v num">${esc(x.s ?? x.txt)}</span><span class="b-bar-area"><i style="top:${top.toFixed(1)}%;height:${Math.max(1.5, hh).toFixed(1)}%"></i>${mn < 0 ? `<b style="top:${((mx / span) * 100).toFixed(1)}%"></b>` : ''}</span><span class="b-bar-l">${esc(x.l)}</span></div>`;
  }).join('')}</div>`;
}
const bSpark = (pts, base, col) => {
  if (!pts?.length) return '';
  const vs = pts.map((p) => p[1]).concat(base != null ? [base] : []); const lo = Math.min(...vs); const hi = Math.max(...vs); const t0 = pts[0][0]; const t1 = pts[pts.length - 1][0];
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * 100; const Y = (v) => 2 + (1 - (v - lo) / (hi - lo || 1)) * 26;
  return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" class="b-spark" aria-hidden="true">${base != null ? `<line x1="0" x2="100" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="var(--line)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : ''}<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
};

/* ---------- Rapportsiffror ---------- */
const bYear = (r) => r.datum.slice(0, 4);
const bQ = (r) => { const d = new Date(r.datum + 'T12:00:00'); return `${bMon(d.getMonth())} ${String(d.getFullYear()).slice(2)}`; };
const bRatio = (a, b) => (a == null || b == null || b === 0 ? null : a / b);
const bYoY = (rows, r, f) => { const d = new Date(r.datum + 'T12:00:00'); const k = `${d.getFullYear() - 1}-${String(d.getMonth() + 1).padStart(2, '0')}`; const p = rows.find((x) => x.datum.slice(0, 7) === k); const a = f(r); const b = p ? f(p) : null; return { prev: p, a, b }; };
const B_MET = {
  oms: { n: 'Försäljning', k: 'Försäljning', f: (r) => r.oms, fmt: (v, c) => bBig(v, c) },
  rorelse: { n: 'Rörelseresultat', k: 'Rörelseresultat', f: (r) => r.rorelse, fmt: (v, c) => bBig(v, c) },
  marg: { n: 'Rörelsemarginal', k: 'Rörelsemarginal', f: (r) => (bRatio(r.rorelse, r.oms) == null ? null : bRatio(r.rorelse, r.oms) * 100), fmt: (v) => bPct(v), pp: true },
  netmarg: { n: 'Vinstmarginal', k: 'Vinstmarginal', f: (r) => (bRatio(r.netto, r.oms) == null ? null : bRatio(r.netto, r.oms) * 100), fmt: (v) => bPct(v), pp: true },
  eps: { n: 'Vinst per aktie', k: 'Vinst per aktie', f: (r) => r.eps, fmt: (v, c) => (v == null ? null : `${bn(v, 2)} ${cur(c)}`) },
  fcf: { n: 'Fritt kassaflöde', k: 'Fritt kassaflöde', f: (r) => r.fcf, fmt: (v, c) => bBig(v, c) },
  utd: { n: 'Utbetald utdelning', k: 'Utbetald utdelning', f: (r) => (r.utd == null ? null : Math.abs(r.utd)), fmt: (v, c) => bBig(v, c) },
  sol: { n: 'Soliditet', k: 'Soliditet', f: (r) => (bRatio(r.ek, r.tillg) == null ? null : bRatio(r.ek, r.tillg) * 100), fmt: (v) => bPct(v) },
  de: { n: 'Skuld / eget kapital', k: 'Skuld / eget kapital', f: (r) => bRatio(r.skuld, r.ek), fmt: (v) => bn(v, 2) }
};
// Ändring mot förra perioden. Marginaler i procentenheter, belopp i procent. Negativ bas ger ingen procent.
// Rapportkort: en mening om senaste kvartalet mot samma kvartal året innan. Bara siffror, inga omdömen.
const repSay = (rows, q) => {
  if (!rows?.length || !q) return '';
  const o = bYoY(rows, q, B_MET.oms.f), mg = bYoY(rows, q, B_MET.marg.f), e = bYoY(rows, q, B_MET.eps.f); const parts = [];
  if (o.a != null && o.b > 0) { const d = (o.a / o.b - 1) * 100; parts.push(Math.abs(d) < 0.5 ? (EN ? 'sales were about unchanged' : 'försäljningen var ungefär oförändrad') : EN ? `sales ${d > 0 ? 'rose' : 'fell'} ${bn(Math.abs(d), 1)} %` : `försäljningen ${d > 0 ? 'ökade' : 'minskade'} ${bn(Math.abs(d), 1)} %`); }
  if (mg.a != null && mg.b != null) { const d = mg.a - mg.b; parts.push(Math.abs(d) < 0.2 ? (EN ? 'the operating margin was about the same' : 'rörelsemarginalen var ungefär densamma') : EN ? `the operating margin ${d > 0 ? 'rose' : 'fell'} ${bn(Math.abs(d), 1)} percentage points` : `rörelsemarginalen ${d > 0 ? 'steg' : 'sjönk'} ${bn(Math.abs(d), 1)} procentenheter`); }
  if (e.a != null && e.b > 0 && e.a > 0) { const d = (e.a / e.b - 1) * 100; parts.push(Math.abs(d) < 0.5 ? (EN ? 'earnings per share were about unchanged' : 'vinsten per aktie var ungefär oförändrad') : EN ? `earnings per share ${d > 0 ? 'rose' : 'fell'} ${bn(Math.abs(d), 1)} %` : `vinsten per aktie ${d > 0 ? 'ökade' : 'minskade'} ${bn(Math.abs(d), 1)} %`); }
  else if (e.a != null && e.b != null && (e.a <= 0) !== (e.b <= 0)) parts.push(e.a > 0 ? (EN ? 'the company went from a loss to a profit per share' : 'bolaget gick från förlust till vinst per aktie') : (EN ? 'the company went from a profit to a loss per share' : 'bolaget gick från vinst till förlust per aktie'));
  if (!parts.length) return '';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${EN ? 'and' : 'och'} ${parts.at(-1)}` : parts[0];
  return (EN ? 'In short: ' : 'Kort sagt: ') + list + (EN ? ' compared with the same quarter a year earlier.' : ' jämfört med samma kvartal året innan.');
};
const bChange = (m, a, b) => {
  if (a == null || b == null) return null;
  if (B_MET[m]?.pp) { const d = a - b; return { t: `${d >= 0 ? '+' : '−'}${bn(Math.abs(d), 1)} ${EN ? 'pp' : 'procentenheter'}`, v: d }; }
  if (b <= 0) return null;
  const d = (a / b - 1) * 100; return { t: bSign(d), v: d };
};
// Kort etikett ovanför staplar: belopp i miljarder utan enhet
const bShort = (m, v) => (['oms', 'rorelse', 'fcf', 'utd'].includes(m) ? bn(v / 1e9, Math.abs(v) >= 1e11 ? 0 : 1) : m === 'eps' ? bn(v, 2) : m === 'de' ? bn(v, 2) : bn(v, 1));
const bAnnualSeries = (rep, m) => {
  const rows = rep.ar.map((r) => ({ l: bYear(r), v: B_MET[m].f(r) }));
  if (rep.ttm && !['sol', 'de'].includes(m)) rows.push({ l: EN ? '12 m' : '12 mån', v: B_MET[m].f(rep.ttm) });
  else if (rep.ttm && rep.kvartal.length) rows.push({ l: EN ? 'Latest' : 'Senast', v: B_MET[m].f(rep.kvartal[rep.kvartal.length - 1]) });
  return rows.map((x) => ({ ...x, txt: x.v == null ? '–' : B_MET[m].fmt(x.v, rep.valuta), s: x.v == null ? '–' : bShort(m, x.v) }));
};

/* ---------- Sidan ---------- */
function viewBolag(sym) {
  return `
  ${topbar([[EN ? 'Companies' : 'Bolag', '/sok'], [nameOf(sym), '/bolag/' + encodeURIComponent(sym)]])}
  <div id="bolag" class="b-page">${loading('Hämtar bolaget …')}</div>
  ${footer()}`;
}

const B_TAB_IC = { oversikt: 'home', kurs: 'line', dagen: 'sun', risk: 'scale', rapporter: 'bars', insyn: 'users', kalender: 'calendar', nyheter: 'news', om: 'build' };
// 52 veckor ur faktarutan, t.ex. "276,50–374,50"
const b52 = (s) => { const hi = s.fakta?.find((x) => x[0] === '52 veckor')?.[1]; const m = /^([\d\s.,]+)–([\d\s.,]+)$/.exec(hi || ''); if (!m) return null; const p = (x) => Number(x.replace(/\s/g, '').replace(',', '.')); const lo = p(m[1]); const h = p(m[2]); if (!(h > lo)) return null; return { lo, h }; };
const b2Rng = (lo, h, v) => (lo != null && h > lo && v != null ? `<span class="b2-rng"><i style="left:${Math.min(100, Math.max(0, ((v - lo) / (h - lo)) * 100)).toFixed(1)}%"></i></span><span class="b2-rngl num"><span>${kr(lo)}</span><span>${kr(h)}</span></span>` : `<b>${bMiss(null)}</b>`);
// Huvudet på bolagssidan (prototyp B2): stor kurs, knappar med Anteckna, nyckeltal på en rad och flikar med ikoner.
// En kompakt rad med kurs, flikar och knappar fastnar överst när man scrollar förbi huvudet.
function bHead(s, tabs, active) {
  const watched = getWatch().includes(s.sym);
  const r52 = b52(s);
  const nt = Object.fromEntries((s.nyckeltal || []).map(([k, v]) => [k, v]));
  const eq = !s.typ || s.typ === 'Aktie';
  const pf = (k) => { const v = s.perf?.find((x) => x[0] === k)?.[1]; return v == null ? null : pct(v); };
  const av = esc(/^0P/.test(s.kort || '') ? String(s.namn).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() : s.kort);
  const lvl = lvlOf(s.poang);
  const stat = (k, v, t, id) => `<div><span class="k">${esc(k)}${t ? tip(t) : ''}</span><b class="num"${id ? ` id="${id}"` : ''}>${bMiss(v)}</b></div>`;
  const live = !s.typ || s.typ !== 'Fond';
  const day = live ? `${stat(EN ? 'Open' : 'Öppning', null, null, 'b2-open')}${stat(EN ? 'High' : 'Högst', null, null, 'b2-hi')}${stat(EN ? 'Low' : 'Lägst', null, null, 'b2-lo')}${stat(EN ? 'Prev. close' : 'Föreg. stängning', null, null, 'b2-prev')}` : '';
  const facts = eq ? `${stat('Börsvärde', s.fakta?.find((x) => x[0] === 'Börsvärde')?.[1] ?? null, 'Börsvärde')}${stat('P/E', nt['P/E'] ?? null, 'P/E')}${stat(EN ? 'Dividend yield' : 'Direktavk.', nt.Direktavkastning ?? null, 'Direktavkastning')}${stat('Beta', s.beta != null ? bn(s.beta, 2) : null, 'Beta')}`
    : `${stat('Typ', s.typ)}${stat(EN ? 'Year to date' : 'I år', pf('I år'))}${stat(EN ? '1 year' : '1 år', pf('1 år'))}${stat('Beta', s.beta != null ? bn(s.beta, 2) : null, 'Beta')}`;
  const ex = s.sym.endsWith('.ST') ? 'Nasdaq Stockholm' : (s.lista || '');
  return `
  <section class="b-card b-top" id="b2-head">
    <div class="b2-row">
      <span class="b2-logo">${av}${symFlag(s.sym, 'on-avatar')}</span>
      <div style="min-width:0">
        <div class="b2-crumb"><a href="/sok" data-link>${EN ? 'Companies' : 'Bolag'}</a><span>/</span>${s.bransch || s.fakta?.find((x) => x[0] === 'Bransch')?.[1] ? `<span>${esc(s.fakta?.find((x) => x[0] === 'Bransch')?.[1] || '')}</span><span>/</span>` : ''}<span style="color:var(--ink-2)">${esc(s.sym)}${s.aktieslag ? ' · ' + esc(s.aktieslag) : ''}${!eq ? ' · ' + esc(s.typ) : ''}</span></div>
        <div class="b2-title"><h1>${esc(ovName(s.sym) || s.namn)}</h1>
          <span class="b2-px num" id="b2-px">${s.kurs != null ? kr(s.kurs) : '–'}<small>${esc(cur(s.valuta) === 'kr' ? 'SEK' : cur(s.valuta))}</small></span>
          <span class="b2-chg num ${tone(s.d1)}" id="b2-chg">${s.d1 != null ? esc(pct(s.d1)) + (EN ? ' today' : ' i dag') : `<span class="faint small">${EN ? 'Change missing' : 'Förändring saknas'}</span>`}</span></div>
        <span class="b2-time"><i class="b-live" aria-hidden="true"></i>${esc(ex)}${ex ? ' · ' : ''}${esc(when(s.kursTid || s.hamtad))}${s.typ === 'Fond' ? (EN ? ' · fund price once a day' : ' · fondkurs en gång per dag') : s.sym.endsWith('.ST') ? (EN ? ' · delayed 15 min' : ' · fördröjd 15 min') : ''}</span>
      </div>
      <div class="b2-acts">
        <button class="btn small ghost" type="button" data-watch="${esc(s.sym)}" data-namn="${esc(s.namn)}" aria-pressed="${watched}">${svg('star', 15)}<span>${watched ? (EN ? 'Watching' : 'Bevakas') : (EN ? 'Watch' : 'Bevaka')}</span></button>
        <span class="kp-host"><button type="button" class="btn small ghost" data-kollbtn="${esc(s.sym)}" data-namn="${esc(s.namn)}">${svg('bell', 15)}${EN ? 'Alerts' : 'Larm'}</button></span>
        <a class="btn small ghost" href="/jamfor?a=${encodeURIComponent(s.sym)}" data-link>${svg('compare', 15)}${EN ? 'Compare' : 'Jämför'}</a>
        <button type="button" class="btn small ghost note" data-notes="${esc(s.sym)}" data-namn="${esc(ovName(s.sym))}" data-kurs="${s.kurs ?? ''}" data-valuta="${esc(s.valuta || '')}" aria-expanded="false">${svg('note', 15)}${EN ? 'Notes' : 'Anteckna'}<span class="nt-n num">${ACC.user && noteCount(s.sym) ? noteCount(s.sym) : ''}</span></button>
        <button type="button" class="btn small ghost" data-share aria-label="${EN ? 'Share' : 'Dela'}" title="${EN ? 'Share' : 'Dela'}">${svg('share', 15)}</button>
        <a class="btn small" href="/portfolj?flik=kop&lagg=${encodeURIComponent(s.sym)}" data-link>${svg('plus', 15)}${EN ? 'Add purchase' : 'Lägg till köp'}</a>
      </div>
    </div>
    <div class="b2-stats">
      <div><span class="k">Riskkoll${tip('Riskkoll')}</span><b class="num">${s.poang != null ? `<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:var(--${LV[lvl].c})"></i>${s.poang} ${EN ? 'of' : 'av'} 10</span>` : bMiss(null)}</b></div>
      ${day}${facts}
      <div class="b2-52"><span class="k">52 ${EN ? 'weeks' : 'veckor'}${tip('52 veckor')}</span>${r52 ? b2Rng(r52.lo, r52.h, s.kurs) : `<b>${bMiss(null)}</b>`}</div>
    </div>
    <div class="b-tabs" role="tablist" aria-label="Delar av bolagssidan">
      ${tabs.map(([k, t]) => `<button role="tab" type="button" data-btab="${k}" aria-selected="${k === active}">${svg(B_TAB_IC[k] || 'news', 15)}${esc(t)}<span data-tbadge="${k}"></span></button>`).join('')}
    </div>
  </section>
  <div class="b2-sticky" id="b2-sticky" aria-hidden="true">
    <span class="b2-logo">${av}</span>
    <span class="nm"><b>${esc(ovName(s.sym) || s.namn)}</b><span>${esc(s.sym)}</span></span>
    <span class="px num" id="b2s-px">${s.kurs != null ? kr(s.kurs) : '–'}</span><span class="num small ${tone(s.d1)}" id="b2s-chg" style="font-weight:700">${s.d1 != null ? esc(pct(s.d1)) : ''}</span>
    <svg class="spark" width="90" height="26" viewBox="0 0 90 26" aria-hidden="true"><path id="b2s-sp" d="" fill="none" stroke-width="1.6"></path></svg>
    <nav>${tabs.map(([k, t]) => `<button type="button" data-btab="${k}" tabindex="-1" aria-selected="${k === active}">${esc(t)}</button>`).join('')}</nav>
    <span class="end"><button type="button" class="btn small ghost" data-notes="${esc(s.sym)}" data-namn="${esc(ovName(s.sym))}" data-kurs="${s.kurs ?? ''}" data-valuta="${esc(s.valuta || '')}" title="${EN ? 'Notes' : 'Anteckna'}" tabindex="-1">${svg('note', 15)}</button><a class="btn small" href="/portfolj?flik=kop&lagg=${encodeURIComponent(s.sym)}" data-link tabindex="-1">${svg('plus', 15)}${EN ? 'Buy' : 'Köp'}</a></span>
  </div>
  <div id="b-panel" role="tabpanel"></div>`;
}
// Fyller huvudet med dagens kurser: öppning, högsta, lägsta och föregående stängning.
// Dagens förändring räknas mot föregående stängning från dagens kurser, så att en saknad dag i historiken inte ger fel procent.
async function bHeadDay(ctx) {
  const { s, get } = ctx; if (s.typ === 'Fond') return;
  let d; try { d = await get.today(); } catch { d = null; }
  if (!$('#b2-head')) return;
  const pts = (d?.punkter || []).map((p) => p[1]).filter((v) => v != null);
  const prev = d?.prevClose ?? null; const now = d?.kurs ?? s.kurs;
  const set = (id, v) => { const el = $('#' + id); if (el) el.innerHTML = v == null ? bMiss(null) : esc(kr(v)); };
  // Öppning, högsta och lägsta räknas från den senaste handelsdagens kurser var femte minut. När börsen är stängd gäller de den senaste dagen.
  const today = d?.kursTid && dayKey(new Date(d.kursTid)) === dayKey(new Date());
  const dayLbl = today || !d?.kursTid ? (EN ? 'today' : 'i dag') : (EN ? `on ${dag(isoDay(new Date(d.kursTid)))}` : `den ${dag(isoDay(new Date(d.kursTid)))}`);
  set('b2-open', pts.length ? pts[0] : null); set('b2-hi', pts.length ? Math.max(...pts, now ?? -Infinity) : null); set('b2-lo', pts.length ? Math.min(...pts, now ?? Infinity) : null); set('b2-prev', prev);
  if (prev && now != null) {
    const d1 = (now / prev - 1) * 100; s.d1 = d1; s.kurs = now;
    const c = $('#b2-chg'); if (c) { c.className = 'b2-chg num ' + tone(d1); c.textContent = `${pct(d1)} (${now - prev >= 0 ? '+' : '−'}${kr(Math.abs(now - prev))}) ${dayLbl}`; }
    const px = $('#b2-px'); if (px) px.firstChild.textContent = kr(now);
    const sp = $('#b2s-px'); if (sp) sp.textContent = kr(now);
    const sc = $('#b2s-chg'); if (sc) { sc.textContent = pct(d1); sc.className = 'num small ' + tone(d1); }
  }
  const p = $('#b2s-sp'); if (p && pts.length > 1) { const lo = Math.min(...pts, prev ?? Infinity), hi = Math.max(...pts, prev ?? -Infinity); p.setAttribute('d', pts.map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(pts.length - 1, 1)) * 90).toFixed(1)} ${(2 + (1 - (v - lo) / ((hi - lo) || 1)) * 22).toFixed(1)}`).join(' ')); p.setAttribute('stroke', `var(--${prev && now < prev ? 'down' : 'up'})`); }
}
// Den kompakta raden visas när huvudet har scrollats ur bild
function bSticky() {
  const head = $('#b2-head'); const bar = $('#b2-sticky'); if (!head || !bar || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', String(!on)); bar.querySelectorAll('button,a').forEach((x) => { x.tabIndex = on ? 0 : -1; }); }, { threshold: 0 });
  io.observe(head);
  const sb = $('#sidebar'); const fix = () => { const r = sb?.getBoundingClientRect(); bar.style.setProperty('--b2-left', ((r && r.width > 10 ? r.right : 0) + 14) + 'px'); }; fix();
  document.addEventListener('mk-navigate', () => io.disconnect(), { once: true });
}

async function mountBolag(sym) {
  pushSenast(sym);
  // Kurser, rapporter och kalender börjar hämtas samtidigt som bolagsdatan i stället för efteråt, så att flikarna fylls snabbare
  if (!/[\^=]/.test(sym)) { const q = encodeURIComponent(sym); const sw = isSwedish(sym);
    api(`/api/chart?s=${q}&r=5yd`, 30 * 60e3); api(`/api/chart?s=${encodeURIComponent(sw ? '^OMX' : '^GSPC')}&r=5yd`, 30 * 60e3);
    api(`/api/rapporter?s=${q}`, 6 * 3600e3); api(`/api/kalender?s=${q}`, 6 * 3600e3); }
  const s = await getStock(sym);
  const el = $('#bolag'); if (!el) return;
  if (s.error) {
    el.innerHTML = `<div class="card stack" style="max-width:640px;padding:28px"><span class="label-up">${esc(sym)}</span><h1 class="title" style="font-size:34px">${esc(nameOf(sym))}</h1><p class="muted" style="margin:0">${esc(errText(s.error))}</p><div class="chips" id="alt"><a class="btn ghost" href="/sok" data-link>Till sök</a></div></div>`;
    if (sym.includes('.')) {
      const term = nameOf(sym).replace(/\b(AB|ser\.?|Shs|[AB])\b|-[AB]\b|\(publ\)/gi, ' ').replace(/\s+/g, ' ').trim().split(' ')[0];
      const r = term && term.length > 1 ? await api('/api/search?q=' + encodeURIComponent(term), 60 * 60e3) : null;
      const STOP = new Set(['ab', 'the', 'inc', 'corp', 'co', 'ser', 'class', 'adr', 'ads', 'sponsored', 'unsponsored', 'unsp', 'shs', 'publ', 'a', 'b']);
      const first = (t) => String(t).toLowerCase().replace(/[().,]/g, ' ').split(/[\s-]+/).filter((w) => w && !STOP.has(w))[0] || '';
      const alt = r?.results?.find((x) => !x.sym.includes('.') && first(x.namn) === first(term) && (x.typ === 'ADR' || /\b(adr|sponsored|unsponsored)\b/i.test(x.namn)));
      if (alt && $('#alt')) $('#alt').insertAdjacentHTML('afterbegin', `<a class="btn" href="/bolag/${encodeURIComponent(alt.sym)}" data-link>Visa ${esc(alt.namn)} (${esc(alt.sym)}), noterad i USA</a>`);
    }
    return;
  }
  { const nm = String(s.namn).replace(/\s*\(publ\.?\)/i, '').trim(); const tk = String(s.sym || sym).replace(/\.[A-Z]{1,3}$/, ''); const sort = !s.typ || s.typ === 'Aktie' ? null : s.typ; document.title = sort ? (EN ? `${nm} (${tk}) ${sort === 'Fond' ? 'fund' : sort}: risk and performance · Finanskollen` : `${nm} (${tk}) ${sort === 'Fond' ? 'fond' : sort}: risk och utveckling · Finanskollen`) : EN ? `${nm} (${tk}) stock: risk, reports, insider trading · Finanskollen` : `${nm} (${tk}) aktie: risk, rapporter och insynshandel · Finanskollen`; }
  setMeta({}, EN ? `${s.namn}: risk check ${s.poang != null ? s.poang + ' of 10' : ''}, price chart, reports, insider trading and news. Free, without buy tips.` : `${s.namn}: riskkoll ${s.poang != null ? s.poang + ' av 10' : ''}, kursdiagram, rapporter, insynshandel och nyheter. Gratis och utan köptips.`);
  const crumb = $('.crumbs .here'); if (crumb) crumb.textContent = s.namn;

  const se = isSwedish(s.sym);
  const isEq = !s.typ || s.typ === 'Aktie';
  const tabs = B_TABS.filter(([k]) => (k !== 'insyn' || isEq) && (isEq || !['rapporter', 'kalender'].includes(k))).map(([k, t]) => [k, k === 'om' && !isEq ? omLbl(s) : t]);
  const params = new URLSearchParams(location.search);
  let active = tabs.some((t) => t[0] === params.get('flik')) ? params.get('flik') : 'oversikt';
  el.innerHTML = bHead(s, tabs, active);
  mobileChrome('sok', ovName(s.sym) || s.namn);
  // (bHeadDay och bSticky startas när ctx finns)

  // Data hämtas en gång per sidvisning och delas mellan flikarna
  const C = {};
  // Jämförelseindex: Stockholm OMXS30, Köpenhamn OMXC25, Helsingfors OMXH25, Oslo Oslo Børs, annars S&P 500
  const mk = mktOf(sym); const idxSym = se ? '^OMX' : mk?.idx || '^GSPC'; const idxName = se ? 'OMXS30' : mk?.idxNamn || 'S&P 500';
  const get = {
    px: () => (C.px ||= api(`/api/chart?s=${encodeURIComponent(sym)}&r=5yd`, 30 * 60e3).then(bOnePerDay)),
    idx: () => (C.idx ||= api(`/api/chart?s=${encodeURIComponent(idxSym)}&r=5yd`, 30 * 60e3).then(bOnePerDay)),
    rep: () => (C.rep ||= isEq ? api(`/api/rapporter?s=${encodeURIComponent(sym)}`, 6 * 3600e3) : Promise.resolve({ error: 'ingen' })),
    kal: () => (C.kal ||= isEq ? api(`/api/kalender?s=${encodeURIComponent(sym)}`, 6 * 3600e3) : Promise.resolve({ error: 'ingen' })),
    // Svenska bolag: Finansinspektionen. Övriga: Yahoo Finance (för amerikanska bolag anmälningar till SEC)
    intl: () => (C.intl ||= !se && isEq ? apiRetry('/api/insyn-int?s=' + encodeURIComponent(sym), 60 * 60e3) : Promise.resolve(null)),
    insyn: () => (C.insyn ||= se ? apiRetry('/api/insyn?namn=' + encodeURIComponent(s.namn), 60 * 60e3).then((d) => (!d || d.error ? { ...(d || { error: 'upstream' }), fiNamn: s.namn } : d)) : get.intl().then((d) => (d ? { ...d, intl: true } : null))),
    blank: () => (C.blank ||= se ? apiRetry('/api/blankning?namn=' + encodeURIComponent(s.namn), 60 * 60e3) : get.intl().then((d) => (d ? { intl: true, error: d.error, kort: d.blankning || null, us: d.us, valuta: d.valuta } : null))),
    news: () => (C.news ||= api('/api/news?s=' + encodeURIComponent(sym), 5 * 60e3).then((n) => relevantNews(n, s.namn, sym))),
    today: () => (C.today ||= api(`/api/chart?s=${encodeURIComponent(sym)}&r=1d`, 5 * 60e3)),
    stats: async () => (C.stats ||= (async () => { const [p, i] = await Promise.all([get.px(), get.idx()]); return bStats(p?.punkter, i?.punkter); })())
  };
  const st = { per: '1y', ma50: true, ma200: true, from: null, to: null, sp: 1, qm: 'oms', fs: 'res', day: null };
  const ctx = { s, sym, se, isEq, get, st, idxName };

  const show = (k) => {
    active = k;
    el.querySelectorAll('[data-btab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.btab === k)));
    const u = new URL(location.href); if (k === 'oversikt') u.searchParams.delete('flik'); else u.searchParams.set('flik', k);
    history.replaceState(history.state, '', u.pathname + u.search);
    const panel = $('#b-panel'); panel.innerHTML = '';
    ({ oversikt: bOversikt, kurs: bKurs, dagen: bDagen, risk: bRisk, rapporter: bRapporter, insyn: bInsyn, kalender: bKalender, nyheter: bNyheter, om: bOm })[k](panel, ctx);
  };
  ctx.go = (k) => { show(k); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  show(active);
  bHeadDay(ctx); bSticky();

  el.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-btab]'); if (t) { show(t.dataset.btab); return; }
    const g = e.target.closest('[data-bgo]'); if (g) { e.preventDefault(); ctx.go(g.dataset.bgo); return; }
    if (e.target.closest('[data-share]')) { shareStock(s); return; }
    const w = e.target.closest('[data-watch]'); if (!w) return;
    if (askLogin()) return;
    const on = toggleWatch(w.dataset.watch, w.dataset.namn);
    const sp = w.querySelector('span'); if (sp) sp.textContent = on ? (EN ? 'Watching' : 'Bevakas') : (EN ? 'Watch' : 'Bevaka'); else w.textContent = on ? 'Bevakas ✓' : 'Bevaka'; w.setAttribute('aria-pressed', String(on));
    refreshNav('sok');
  });
  el.querySelector('.b-tabs').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const bs = [...el.querySelectorAll('[data-btab]')]; const i = bs.findIndex((b) => b.dataset.btab === active);
    const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; n.focus(); show(n.dataset.btab);
  });
}

/* ---------- Gemensamma delar ---------- */
function bChartControls(st, { dates = false } = {}) {
  return `<div class="b-ctrl">
    <div class="b-segc" role="tablist" aria-label="Period">${B_PER.map(([k, l]) => `<button type="button" role="tab" data-per="${k}" aria-selected="${!st.from && !st.to && st.per === k}">${l}</button>`).join('')}</div>
    <span class="b-togw"><button type="button" class="b-tog ma50" data-ma="ma50" aria-pressed="${st.ma50}">MA50</button>${tip('MA50')}</span>
    <span class="b-togw"><button type="button" class="b-tog ma200" data-ma="ma200" aria-pressed="${st.ma200}">MA200</button>${tip('MA200')}</span>
    ${dates ? `<span class="b-dates"><label>Från <input type="date" data-from value="${esc(st.from || '')}"></label><label>till <input type="date" data-to value="${esc(st.to || '')}"></label></span>` : ''}
  </div>`;
}
function bWireChart(root, ctx, draw) {
  root.addEventListener('click', (e) => {
    if (e.target.closest('.tip')) return;
    const p = e.target.closest('[data-per]'); if (p) { ctx.st.per = p.dataset.per; ctx.st.from = null; ctx.st.to = null; root.querySelectorAll('[data-per]').forEach((b) => b.setAttribute('aria-selected', String(b === p))); root.querySelectorAll('[data-from],[data-to]').forEach((i) => { i.value = ''; }); draw(); return; }
    const m = e.target.closest('[data-ma]'); if (m) { ctx.st[m.dataset.ma] = !ctx.st[m.dataset.ma]; m.setAttribute('aria-pressed', String(ctx.st[m.dataset.ma])); draw(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-from]')) ctx.st.from = e.target.value || null;
    else if (e.target.matches('[data-to]')) ctx.st.to = e.target.value || null;
    else return;
    root.querySelectorAll('[data-per]').forEach((b) => b.setAttribute('aria-selected', 'false'));
    draw();
  });
}
const bLink = (k, t) => `<button type="button" class="b-more" data-bgo="${k}">${esc(t)} →</button>`;

/* ---------- Översikt ---------- */
function bOversikt(panel, ctx) {
  const { s, se, st, get, isEq } = ctx; const seq = isEq;
  const pf = (k) => s.perf?.find((x) => x[0] === k)?.[1] ?? null;
  panel.innerHTML = `<div class="b-grid">
    ${bCard('c7', `<div class="b-ch"><div class="b-chl">${bLabel(isEq ? 'Aktiekurs' : (EN ? 'Price' : 'Kurs'))}</div></div><div id="ov-chart">${loading('Hämtar kurser …')}</div><div class="b-foot"><span class="small muted ov-5y" id="ov-5y"></span>${bLink('kurs', 'Större diagram och egna datum')}</div>`)}
    ${bCard('c3', bRiskMini(s))}
    <div class="c2 b-quick">
      <button type="button" class="b-card b-q" data-bgo="dagen"><span class="b-lbl">Dagen</span><b class="num" id="q-day">–</b><span id="q-spark" class="b-q-sp"></span><span class="b-q-s" id="q-day-s">Hämtar …</span></button>
      ${isEq ? `<button type="button" class="b-card b-q" data-bgo="kalender"><span class="b-lbl">Nästa rapport</span><b id="q-kal">–</b><span class="b-q-s" id="q-kal-s">Hämtar …</span></button>` : `<button type="button" class="b-card b-q" data-bgo="kurs"><span class="b-lbl">${EN ? '1 year' : '1 år'}</span><b class="num ${tone(pf('1 år'))}">${pf('1 år') != null ? esc(pct(pf('1 år'))) : '–'}</b><span class="b-q-s">${pf('I år') != null ? `${EN ? 'This year' : 'I år'} ${esc(pct(pf('I år')))} →` : (EN ? 'See the chart →' : 'Se diagrammet →')}</span></button>`}
      <button type="button" class="b-card b-q" data-bgo="risk"><span class="b-lbl">${seq ? 'Blankning' : 'Fall från toppen'}</span><b class="num" id="q-3">–</b><span class="b-q-s" id="q-3-s">Hämtar …</span></button>
    </div>
    ${isEq ? bCard('c7', `<div class="b-ch">${bLabel('Rapporter, per år')}${bLink('rapporter', 'Alla rapporter och nyckeltal')}</div><div id="ov-rep">${loading('Hämtar rapportsiffror …')}</div>`) : bCard('c7', `<div class="b-ch">${bLabel(EN ? 'Performance' : 'Utveckling')}<span class="small faint">${EN ? 'price change per period' : 'kursens förändring per period'}</span></div>${s.perf?.length ? `<div class="b-mini4 b-perf">${s.perf.map(([k, v]) => `<div><span class="b-mini-k">${esc(k)}</span><b class="num ${tone(v)}">${v == null ? '–' : esc(pct(v))}</b></div>`).join('')}</div><p class="b-src">${EN ? 'Historical performance says nothing certain about the future. Fees are not included in the price change shown here.' : 'Historisk utveckling säger inget om framtiden. Här visas kursens förändring.'}</p>` : `<p class="b-note">${EN ? 'Performance is missing in the data source.' : 'Utvecklingen saknas i datakällan.'}</p>`}`)}
    ${bCard('c5', seq ? `<div class="b-ch">${bLabel('Insyn och blankning', 'Insynshandel')}${bLink('insyn', 'Alla affärer')}</div><div id="ov-insyn">${loading('Hämtar insynsaffärer …')}</div>` : isEq ? `<div class="b-ch">${bLabel('Nyckeltal')}${bLink('rapporter', 'Alla nyckeltal')}</div>${bKeyMini(s)}` : `<div class="b-ch">${bLabel(omLbl(s))}${bLink('om', EN ? 'More' : 'Mer')}</div>${s.beskrivning ? `<p class="small co-desc" style="margin:0;color:var(--ink-2);display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden">${esc(s.beskrivning)}</p>` : `<p class="b-note">${EN ? 'The data source has no description.' : 'Datakällan har ingen beskrivning.'}</p>`}${(s.fakta || []).filter(([k]) => k !== 'Börs' || s.typ !== 'Fond').map(([k, v]) => `<div class="b-kv"><span>${esc(k)}</span><b class="num">${esc(v)}</b></div>`).join('')}`)}
    ${bCard('c6', `<div class="b-ch">${bLabel(EN ? 'Price position' : 'Kursläge')}<span class="small faint">${EN ? 'facts, not signals' : 'fakta, inga signaler'}</span></div><div id="ov-kl">${loading()}</div>`)}
    ${bCard('c6', `<div class="b-ch">${bLabel(EN ? 'Time horizon' : 'Tidshorisont')}<button type="button" class="b-more" data-bgo="risk">${EN ? 'See all' : 'Se hela'} →</button></div><div id="ov-hz">${loading()}</div>`)}
    ${seq ? bCard('c12', `<div class="b-ch">${bLabel('Nyckeltal')}${bLink('rapporter', 'Alla nyckeltal')}</div>${bKeyMini(s)}`) : ''}
    ${isEq ? bCard('c12', `<div class="b-ch">${bLabel(EN ? 'What has happened' : 'Vad har hänt')}<span class="small faint">${EN ? 'last 12 months and what is coming' : 'senaste 12 månaderna och det som väntar'}</span></div><div id="ov-tl">${loading()}</div>`) : ''}
    <aside class="b-card c12 b-scam"><span class="b-scam-i" aria-hidden="true">!</span><span class="b-scam-t"><b>${EN ? 'Is this a scam?' : 'Är det här bluff?'}</b> ${EN ? `Has someone contacted you about ${isEq ? 'this stock' : 'this'} with promises of quick profit? No serious company promises quick profit without risk. Check` : `Har någon kontaktat dig om ${isEq ? 'den här aktien' : 'det här'} med löften om snabb vinst? Ingen seriös aktör lovar snabb vinst utan risk. Kolla`} <a href="https://www.fi.se/sv/vara-register/varningslistan/" target="_blank" rel="noopener noreferrer">${EN ? 'Finansinspektionen\'s warning list' : 'Finansinspektionens varningslista'}</a> ${EN ? 'before you do anything.' : 'innan du gör något.'}</span></aside>
  </div>`;
  mountKChart(panel.querySelector('#ov-chart'), ctx, 'lite');
  klFill(ctx); hzMini(ctx);
  if (isEq) tlFill(panel.querySelector('#ov-tl'), ctx);
  // Fem år mot index: första och sista stängningskursen i samma period
  Promise.all([get.px(), get.idx()]).then(([p, i]) => {
    const el = $('#ov-5y'); const P = p?.punkter || []; const I = i?.punkter || []; if (!el || P.length < 200 || I.length < 200) return;
    const t0 = Math.max(P[0][0], I[0][0]); const first = (a) => a.find((x) => x[0] >= t0)?.[1]; const a0 = first(P); const b0 = first(I);
    if (!a0 || !b0) return; const ra = (P[P.length - 1][1] / a0 - 1) * 100; const rb = (I[I.length - 1][1] / b0 - 1) * 100; const yrs = (P[P.length - 1][0] - t0) / (365.25 * 86400);
    el.innerHTML = `<span class="tip-host">${EN ? 'Last' : 'Senaste'} ${bn(yrs, 0)} ${EN ? 'years' : 'åren'}: <b class="${tone(ra)}">${esc(pct(ra, 0))}</b>, ${esc(ctx.idxName)} <b class="${tone(rb)}">${esc(pct(rb, 0))}</b>${tip('5 år mot index')}</span>`;
  });
  // Dagen
  get.today().then((d) => {
    const v = $('#q-day'); if (!v) return;
    const pts = d?.punkter || []; const prev = d?.prevClose ?? null;
    const lastP = s.kurs ?? (pts.length ? pts[pts.length - 1][1] : null);
    if (s.d1 == null) { v.textContent = '–'; $('#q-day-s').textContent = d?.error ? errText(d) : 'Dagens förändring saknas'; return; }
    v.textContent = pct(s.d1); v.className = 'num ' + tone(s.d1);
    $('#q-spark').innerHTML = bSpark(pts, prev, s.d1 >= 0 ? 'var(--up)' : 'var(--down)');
    $('#q-day-s').textContent = lastP != null ? `${kr(lastP)} ${cur(s.valuta)} · ${EN ? 'see the day' : 'se dagen'} →` : (EN ? 'See the day →' : 'Se dagen →');
  });
  if (isEq) get.kal().then((k) => {
    const v = $('#q-kal'); if (!v) return; const today = isoDay(Date.now());
    if (!k || k.error || !k.rapport) { v.textContent = '–'; $('#q-kal-s').textContent = k?.error && k.error !== 'ingen' ? 'Kunde inte hämtas just nu' : 'Datum inte känt än'; return; }
    v.textContent = bDate(k.rapport); $('#q-kal-s').textContent = k.rapport >= today ? `${k.rapportUppskattad ? 'Preliminärt · ' : ''}${EN ? 'in' : 'om'} ${Math.round((new Date(k.rapport + 'T12:00:00') - Date.now()) / 864e5)} ${EN ? 'days' : 'dagar'} →` : (EN ? 'Latest report →' : 'Senaste rapporten →');
  });
  if (seq) get.blank().then((d) => {
    const v = $('#q-3'); if (!v) return;
    if (d?.intl) { if (d.kort?.andel != null) { v.textContent = pc(d.kort.andel); $('#q-3-s').textContent = EN ? 'of the free float is shorted →' : 'av de fria aktierna är blankade →'; return; }
      const lb = v.parentElement?.querySelector('.b-lbl'); if (lb) lb.textContent = EN ? 'Fall from the top' : 'Fall från toppen';
      get.stats().then((x) => { if (x.nowDd == null) { v.textContent = '–'; $('#q-3-s').textContent = 'Saknas'; return; } v.textContent = bSign(x.nowDd); v.className = 'num ' + (x.nowDd < -0.05 ? 'down' : ''); $('#q-3-s').textContent = 'under högsta kursen på 5 år →'; }); return; }
    if (!d || d.error) { v.textContent = '–'; $('#q-3-s').textContent = 'FI svarar inte just nu'; return; }
    if (!d.bolag) { v.textContent = '0 %'; $('#q-3-s').textContent = 'Ingen anmäld position'; return; }
    v.textContent = pc(d.bolag.summa); $('#q-3-s').textContent = `${d.bolag.positioner.length} ${EN ? 'investors' : 'investerare'} →`;
  });
  else get.stats().then((x) => { const v = $('#q-3'); if (!v) return; if (x.nowDd == null) { v.textContent = '–'; $('#q-3-s').textContent = 'Saknas'; return; } v.textContent = bSign(x.nowDd); v.className = 'num ' + (x.nowDd < -0.05 ? 'down' : ''); $('#q-3-s').textContent = 'under högsta kursen på 5 år →'; });
  if (isEq) get.rep().then((rep) => {
    const box = $('#ov-rep'); if (!box) return;
    if (!rep || rep.error || !rep.ar?.length) { box.innerHTML = bErr(rep, 'Datakällan har inga rapportsiffror för bolaget.'); return; }
    box.innerHTML = `<div class="b-mini4">${['oms', 'marg', 'eps', 'fcf'].map((m) => { const ser = bAnnualSeries(rep, m); const last = ser[ser.length - 1]; return `<div><span class="b-mini-k">${esc(B_MET[m].n)}${tip(B_MET[m].k)}</span><b class="num">${bMiss(last.v == null ? null : last.txt)}</b><span class="b-mini-s">${esc(last.l)}</span>${bBars(ser, { h: 56 })}</div>`; }).join('')}</div><p class="b-src">${esc(rep.valuta ? `Belopp i ${cur(rep.valuta)}. ` : '')}Källa: ${esc(rep.kalla || 'Yahoo Finance')}.</p>`;
  });
  if (seq) Promise.all([get.insyn(), get.blank()]).then(([d, b]) => {
    const box = $('#ov-insyn'); if (!box) return;
    let h = '';
    if (!d || d.error) h += d?.intl ? `<p class="b-note">${INT_DOWN}</p>` : fiDownHTML(d).replace('class="muted" style="margin:0"', 'class="b-note"');
    else if (d.saknas || (d.intl && !d.affarer?.length && !d.us)) h += `<p class="b-note">${d.intl ? intlMiss(s.sym) : 'Bolaget finns inte i Finansinspektionens insynsregister.'}</p>`;
    else if (!d.affarer?.length) h += '<p class="b-note">Inga anmälda insynsaffärer de senaste tolv månaderna.</p>';
    else h += `<div class="b-trades">${d.affarer.slice(0, 4).map((a) => `<div><span class="num faint">${esc(dag(a.datum))}</span><span class="b-ell">${esc(a.person)}<span class="faint"> · ${esc(a.roll || '')}</span></span>${tradePill(a.typ, a)}<span class="num">${a.varde != null ? esc(mny(a.varde, a.valuta)) : a.volym != null ? esc(nf(a.volym, 0)) + ' st' : '–'}</span></div>`).join('')}</div>
      <div class="b-kv"><span>Köp 12 mån</span><b class="num">${d.kop.antal} st · ${esc(mny(d.kop.varde, d.valuta))}</b></div><div class="b-kv"><span>Sälj 12 mån</span><b class="num">${d.salj.antal} st · ${esc(mny(d.salj.varde, d.valuta))}</b></div>`;
    if (b?.intl) h += b.kort?.andel != null ? `<div class="b-kv"><span>Blankat${tip('Blankning')}</span><b class="num">${esc(pc(b.kort.andel))} ${EN ? 'of free float' : 'av fria aktier'}</b></div>` : '';
    else h += `<div class="b-kv"><span>Blankat${tip('Blankning')}</span><b class="num">${!b || b.error ? '<span class="faint">FI svarar inte</span>' : b.bolag ? `${esc(pc(b.bolag.summa))} · ${b.bolag.positioner.length} ${EN ? 'investors' : 'investerare'}` : (EN ? 'No reported position' : 'Ingen anmäld position')}</b></div>`;
    box.innerHTML = h + `<p class="b-src">${d?.intl ? intlSrc(d) : 'Källa: Finansinspektionen.'}</p>`;
  });
}
function bRiskMini(s) {
  const lvl = lvlOf(s.poang);
  return `<div class="b-ch">${bLabel('Riskkoll', 'Riskkoll')}<span class="faint small">${EN ? 'Updated' : 'Uppdaterad'} ${esc(when(s.hamtad))}</span></div>
    <div class="b-rk">${bGauge(s.poang)}<div>${lvl ? bLevel(lvl) : '<span class="faint">För lite data</span>'}<p class="small muted" style="margin:6px 0 0">${esc(s.faktorer?.length ? `${s.faktorer.length} ${EN ? 'parts weighed together' : 'delar vägda samman'}` : '')}</p></div></div>
    ${s.faktorer?.length ? `<div class="b-frows">${s.faktorer.map(([n, l, v]) => `<div title="${esc(v)}"><span>${esc(n)}${tip(n)}</span>${bSeg(l)}<span class="${LV[l].c}">${LV[l].t}</span></div>`).join('')}</div>` : '<p class="b-note">Datakällan har för få nyckeltal för en riskkoll.</p>'}
    <div class="b-foot">${bLink('risk', 'Hela riskkollen')}<a class="b-more" href="/metod" data-link>${EN ? 'How it is calculated' : 'Så räknas den'}</a></div>`;
}
function bKeyMini(s) {
  const nt = (s.nyckeltal || []).filter(([k]) => ['P/E', 'P/S', 'Vinst per aktie (EPS)', 'Direktavkastning', 'Försäljningstillväxt', 'Vinstmarginal', 'Rörelsemarginal', 'Avkastning på eget kapital', 'Ägs av insiders'].includes(k));
  if (!nt.length) return '<p class="b-note">Datakällan har inga nyckeltal för det här värdepappret.</p>';
  return `<div class="b-kgrid">${nt.map(([k, v, h]) => `<div><span class="b-mini-k">${esc(k)}${tip(k)}</span><b class="num">${bMiss(v)}</b></div>`).join('')}</div><p class="b-src">Källa: Yahoo Finance, senaste 12 månaderna.</p>`;
}

/* ---------- Kursdiagrammet (laddas från kchart.js när det behövs) ---------- */
let KCHART = null;
const loadKChart = () => (KCHART ||= import(new URL('./kchart.js' + new URL(import.meta.url).search, import.meta.url).href));
// Insyn och blankning som händelser i diagrammet. Flera affärer samma dag av samma person räknas ihop.
function kEvents(ins, bl) {
  const ev = []; const tOf = (d) => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z') / 1000;
  const groups = new Map();
  for (const a of ins?.affarer || []) { if (a.typ !== 'Köp' && a.typ !== 'Sälj') continue; const opt = !!a.option; const k = opt ? 'opt' : a.typ === 'Köp' ? 'kop' : 'salj';
    const key = [a.datum, a.person, k].join('|'); const g = groups.get(key) || { a, k, n: 0, vol: 0, val: 0, cur: a.valuta }; g.n++; g.vol += Number(a.volym ?? a.aktier) || 0; g.val += Number(a.varde) || 0; groups.set(key, g); }
  for (const g of groups.values()) { const a = g.a; if (!a.datum || !Number.isFinite(tOf(a.datum))) continue;
    const who = a.person ? `${a.narstaende ? (EN ? 'Closely associated with ' : 'Närstående till ') : ''}${a.person}` : (EN ? 'Insider' : 'Ledningen');
    const verb = g.k === 'opt' ? (EN ? 'received or bought options' : 'tecknade optioner') : g.k === 'kop' ? (EN ? 'bought' : 'köpte') : (EN ? 'sold' : 'sålde');
    ev.push({ k: g.k, t: tOf(a.datum), text: `${who} ${verb}${g.vol && g.k !== 'opt' ? ` ${nf(g.vol, 0)} ${EN ? 'shares' : 'aktier'}` : ''}`, sub: [a.roll, g.val ? mny(g.val, g.cur || 'SEK') : '', g.n > 1 ? `${g.n} ${EN ? 'trades' : 'affärer'}` : ''].filter(Boolean).join(' · ') }); }
  for (const p of bl?.bolag?.positioner || []) if (p.datum) ev.push({ k: 'blank', t: tOf(p.datum), text: `${p.innehavare} ${EN ? 'is short' : 'blankar'} ${pc(p.procent)}`, sub: EN ? 'Latest change in position, Finansinspektionen' : 'Senast ändrad position enligt Finansinspektionen' });
  return ev;
}
// Vad har hänt: insynsaffärer, blankning, utdelningar, rapporter och största fallet på en tidslinje
const TL_K = { kop: [EN ? 'Insider buys' : 'Insynsköp', 'var(--up)'], salj: [EN ? 'Insider sells' : 'Insynssälj', 'var(--down)'], opt: [EN ? 'Options' : 'Optioner', 'var(--muted)'], blank: [EN ? 'Short selling' : 'Blankning', '#B48EE6'], utd: [EN ? 'Dividends' : 'Utdelning', 'var(--b-blue, #5B8DEF)'], rapport: [EN ? 'Reports' : 'Rapporter', 'var(--acc, #FF7A33)'], fall: [EN ? 'Big moves' : 'Stora fall', 'var(--warn)'] };
function tlFill(box, ctx) {
  if (!box) return; const { get, se } = ctx;
  Promise.all([get.insyn().catch(() => null), get.blank().catch(() => null), get.kal().catch(() => null), get.stats().catch(() => null)]).then(([ins, bl, kal, st]) => {
    if (!box.isConnected) return;
    const now = Date.now() / 1000; const since = now - 366 * 86400; const tOf = (d) => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z') / 1000;
    const ev = kEvents(ins && !ins.error ? ins : null, bl && !bl.error && !bl.intl ? bl : null).filter((e) => e.t >= since);
    const k = kal && !kal.error ? kal : null; const vc = k?.valuta || ctx.s.valuta;
    for (const d of k?.historik || []) { const t = tOf(d.dag); if (t >= since) ev.push({ k: 'utd', t, text: `${EN ? 'Ex-dividend' : 'X-dag för utdelning'} ${bn(d.belopp, 2)} ${cur(vc)}`, sub: EN ? 'per share' : 'per aktie' }); }
    if (k?.exUtdelning && tOf(k.exUtdelning) > now) ev.push({ k: 'utd', t: tOf(k.exUtdelning), text: EN ? 'Next ex-dividend date' : 'Nästa x-dag för utdelning', sub: k.utdelningPerAktie ? `${bn(k.utdelningPerAktie, 2)} ${cur(vc)} ${EN ? 'per share' : 'per aktie'}` : '', fut: true });
    if (k?.rapport && tOf(k.rapport) > now - 86400) ev.push({ k: 'rapport', t: tOf(k.rapport), text: EN ? 'Next report' : 'Nästa rapport', sub: k.rapportUppskattad ? (EN ? 'Preliminary date' : 'Preliminärt datum') : '', fut: true });
    if (st?.worst && st.worst.t >= since) ev.push({ k: 'fall', t: st.worst.t, text: `${EN ? 'Worst day of the year' : 'Årets sämsta dag'}: ${pct(st.worst.v, 1)}`, sub: EN ? 'Closing price vs the day before' : 'Stängningskurs mot dagen innan' });
    ev.sort((a, b) => b.t - a.t);
    const kinds = Object.keys(TL_K).filter((x) => ev.some((e) => e.k === x));
    const miss = [!ins || ins.error ? (EN ? 'insider trades' : 'insynsaffärer') : '', se && (!bl || bl.error) ? (EN ? 'short selling' : 'blankning') : '', !k ? (EN ? 'calendar' : 'kalendern') : ''].filter(Boolean);
    if (!ev.length) { box.innerHTML = `<p class="b-note">${EN ? 'Nothing reported in the last 12 months.' : 'Inget anmält de senaste 12 månaderna.'}${miss.length ? ` ${EN ? 'Could not be fetched' : 'Kunde inte hämtas'}: ${esc(miss.join(', '))}.` : ''}</p>`; return; }
    let off = new Set(); let all = false;
    const row = (e) => `<li class="tl-i${e.fut ? ' fut' : ''}" style="--c:${TL_K[e.k][1]}"><span class="tl-d num">${esc(bDate(bKey(e.t)))}</span><span class="tl-dot"></span><span class="tl-t"><b>${esc(e.text)}</b>${e.sub ? `<span>${esc(e.sub)}</span>` : ''}</span></li>`;
    const draw = () => { const vis = ev.filter((e) => !off.has(e.k)); const shown = all ? vis : vis.slice(0, 8);
      box.innerHTML = `<div class="tl-f" role="group" aria-label="${EN ? 'Filter' : 'Filtrera'}">${kinds.map((x) => `<button type="button" class="tl-c${off.has(x) ? '' : ' on'}" data-k="${x}" aria-pressed="${!off.has(x)}" style="--c:${TL_K[x][1]}">${esc(TL_K[x][0])}</button>`).join('')}</div>
        <ol class="tl">${shown.map(row).join('') || `<li class="b-note">${EN ? 'Nothing to show with these filters.' : 'Inget att visa med de här valen.'}</li>`}</ol>
        ${vis.length > 8 ? `<button type="button" class="b-more tl-all">${all ? (EN ? 'Show fewer' : 'Visa färre') : (EN ? `Show all ${vis.length}` : `Visa alla ${vis.length}`)}</button>` : ''}
        <p class="b-src">${EN ? 'Sources' : 'Källor'}: ${se ? 'Finansinspektionen, ' : ''}Yahoo Finance.${miss.length ? ` ${EN ? 'Could not be fetched right now' : 'Kunde inte hämtas just nu'}: ${esc(miss.join(', '))}.` : ''}</p>`; };
    box.addEventListener('click', (e) => { const c = e.target.closest('.tl-c'); if (c) { const x = c.dataset.k; off.has(x) ? off.delete(x) : off.add(x); draw(); return; } if (e.target.closest('.tl-all')) { all = !all; draw(); } });
    draw();
  });
}
function mountKChart(box, ctx, mode) {
  if (!box) return;
  loadKChart().then((m) => {
    if (!box.isConnected) return; box.innerHTML = '';
    const c = m.mountChart(box, { sym: ctx.sym, mode, EN, unit: cur(ctx.s.valuta), getPrefs: getProfil, setPrefs: setProfil, getDrawings: () => getDraw(ctx.sym), setDrawings: (l) => setDraw(ctx.sym, l) });
    if (ctx.isEq) Promise.all([ctx.get.insyn().catch(() => null), ctx.get.blank().catch(() => null)]).then(([ins, bl]) => { if (box.isConnected) c.setEvents(kEvents(ins, bl?.intl ? null : bl)); });
  }).catch(() => { box.innerHTML = `<p class="b-note">${EN ? 'The chart could not be loaded. Reload the page.' : 'Diagrammet kunde inte laddas. Ladda om sidan.'}</p>`; });
}
/* ---------- Kurs och diagram ---------- */
// Tekniska mått räknade från dagliga stängningskurser
function kInd(pts) {
  const c = pts.map((p) => p[1]); const n = c.length; const out = { rsi: new Array(n).fill(null), macd: [], sig: [], ma20: new Array(n).fill(null), bu: new Array(n).fill(null), bl: new Array(n).fill(null) };
  const ema = (arr, k) => { const a = 2 / (k + 1); const o = []; arr.forEach((v, i) => o.push(i ? v * a + o[i - 1] * (1 - a) : v)); return o; };
  const e12 = ema(c, 12), e26 = ema(c, 26); out.macd = c.map((_, i) => e12[i] - e26[i]); out.sig = ema(out.macd, 9);
  if (n > 15) { let g = 0, l = 0; for (let i = 1; i <= 14; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; } g /= 14; l /= 14; out.rsi[14] = l ? 100 - 100 / (1 + g / l) : 100;
    for (let i = 15; i < n; i++) { const d = c[i] - c[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; out.rsi[i] = l ? 100 - 100 / (1 + g / l) : 100; } }
  for (let i = 19; i < n; i++) { const w = c.slice(i - 19, i + 1); const m = w.reduce((x, y) => x + y, 0) / 20; const sd = Math.sqrt(w.reduce((x, y) => x + (y - m) ** 2, 0) / 20); out.ma20[i] = m; out.bu[i] = m + 2 * sd; out.bl[i] = m - 2 * sd; }
  return out;
}
// Ett litet fält under kursen: RSI eller MACD för samma period som diagrammet
function kPane(box, pts, ind, from, to, kind) {
  const ix = pts.map((p, i) => [p[0], i]).filter(([t]) => t >= from && t <= to).map((x) => x[1]); if (ix.length < 2) { box.innerHTML = ''; return; }
  const W = 1000, H = kind === 'rsi' ? 80 : 90; const X = (k) => (k / (ix.length - 1)) * W;
  let svgIn = ''; let ax = ''; let leg = '';
  if (kind === 'rsi') { const Y = (v) => 4 + (100 - v) / 100 * (H - 8); const v = ix.map((i) => ind.rsi[i]);
    svgIn = `<rect x="0" y="${Y(70)}" width="${W}" height="${Y(30) - Y(70)}" fill="#B48CF2" fill-opacity=".06"/><line x1="0" x2="${W}" y1="${Y(70)}" y2="${Y(70)}" stroke="rgba(var(--wt),.16)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><line x1="0" x2="${W}" y1="${Y(30)}" y2="${Y(30)}" stroke="rgba(var(--wt),.16)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
      <path d="${v.map((y, k) => (y == null ? '' : `${k && v[k - 1] != null ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(y).toFixed(1)}`)).join(' ')}" fill="none" stroke="#B48CF2" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`;
    const last = v[v.length - 1]; ax = `<span style="top:${Y(70) / H * 100}%">70</span><span style="top:${Y(30) / H * 100}%">30</span>`; leg = `RSI 14 <b style="color:#B48CF2">${last != null ? nf(last, 0) : '–'}</b>`; }
  else { const m = ix.map((i) => ind.macd[i]), sg = ix.map((i) => ind.sig[i]); const mx = Math.max(1e-9, ...m.map(Math.abs), ...sg.map(Math.abs)); const Y = (v) => H / 2 - (v / mx) * (H / 2 - 4); const bw = Math.max(1, W / ix.length * 0.6);
    svgIn = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(var(--wt),.12)" vector-effect="non-scaling-stroke"/>${m.map((v, k) => { const h = v - sg[k]; return `<rect x="${(X(k) - bw / 2).toFixed(1)}" y="${Math.min(Y(h), Y(0)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(Y(h) - Y(0)).toFixed(1)}" fill="var(--${h >= 0 ? 'up' : 'down'})" opacity=".5"/>`; }).join('')}
      <path d="${m.map((y, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ')}" fill="none" stroke="#5B8DEF" stroke-width="1.4" vector-effect="non-scaling-stroke"/><path d="${sg.map((y, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ')}" fill="none" stroke="#FF7A33" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`;
    leg = `MACD 12, 26, 9 <b style="color:#5B8DEF">${bn(m[m.length - 1], 2)}</b> <b style="color:#FF7A33">${bn(sg[sg.length - 1], 2)}</b>`; }
  box.innerHTML = `<div class="k-pane"><span class="k-leg">${leg}</span><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">${svgIn}</svg><span class="k-ax num">${ax}</span></div>`;
}
function bKurs(panel, ctx) {
  const { s, st, get } = ctx;
  if (st.rsi == null) { st.rsi = true; st.macd = true; }
  const U = cur(s.valuta);
  panel.innerHTML = `<div class="k-pro">
    <section class="b-card k-main"><div id="k-pro" class="k-chartbox">${loading('Hämtar kurser …')}</div></section>
    <aside class="b-card k-side">
      <div class="k-sec"><span class="b-lbl">${EN ? 'Price' : 'Kurs'}</span><div id="k-kurs">${loading()}</div></div>
      <div class="k-sec"><span class="b-lbl">${EN ? 'Return' : 'Avkastning'}</span><div class="k-perf">${(s.perf || []).map(([l, v]) => `<div class="tile"><span>${esc(l)}</span><b class="num ${tone(v)}">${pct(v, Math.abs(v) < 10 ? 2 : 1)}</b></div>`).join('')}<span id="k-perf2" style="display:contents"></span></div></div>
      <div class="k-sec"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="b-lbl">${EN ? 'Technical levels' : 'Tekniska nivåer'}</span><span class="small faint">${EN ? 'facts, no signals' : 'fakta, inga signaler'}</span></div><div id="k-ma">${loading()}</div></div>
      <div class="k-sec"><span class="b-lbl">${EN ? 'Movements' : 'Rörelser'}</span><div id="k-mov">${loading()}</div></div>
      <div class="k-sec"><span class="b-lbl">${EN ? 'Pick a date' : 'Välj ett datum'}</span><label class="b-dl">${EN ? 'Date' : 'Datum'} <input type="date" id="k-date"></label><div id="k-dres"><p class="b-note">${EN ? `See the price then and what 10 000 ${esc(U)} would be worth now.` : `Se kursen då och vad 10 000 ${esc(U)} hade varit värt i dag.`}</p></div></div>
    </aside></div>`;
  let pts = null; let ind = null;
  const kv = (k, v, c) => `<div class="b-kv"><span>${k}</span><b class="num"${c ? ` style="color:${c}"` : ''}>${v}</b></div>`;
  // Tekniska nivåer i sidan räknas från dagliga stängningskurser
  get.px().then((d) => { if (!d?.punkter?.length) return; pts = d.punkter; ind = kInd(pts); const r = { ma50: bMA(pts, 50).at(-1), ma200: bMA(pts, 200).at(-1) };
    const first = bKey(pts[0][0]); const lastK = bKey(pts[pts.length - 1][0]); const di = panel.querySelector('#k-date'); if (di) { di.min = first; di.max = lastK; }
    const n = pts.length - 1; const last = s.kurs ?? pts[n][1];
    const rel = (v) => (v == null ? '' : ` <span class="faint">· ${EN ? 'price' : 'kursen'} ${bSign((last / v - 1) * 100)}</span>`);
    const ma = $('#k-ma'); if (ma && r) ma.innerHTML = kv('MA 20', ind.ma20[n] != null ? kr(ind.ma20[n]) + rel(ind.ma20[n]) : '–') + kv('MA 50' + tip('MA50'), r.ma50 != null ? kr(r.ma50) + rel(r.ma50) : '–', 'var(--b-ma50)') + kv('MA 200' + tip('MA200'), r.ma200 != null ? kr(r.ma200) + rel(r.ma200) : '–', 'var(--b-ma200)')
      + kv('Bollinger 20, 2', ind.bu[n] != null ? `${kr(ind.bl[n])} – ${kr(ind.bu[n])}` : '–', 'var(--b-blue)') + kv('RSI 14', ind.rsi[n] != null ? `${nf(ind.rsi[n], 0)} <span class="faint">· ${ind.rsi[n] > 70 ? (EN ? 'above 70' : 'över 70') : ind.rsi[n] < 30 ? (EN ? 'below 30' : 'under 30') : (EN ? 'between 30 and 70' : 'mellan 30 och 70')}</span>` : '–')
      + kv('MACD', `${bn(ind.macd[n], 2)} <span class="faint">· signal ${bn(ind.sig[n], 2)}</span>`);
  });
  mountKChart(panel.querySelector('#k-pro'), ctx, 'pro');
  get.stats().then((stt) => { const el = $('#k-mov'); if (!el) return;
    el.innerHTML = kv(EN ? 'Volatility 30 days' : 'Volatilitet 30 dagar', stt?.vol30 != null ? bPct(stt.vol30) : '–') + kv(EN ? 'Volatility 1 year' : 'Volatilitet 1 år', stt?.vol1 != null ? bPct(stt.vol1) : '–') + kv('Beta', s.beta != null ? bn(s.beta, 2) : '–')
      + kv(EN ? 'Best day, 1 year' : 'Bästa dag, 1 år', stt?.best ? pct(stt.best.v, 1) : '–', 'var(--up)') + kv(EN ? 'Worst day, 1 year' : 'Sämsta dag, 1 år', stt?.worst ? pct(stt.worst.v, 1) : '–', 'var(--down)') + kv(EN ? 'Up days, 1 year' : 'Uppdagar, 1 år', stt?.upDays != null ? nf(stt.upDays, 0) + ' %' : '–'); });
  // Kursen i huvudet: dagens kurser om de finns
  get.today().then((t) => { const el = $('#k-kurs'); if (!el) return; const now = t?.kurs ?? s.kurs; const prev = t?.prevClose ?? null; const r52 = b52(s);
    el.innerHTML = kv(EN ? 'Last' : 'Senast', now != null ? `${kr(now)} ${esc(U)}` : '–') + kv(EN ? 'Previous close' : 'Föregående stängning', prev != null ? kr(prev) : '–') + (prev && now != null ? kv(EN ? 'Change' : 'Förändring', `${now - prev >= 0 ? '+' : '−'}${kr(Math.abs(now - prev))} (${pct((now / prev - 1) * 100)})`, `var(--${tone(now - prev)})`) : '')
      + (r52 ? `<div class="small muted" style="margin-top:8px">52 ${EN ? 'weeks' : 'veckor'}</div>${b2Rng(r52.lo, r52.h, now)}` : ''); }).catch(() => {});
  // Tre och fem år räknas från fem års kurser om de inte redan finns
  get.px().then((d) => { const el = $('#k-perf2'); if (!el || !d?.punkter?.length) return; const P = d.punkter; const tN = P[P.length - 1][0]; const last = P[P.length - 1][1];
    const at = (sec) => { let v = null; for (const p of P) { if (p[0] <= sec) v = p[1]; else break; } return v; };
    const have = new Set((s.perf || []).map((x) => x[0])); const add = [];
    for (const [k, y] of [['3 år', 3], ['5 år', 5]]) { if (have.has(k)) continue; const v0 = at(tN - y * 365.25 * 86400); if (v0 && P[0][0] <= tN - (y * 365 - 10) * 86400 && !bJump(P, tN - y * 365 * 86400, tN)) add.push([EN ? `${y} years` : k, (last / v0 - 1) * 100]); }
    el.innerHTML = add.map(([l, v]) => `<div class="tile"><span>${esc(l)}</span><b class="num ${tone(v)}">${pct(v, 1)}</b></div>`).join(''); });
  panel.querySelector('#k-date').addEventListener('change', (e) => {
    const box = $('#k-dres'); const v = e.target.value; if (!pts || !v) return;
    let k = -1; for (let i = pts.length - 1; i >= 0; i--) if (bKey(pts[i][0]) <= v) { k = i; break; }
    if (k < 0) { box.innerHTML = `<p class="b-note">Vi har kurser från ${esc(bDate(bKey(pts[0][0])))}. Välj ett senare datum.</p>`; return; }
    const p0 = pts[k][1]; const p1 = pts[pts.length - 1][1]; const ch = (p1 / p0 - 1) * 100; const same = bKey(pts[k][0]) === v;
    box.innerHTML = `<div class="b-kv"><span>Stängning ${esc(bDate(bKey(pts[k][0])))}${same ? '' : ` <span class="faint">(${EN ? 'closest trading day before' : 'närmaste börsdag före'})</span>`}</span><b class="num">${kr(p0)} ${esc(U)}</b></div>
      <div class="b-kv"><span>Sedan dess</span><b class="num ${tone(ch)}">${pct(ch)}</b></div>
      <div class="b-kv"><span>10 000 ${esc(U)} då är värt i dag</span><b class="num ${tone(ch)}">${nf(10000 * p1 / p0, 0)} ${esc(U)}</b></div>
      <p class="b-src">Räknat på kursen, utan utdelningar och avgifter. Historik säger inget om framtiden.</p>`;
  });
}

/* ---------- Dagen ---------- */
function bDagen(panel, ctx) {
  const { s, get, st, idxName } = ctx;
  const today = isoDay(Date.now());
  const minDay = isoDay(Date.now() - 58 * 864e5);
  panel.innerHTML = `<div class="b-grid">
    ${bCard('c12 b-daynav', `<button type="button" class="b-ib" data-dstep="-1" aria-label="Föregående börsdag">‹</button><label class="sr-only" for="b-day">Välj dag</label><input type="date" id="b-day" min="${minDay}" max="${today}" value="${esc(st.day || today)}"><button type="button" class="b-ib" data-dstep="1" aria-label="Nästa dag">›</button><button type="button" class="btn small" data-dtoday>I dag</button><span class="small muted">Kurser var femte minut finns för de senaste 60 dagarna.</span>`)}
    ${bCard('c8', `<div class="b-ch">${bLabel('Kursen under dagen')}<span class="small num" id="d-chg"></span></div><div id="d-chart">${loading('Hämtar dagens kurser …')}</div>`)}
    ${bCard('c4', `${bLabel('Dagen i siffror')}<div id="d-kv">${loading()}</div>`)}
    ${bCard('c12', `${bLabel('Nyheter den dagen')}<div id="d-news">${loading('Hämtar nyheter …')}</div>`)}
  </div>`;
  const load = async () => {
    let day = st.day || today; let isToday = day === today;
    const [d, px, ix] = await Promise.all([isToday ? get.today() : api(`/api/chart?s=${encodeURIComponent(ctx.sym)}&dag=${day}`, 30 * 60e3), get.px(), get.idx()]);
    const box = $('#d-chart'); if (!box) return;
    const daily = px?.punkter || []; const iDaily = ix?.punkter || [];
    let pts = (d?.punkter || []).filter((p) => bKey(p[0]) === day);
    // Har börsen inte öppnat än i dag visas den senaste handelsdagen (till exempel USA på förmiddagen)
    if (isToday && !pts.length && d?.punkter?.length && !st.day) { day = bKey(d.punkter[d.punkter.length - 1][0]); pts = d.punkter.filter((p) => bKey(p[0]) === day); $('#b-day').value = day; }
    const live = isToday && day === today;
    const di = daily.findIndex((p) => bKey(p[0]) === day);
    const prev = isToday && d?.prevClose != null ? d.prevClose : di > 0 ? daily[di - 1][1] : null;
    isToday = live;
    if (!pts.length) {
      const why = d?.error ? errText(d) : new Date(day + 'T12:00:00').getDay() % 6 === 0 ? 'Börsen var stängd den dagen (helg).' : 'Det finns inga kurser för den dagen. Börsen kan ha varit stängd.';
      box.innerHTML = `<p class="b-note">${esc(why)}</p>`; $('#d-kv').innerHTML = '<p class="b-note">Inget att visa för dagen.</p>'; $('#d-chg').textContent = ''; $('#d-news').innerHTML = '<p class="b-note">Inga kurser den dagen.</p>'; return;
    }
    const close = isToday ? (s.kurs ?? pts[pts.length - 1][1]) : di >= 0 ? daily[di][1] : pts[pts.length - 1][1];
    const ch = prev ? (close / prev - 1) * 100 : null;
    const vs = pts.map((p) => p[1]).concat(prev ? [prev] : []); let lo = Math.min(...vs); let hi = Math.max(...vs); const pad = (hi - lo) * 0.1 || 0.5; lo -= pad; hi += pad;
    const t0 = pts[0][0]; const t1 = Math.max(pts[pts.length - 1][0], t0 + 3600); const W = 1000; const H = 260;
    const X = (t) => ((t - t0) / (t1 - t0)) * W; const Y = (v) => (1 - (v - lo) / (hi - lo)) * H;
    const col = ch == null || ch >= 0 ? 'var(--up)' : 'var(--down)';
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    box.innerHTML = `<div class="b-chart" style="--h:${H}px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Kursen under dagen">${prev ? `<line x1="0" x2="${W}" y1="${Y(prev).toFixed(1)}" y2="${Y(prev).toFixed(1)}" stroke="var(--muted)" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>` : ''}<path d="${path}L${X(pts[pts.length - 1][0]).toFixed(1)},${H}L0,${H}Z" fill="${col}" fill-opacity="0.1"/><path d="${path}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span class="b-yl top num">${kr(Math.max(...pts.map((p) => p[1])))}</span><span class="b-yl bot num">${kr(Math.min(...pts.map((p) => p[1])))}</span></div><div class="b-xt num"><span>${esc(clock(new Date(t0 * 1000).toISOString()))}</span><span>${esc(clock(new Date(pts[pts.length - 1][0] * 1000).toISOString()))}</span></div>`;
    const c = $('#d-chg'); c.textContent = ch == null ? '' : `${pct(ch)} · ${bDate(day)}`; c.className = 'small num ' + tone(ch);
    const ii = iDaily.findIndex((p) => bKey(p[0]) === day);
    const ich = ii > 0 ? (iDaily[ii][1] / iDaily[ii - 1][1] - 1) * 100 : null;
    const own = getPort().filter((h) => h.sym === ctx.sym).reduce((a, h) => a + h.antal, 0);
    $('#d-kv').innerHTML = `
      <div class="b-kv"><span>Förändring</span><b class="num ${tone(ch)}">${ch == null ? '<span class="faint">Saknas</span>' : pct(ch)}</b></div>
      <div class="b-kv"><span>${isToday && di < 0 ? 'Senaste kurs' : 'Stängning'}</span><b class="num">${kr(close)} ${esc(cur(s.valuta))}</b></div>
      <div class="b-kv"><span>Föregående stängning</span><b class="num">${prev ? kr(prev) : '<span class="faint">Saknas</span>'}</b></div>
      <div class="b-kv"><span>Högst under dagen</span><b class="num">${kr(Math.max(...pts.map((p) => p[1])))}</b></div>
      <div class="b-kv"><span>Lägst under dagen</span><b class="num">${kr(Math.min(...pts.map((p) => p[1])))}</b></div>
      <div class="b-kv"><span>${esc(idxName)} samma dag</span><b class="num ${tone(ich)}">${ich == null ? '<span class="faint">Saknas</span>' : pct(ich)}</b></div>
      ${own > 0 && ch != null && prev ? `<div class="b-kv b-own"><span>Ditt innehav, ${esc(nfAntal(own))} st</span><b class="num ${tone(ch)}">${pmSign(own * (close - prev))}${nf(Math.abs(own * (close - prev)), 0)} ${esc(cur(s.valuta))}</b></div>` : ''}
      <p class="b-src">Högst och lägst räknas från kurser var femte minut.</p>`;
    const n = await get.news(); const nb = $('#d-news'); if (!nb) return;
    const items = (n?.items || []).map((x) => prepNews(x, null, ctx.sym)).filter((x) => x.datum && isoDay(x.datum) === day);
    nb.innerHTML = items.length ? items.map((it) => `<div class="row-link" style="align-items:flex-start"><span class="small muted num" style="width:60px;flex:none">${esc(clock(it.datum))}</span><span class="grow"><span style="display:block;font-weight:500">${newsTitle(it)}</span><span class="small muted src">${flag(it.land)}${esc(it.kalla)}</span></span></div>`).join('') : `<p class="b-note">${n?.error ? esc(errText(n)) : 'Inga nyheter om bolaget den dagen i vårt nyhetsflöde (det sträcker sig två veckor bakåt).'}</p>`;
  };
  const set = (v) => { st.day = v; $('#b-day').value = v; load(); };
  panel.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dstep]');
    if (b) {
      const px = (await get.px())?.punkter || []; const cur0 = st.day || today; const dir = Number(b.dataset.dstep);
      const days = px.map((p) => bKey(p[0])); let nx = null;
      if (dir < 0) { for (let i = days.length - 1; i >= 0; i--) if (days[i] < cur0) { nx = days[i]; break; } } else nx = days.find((x) => x > cur0) || (cur0 < today ? today : null);
      if (nx && nx >= minDay) set(nx); return;
    }
    if (e.target.closest('[data-dtoday]')) set(today);
  });
  panel.querySelector('#b-day').addEventListener('change', (e) => { if (e.target.value) set(e.target.value); });
  load();
}

/* ---------- Riskanalys ---------- */
// Rubriken för Om-fliken beror på vad det är
const omLbl = (s) => (s.typ === 'Index' ? 'Om indexet' : s.typ === 'Krypto' ? 'Om kryptovalutan' : /^(ETP|Certifikat)/.test(s.typ || '') ? 'Om produkten' : 'Om fonden');
const B_RULES = {
  'Tillgångsslag': 'Kryptovalutor är alltid Hög här. Riskkollen blir då minst 8 av 10, och minst 6 av 10 för stablecoins.',
  'Kurssvängningar': 'Beta under 0,8 ger Låg, 0,8–1,3 Medel, över 1,3 Hög. Ligger årets högsta kurs mer än 60 % över den lägsta blir det minst Medel, och mer än 100 % ger Hög.',
  'Skulder': 'Skuld delat med eget kapital. Under 0,5 Låg, 0,5–1,5 Medel, över 1,5 Hög.',
  'Värdering': 'P/E under 20 Låg, 20–35 Medel, över 35 Hög. Ingen vinst räknas som Hög.',
  'Lönsamhet': 'Vinstmarginal över 8 % Låg, 0–8 % Medel, förlust Hög.',
  'Handel': 'Omsättning per dag över 50 miljoner Låg, 5–50 miljoner Medel, under 5 miljoner Hög.',
  'Storlek': 'Börsvärde över 10 miljarder Låg, 1–10 miljarder Medel, under 1 miljard Hög.',
  'Blankning': 'Andel blankade aktier enligt Finansinspektionen. Under 2 % Låg, 2–5 % Medel, över 5 % Hög.'
};
// Skalan för varje del av riskkollen: fyra hållpunkter från lägst till högst risk.
// De två i mitten är gränserna mellan Låg, Medel och Hög, samma som i B_RULES.
const B_SCALE = {
  'Kurssvängningar': { a: [0, 0.8, 1.3, 2.2], f: (v) => bn(v, 2), b: (v) => bn(v, 1) },
  'Skulder': { a: [0, 0.5, 1.5, 3], f: (v) => bn(v, 2), b: (v) => bn(v, 1) },
  'Värdering': { a: [0, 20, 35, 70], f: (v) => bn(v, 1), b: (v) => bn(v, 0) },
  'Lönsamhet': { a: [25, 8, 0, -20], f: (v) => `${bn(v, 1)} ${EN ? 'pp' : 'p.e.'}`, b: (v) => `${bn(v, 0)} %` },
  'Handel': { a: [5e9, 50e6, 5e6, 0.5e6], log: true, money: true },
  'Storlek': { a: [1000e9, 10e9, 1e9, 0.1e9], log: true, money: true },
  'Blankning': { a: [0, 2, 5, 10], f: (v) => `${bn(v, 2)} ${EN ? 'pp' : 'p.e.'}`, b: (v) => `${bn(v, 0)} %` }
};
// Var på skalan 0–1 värdet ligger. Varje nivå tar en tredjedel.
function bPos(raw, c) {
  const tr = c.log ? (x) => Math.log10(Math.max(x, 1)) : (x) => x;
  const dir = c.a[3] > c.a[0] ? 1 : -1; const U = c.a.map((x) => tr(x) * dir); const u = tr(raw) * dir;
  if (u <= U[0]) return 0; if (u >= U[3]) return 1;
  for (let i = 0; i < 3; i++) if (u < U[i + 1]) return (i + (u - U[i]) / (U[i + 1] - U[i])) / 3;
  return 1;
}
const bMeter = (pos) => `<span class="r-meter" aria-hidden="true"><i style="left:${(pos * 100).toFixed(1)}%"></i></span>`;
// Nivåer för finansiell styrka: [gräns Låg/Medel, gräns Medel/Hög], hi = högre är bättre
const B_FIN = {
  de: { n: 'Skuld / EK', k: 'Skuld / eget kapital', lim: [0.5, 1.5], f: (v) => bn(v, 2), rule: 'Under 0,5 Låg, 0,5–1,5 Medel, över 1,5 Hög.' },
  sol: { n: 'Soliditet', k: 'Soliditet', lim: [40, 20], hi: true, f: (v) => bPct(v), rule: 'Över 40 % Låg, 20–40 % Medel, under 20 % Hög.' },
  nd: { n: 'Nettoskuld / EBITDA', k: 'Nettoskuld / EBITDA', lim: [1.5, 3], f: (v) => (v < 0 ? (EN ? 'Net cash' : 'Nettokassa') : bn(v, 1) + ' ggr'), rule: 'Under 1,5 ggr eller nettokassa Låg, 1,5–3 Medel, över 3 Hög.' },
  cov: { n: 'Räntetäckning', k: 'Räntetäckning', lim: [5, 2], hi: true, f: (v) => bn(v, 1) + ' ggr', rule: 'Över 5 ggr Låg, 2–5 Medel, under 2 Hög.' },
  bl: { n: 'Balanslikviditet', k: 'Balanslikviditet', lim: [1.5, 1], hi: true, f: (v) => bn(v, 2), rule: 'Över 1,5 Låg, 1–1,5 Medel, under 1 Hög.' },
  pay: { n: 'Vinst mot utdelning', k: 'Vinst mot utdelning', lim: [1.5, 1], hi: true, f: (v) => bn(v, 1) + ' ggr', rule: 'Över 1,5 ggr Låg, 1–1,5 Medel, under 1 Hög.' }
};
const bFinLvl = (v, c) => (c.hi ? (v >= c.lim[0] ? 1 : v >= c.lim[1] ? 2 : 3) : (v < c.lim[0] ? 1 : v <= c.lim[1] ? 2 : 3));
const bFinVal = {
  de: (b) => bRatio(b.skuld, b.ek),
  sol: (b) => { const r = bRatio(b.ek, b.tillg); return r == null ? null : r * 100; },
  nd: (b, f) => (b.skuld != null && b.kassa != null && f.ebitda > 0 ? (b.skuld - b.kassa) / f.ebitda : null),
  cov: (b, f) => (f.rorelse != null && f.ranta > 0 ? f.rorelse / f.ranta : null),
  bl: (b) => bRatio(b.omsTillg, b.kortSkuld),
  pay: (b, f) => (f.netto != null && f.utd ? f.netto / Math.abs(f.utd) : null)
};

/* ---------- Riskkoll (prototyp v6): översikt som instrumentpanel ----------
   Totalbetyg med bolagsrisk och kursrisk, närmast en förändring, kursen mot index i kronor och tre saker att veta.
   Under panelen ligger fördjupningen (den tidigare riskanalysen). */
const R6_B = ['Skulder', 'Lönsamhet', 'Värdering', 'Storlek'];
const R6_K = ['Kurssvängningar', 'Handel', 'Blankning'];
const R6_IC = { Skulder: 'build', Lönsamhet: 'chart', Värdering: 'scale', Storlek: 'build', Kurssvängningar: 'line', Handel: 'bars', Blankning: 'arrow' };
// Samma uträkning som riskkollen på servern (netlify/lib/risk.mjs)
const r6Score = (ls) => { if (!ls.length) return null; const m = ls.reduce((a, c) => a + c, 0) / ls.length; let p = Math.round(((m - 1) / 2) * 9 + 1); if (ls.includes(3)) p = Math.max(p, 4); return p; };
function bRiskParts(s) {
  const f = s.faktorer || [];
  const rows = f.map(([n, l, v, t, raw]) => { const c = B_SCALE[n]; const ok = c && raw != null && Number.isFinite(raw);
    const pos = ok ? bPos(raw, c) : (l - 0.5) / 3; const same = ok && (pos < 1 / 3 - 1e-9 ? 1 : pos <= 2 / 3 + 1e-9 ? 2 : 3) === l;
    const vs = !ok ? String(v).split(' · ')[0] : n === 'Skulder' && raw >= 0 ? `${EN ? 'Debt/equity' : 'Skuld/EK'} ${bn(raw, 2)}` : n === 'Handel' ? `${mny(raw, 'SEK')} ${EN ? 'a day' : 'per dag'}` : n === 'Blankning' ? (raw > 0 ? `${bn(raw, 2)} % ${EN ? 'shorted' : 'blankat'}` : (EN ? 'None reported' : 'Ingen anmäld')) : n === 'Storlek' ? mny(raw, 'SEK') : String(v).split(' · ')[0];
    return { n, l, v: vs, t, raw, c, pos: same || !ok ? pos : (l - 0.5) / 3, same }; });
  // Närmast en ändring: den gräns som ligger närmast, uppåt eller nedåt
  const near = rows.filter((r) => r.same).map((r) => {
    const up = r.l < 3 ? r.l / 3 - r.pos : 9; const dn = r.l > 1 ? r.pos - (r.l - 1) / 3 : 9; const toUp = up <= dn; const dist = Math.min(up, dn); if (dist > 1) return null;
    const lim = r.c.a[toUp ? r.l : r.l - 1]; const asc = r.c.a[3] > r.c.a[0]; const over = toUp === asc;
    const fm = (x) => (r.c.money ? mny(x, 'SEK') : (r.c.b || r.c.f)(x));
    return { n: r.n, v: r.v, toUp, dist, w: Math.max(4, (1 - dist / (1 / 3)) * 100), rule: `${EN ? ['', 'Low', 'Medium', 'High'][toUp ? r.l + 1 : r.l - 1] : LV[toUp ? r.l + 1 : r.l - 1].t} ${over ? (EN ? 'above' : 'över') : (EN ? 'below' : 'under')} ${fm(lim)}`, left: `${r.c.money ? mny(Math.abs(r.raw - lim), 'SEK') : r.c.f(Math.abs(r.raw - lim))} ${EN ? 'left' : 'kvar'}` };
  }).filter(Boolean).sort((a, b) => a.dist - b.dist);
  return { rows, near };
}
function r6Gauge(p) {
  const r = 62, cx = 75, cy = 72; const A = (t) => [cx + r * Math.cos(Math.PI * (1 - t)), cy - r * Math.sin(Math.PI * (1 - t))];
  const arc = (t0, t1, c, o) => { const [x0, y0] = A(t0); const [x1, y1] = A(t1); return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${c}" stroke-width="11" opacity="${o}"/>`; };
  const l = lvlOf(p); const t = p == null ? null : (p - 0.5) / 10; const dot = t == null ? '' : (() => { const [x, y] = A(t); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5" fill="#0B0D11" stroke="#fff" stroke-width="3"/>`; })();
  return `<div class="r6-gauge"><svg viewBox="0 0 150 84" width="170" height="96" aria-hidden="true">${arc(0, 0.296, 'var(--up)', l === 1 ? 0.95 : 0.35)}${arc(0.304, 0.596, 'var(--warn)', l === 2 ? 0.95 : 0.35)}${arc(0.604, 1, 'var(--down)', l === 3 ? 0.95 : 0.35)}${dot}</svg>
    <div class="r6-gv"><b class="num">${p ?? '–'}</b><span>/10</span></div><div class="r6-gl"><span>${EN ? 'Low' : 'Låg'}</span><span>${EN ? 'High' : 'Hög'}</span></div></div>`;
}
const r6Tag = (l, t) => `<span class="r6-tag" style="--c:var(--${LV[l].c})"><i></i>${esc(t)}</span>`;
function bRisk(panel, ctx) {
  panel.innerHTML = `<div id="r6"></div><section class="r6-deep"><div class="r6-deeph"><h2>${EN ? 'In depth' : 'Fördjupning'}</h2><span class="small muted">${EN ? 'All the measures behind the risk check' : 'Alla mått bakom riskkollen'}</span></div><div id="r-old"></div></section>`;
  bRiskOld($('#r-old'), ctx);
  bRisk6($('#r6'), ctx);
  if (ctx.isEq) bChecks($('#r6'), ctx);
}

// Alla kontroller bakom riskkollen, med siffran och gränsen bredvid, plus Piotroski F och Altman Z
function bChecks(after, ctx) {
  if (!after) return; const { s, get, se } = ctx;
  const box = document.createElement('section'); box.className = 'ck-wrap'; after.after(box);
  box.innerHTML = `<div class="ck-head"><h2>${EN ? 'Every check, one by one' : 'Varje kontroll för sig'}</h2><span class="small muted">${EN ? 'The figure, the limit and what it means. Click a row for how it is calculated.' : 'Siffran, gränsen och vad den betyder. Klicka på en rad för att se hur den räknas.'}</span></div><div class="ck-grid">${loading()}</div>`;
  const bransch = [s.bransch, s.sektor, (s.fakta || []).find((x) => x[0] === 'Bransch' || x[0] === 'Sektor')?.[1]].filter(Boolean).join(' ');
  const finans = /finans|bank|försäkr|financial/i.test(bransch);
  Promise.all([get.rep().catch(() => null), get.stats().catch(() => null), get.px().catch(() => null), get.insyn().catch(() => null), get.blank().catch(() => null)]).then(([rep0, stt, px, ins, bl]) => {
    if (!box.isConnected) return;
    const rep = rep0?.ar?.length ? rep0 : null; const ar = rep?.ar || []; const a1 = ar[ar.length - 1], a0 = ar[ar.length - 2]; const t = rep?.ttm || a1 || {}; const RU = cur(rep?.valuta || s.valuta);
    const na = (v) => v == null || !Number.isFinite(v);
    const row = (st, title, val, why, how) => ({ st, title, val, why, how });
    // Bolagets styrka
    const B = [];
    if (!rep) B.push(row('na', EN ? 'Reports' : 'Rapporter', EN ? 'Missing' : 'Saknas', EN ? 'The source has no report figures for this security.' : 'Källan har inga rapportsiffror för värdepappret.', ''));
    else {
      const de = t.ek > 0 && !na(t.skuld) ? t.skuld / t.ek : null;
      B.push(t.ek != null && t.ek <= 0 ? row('bad', EN ? 'Low debt' : 'Låga skulder', EN ? 'Negative equity' : 'Negativt eget kapital', EN ? 'The company owes more than it owns.' : 'Bolaget har mer skulder än tillgångar.', '')
        : de == null ? row('na', EN ? 'Low debt' : 'Låga skulder', EN ? 'Missing' : 'Saknas', EN ? 'Debt or equity is missing in the source.' : 'Skulder eller eget kapital saknas i källan.', '')
        : row(de < 0.5 ? 'ok' : de < 1 ? 'warn' : 'bad', EN ? 'Low debt' : 'Låga skulder', bn(de, 2), EN ? `Loans are ${nf(de * 100, 0)} % of the owners' equity. Below 0.5 is low, above 1 is high.` : `Lånen är ${nf(de * 100, 0)} % av ägarnas kapital. Under 0,5 är lågt, över 1 är högt.`, EN ? 'Interest-bearing debt divided by equity, latest quarter.' : 'Räntebärande skulder delat med eget kapital, senaste kvartalet.'));
      const yi = [...ar].reverse().find((a) => a.rorelse != null && a.ranta > 0); const ic = yi ? yi.rorelse / yi.ranta : null;
      B.push(ic == null ? row(t.skuld === 0 ? 'ok' : 'na', EN ? 'Interest covered' : 'Räntorna täcks', t.skuld === 0 ? (EN ? 'No debt' : 'Inga lån') : (EN ? 'Missing' : 'Saknas'), EN ? 'Interest costs are missing in the source.' : 'Räntekostnaderna saknas i källan.', '')
        : row(ic >= 5 ? 'ok' : ic >= 2 ? 'warn' : 'bad', EN ? 'Interest covered' : 'Räntorna täcks', `${nf(ic, ic < 10 ? 1 : 0)} ×`, EN ? `The operating profit ${String(yi.datum).slice(0, 4)} covers interest ${nf(ic, 0)} times. 5 times or more is good, below 2 is a warning.` : `Rörelseresultatet ${String(yi.datum).slice(0, 4)} räcker till räntorna ${nf(ic, 0)} gånger. 5 gånger eller mer är bra, under 2 är en varning.`, EN ? 'Operating profit divided by interest expense.' : 'Rörelseresultat delat med räntekostnader.'));
      const fy = ar.filter((a) => a.fcf != null); const pos = fy.filter((a) => a.fcf > 0).length;
      B.push(!fy.length ? row('na', EN ? 'Positive free cash flow' : 'Positivt fritt kassaflöde', EN ? 'Missing' : 'Saknas', '', '') : row(pos === fy.length ? 'ok' : pos >= fy.length - 1 ? 'warn' : 'bad', EN ? 'Positive free cash flow' : 'Positivt fritt kassaflöde', `${pos} ${EN ? 'of' : 'av'} ${fy.length} ${EN ? 'years' : 'år'}`, EN ? `Brought in more cash than it invested in ${pos} of the years ${String(fy[0].datum).slice(0, 4)}–${String(fy[fy.length - 1].datum).slice(0, 4)}.` : `Bolaget drog in mer pengar än det investerade ${pos} av åren ${String(fy[0].datum).slice(0, 4)}–${String(fy[fy.length - 1].datum).slice(0, 4)}.`, EN ? 'Cash flow from operations minus investments.' : 'Kassaflöde från verksamheten minus investeringar.'));
      const ud = a1 && a1.utd != null ? -a1.utd : null;
      B.push(!ud ? row('na', EN ? 'Dividend covered' : 'Utdelningen täcks', EN ? 'No dividend' : 'Ingen utdelning', EN ? `No dividend was paid in ${String(a1?.datum || '').slice(0, 4)} according to the cash flow statement.` : `Ingen utdelning betalades ${String(a1?.datum || '').slice(0, 4)} enligt kassaflödet.`, '')
        : a1.fcf > 0 ? (() => { const p = (ud / a1.fcf) * 100; return row(p <= 80 ? 'ok' : p <= 100 ? 'warn' : 'bad', EN ? 'Dividend covered' : 'Utdelningen täcks', `${nf(p, 0)} %`, EN ? `Dividends ${String(a1.datum).slice(0, 4)} were ${nf(p, 0)} % of free cash flow. Above 100 % means paying out more than comes in.` : `Utdelningen ${String(a1.datum).slice(0, 4)} var ${nf(p, 0)} % av det fria kassaflödet. Över 100 % betyder att bolaget delar ut mer än det drar in.`, EN ? 'Dividends paid divided by free cash flow.' : 'Utbetald utdelning delat med fritt kassaflöde.'); })()
        : row('bad', EN ? 'Dividend covered' : 'Utdelningen täcks', EN ? 'Not covered' : 'Täcks inte', EN ? 'Dividends were paid while free cash flow was negative.' : 'Utdelning betalades trots negativt fritt kassaflöde.', ''));
      if (!finans) { const cr = t.omsTillg != null && t.kortSkuld > 0 ? t.omsTillg / t.kortSkuld : null;
        B.push(cr == null ? row('na', EN ? 'Can pay short-term debt' : 'Kan betala kortfristiga skulder', EN ? 'Missing' : 'Saknas', '', '') : row(cr >= 1.2 ? 'ok' : cr >= 1 ? 'warn' : 'bad', EN ? 'Can pay short-term debt' : 'Kan betala kortfristiga skulder', bn(cr, 2), EN ? `Current assets are ${bn(cr, 2)} times short-term liabilities. Below 1 is a warning.` : `Omsättningstillgångarna är ${bn(cr, 2)} gånger de kortfristiga skulderna. Under 1 är en varning.`, EN ? 'Current assets divided by current liabilities, latest quarter.' : 'Omsättningstillgångar delat med kortfristiga skulder, senaste kvartalet.')); }
      const eg = a0?.eps > 0 && a1?.eps != null ? (a1.eps / a0.eps - 1) * 100 : null;
      B.push(eg == null ? row('na', EN ? 'Earnings growing' : 'Vinsten växer', EN ? 'Missing' : 'Saknas', '', '') : row(eg >= 0 ? 'ok' : eg > -15 ? 'warn' : 'bad', EN ? 'Earnings growing' : 'Vinsten växer', pct(eg, 0), EN ? `Earnings per share went from ${bn(a0.eps, 2)} to ${bn(a1.eps, 2)} ${RU} between ${String(a0.datum).slice(0, 4)} and ${String(a1.datum).slice(0, 4)}.` : `Vinst per aktie gick från ${bn(a0.eps, 2)} till ${bn(a1.eps, 2)} ${RU} mellan ${String(a0.datum).slice(0, 4)} och ${String(a1.datum).slice(0, 4)}.`, EN ? 'Change in earnings per share, last two full years.' : 'Förändring i vinst per aktie, de två senaste helåren.'));
    }
    // Hur aktien rör sig
    const K = [];
    if (s.beta != null) K.push(row(s.beta < 1 ? 'ok' : s.beta <= 1.3 ? 'warn' : 'bad', EN ? 'Moves less than the market' : 'Svänger mindre än börsen', `Beta ${bn(s.beta, 2)}`, EN ? `When the market moved 1 %, the stock moved ${bn(s.beta, 2)} % on average.` : `När börsen rört sig 1 % har aktien i snitt rört sig ${bn(s.beta, 2)} %.`, EN ? 'Beta from Yahoo Finance, 5 years of monthly prices.' : 'Beta från Yahoo Finance, fem år med månadskurser.'));
    const P = px?.punkter || [];
    if (P.length > 30) { const tN = P[P.length - 1][0]; const y1 = P.filter((x) => x[0] >= tN - 365 * 86400); let pk = y1[0][1], pkT = y1[0][0], dd = 0, a = null, b = null; for (const [tt, c] of y1) { if (c > pk) { pk = c; pkT = tt; } const d = c / pk - 1; if (d < dd) { dd = d; a = pkT; b = tt; } }
      const D = (x) => bDate(bKey(x)); K.push(row(dd > -0.15 ? 'ok' : dd > -0.3 ? 'warn' : 'bad', EN ? 'Biggest fall, last year' : 'Största fallet senaste året', pct(dd * 100, 1), a ? (EN ? `From ${D(a)} to ${D(b)}. Above 30 % counts as large.` : `Från ${D(a)} till ${D(b)}. Mer än 30 % räknas som stort.`) : '', EN ? 'Largest drop from a high to a later low, daily closes.' : 'Största fallet från en topp till en senare botten, stängningskurser.')); }
    if (stt?.worst) K.push(row(stt.worst.v > -5 ? 'ok' : stt.worst.v > -10 ? 'warn' : 'bad', EN ? 'Worst day, last year' : 'Sämsta dagen senaste året', pct(stt.worst.v, 1), `${bDate(bKey(stt.worst.t))}. ${EN ? 'More than 5 % in a day counts as large.' : 'Mer än 5 % på en dag räknas som stort.'}`, ''));
    if (se) { if (bl && !bl.error) { const v = bl.bolag?.summa || 0; K.push(row(v < 2 ? 'ok' : v < 5 ? 'warn' : 'bad', EN ? 'Low short selling' : 'Låg blankning', pc(v), bl.bolag ? (EN ? `${bl.bolag.positioner.length} investors have reported short positions to Finansinspektionen. Above 5 % is high.` : `${bl.bolag.positioner.length} aktörer har anmält blankning till Finansinspektionen. Över 5 % räknas som högt.`) : (EN ? 'No reported position of 0.5 % or more.' : 'Ingen anmäld position på 0,5 % eller mer.'), '')); } }
    else if (bl?.kort?.andel != null) { const v = bl.kort.andel; K.push(row(v < 3 ? 'ok' : v < 10 ? 'warn' : 'bad', EN ? 'Low short interest' : 'Låg blankning', pc(v), EN ? 'Share of the free float that is shorted. Above 10 % is high.' : 'Andel av de fria aktierna som är blankade. Över 10 % räknas som högt.', '')); }
    if (ins && !ins.error && !ins.saknas && ins.kop) { const k = ins.kop.antal, sl = ins.salj.antal;
      K.push(!k && !sl ? row('na', EN ? 'Insiders buying shares' : 'Ledningen köper aktier', EN ? 'No trades' : 'Inga affärer', EN ? 'No reported purchases or sales of shares in 12 months.' : 'Inga anmälda köp eller försäljningar av aktier på 12 månader.', '')
        : row(k >= sl ? 'ok' : k ? 'warn' : 'bad', EN ? 'Insiders buying shares' : 'Ledningen köper aktier', `${k} ${EN ? 'buys' : 'köp'} · ${sl} ${EN ? 'sells' : 'sälj'}`, `${EN ? 'Purchases and sales of shares in 12 months.' : 'Köp och försäljningar av aktier på 12 månader.'}${ins.optioner?.antal ? (EN ? ` Options in programs (${ins.optioner.antal}) are not counted.` : ` Optioner i program (${ins.optioner.antal} st) räknas inte.`) : ''}`, '')); }
    // Piotroski F
    let pf = '';
    if (a1 && a0) { const roa = (a) => (a.netto != null && a.tillg ? a.netto / a.tillg : null); const lev = (a) => ((a.langSkuld ?? a.skuld) != null && a.tillg ? (a.langSkuld ?? a.skuld) / a.tillg : null);
      const crr = (a) => (a.omsTillg != null && a.kortSkuld ? a.omsTillg / a.kortSkuld : null); const gm = (a) => (a.brutto != null && a.oms > 0 && a.brutto <= a.oms ? a.brutto / a.oms : null); const at = (a) => (a.oms != null && a.tillg ? a.oms / a.tillg : null);
      const sh = (a) => a.aktierN ?? a.aktier ?? null;
      const tst = (v) => (v == null ? 'na' : v ? 'ok' : 'bad'); const cmp = (f, better) => { const x = f(a1), y = f(a0); return x == null || y == null ? null : better === 'up' ? x > y : x < y; };
      const items = [[EN ? 'Makes a profit' : 'Går med vinst', tst(a1.netto == null ? null : a1.netto > 0)], [EN ? 'Positive cash flow' : 'Positivt kassaflöde', tst(a1.kassaflode == null ? null : a1.kassaflode > 0)], [EN ? 'Better return than last year' : 'Bättre avkastning än i fjol', tst(cmp(roa, 'up'))],
        [EN ? 'Cash flow larger than profit' : 'Kassaflöde större än vinst', tst(a1.kassaflode == null || a1.netto == null ? null : a1.kassaflode > a1.netto)], [EN ? 'Less debt than last year' : 'Mindre skuld än i fjol', tst(cmp(lev, 'down'))], [EN ? 'Better ability to pay' : 'Bättre betalningsförmåga', tst(cmp(crr, 'up'))],
        [EN ? 'No new shares' : 'Inga nya aktier', tst(sh(a1) == null || sh(a0) == null ? null : sh(a1) <= sh(a0))], [EN ? 'Higher gross margin' : 'Högre bruttomarginal', tst(cmp(gm, 'up'))], [EN ? 'Sells more per asset' : 'Säljer mer per tillgång', tst(cmp(at, 'up'))]];
      const done = items.filter((x) => x[1] !== 'na'); const okN = done.filter((x) => x[1] === 'ok').length; const miss = items.length - done.length;
      pf = `<section class="b-card ck-card"><div class="ck-ch"><div><h3>${EN ? 'How healthy is the company?' : 'Hur sunt är bolaget?'} <span class="faint">Piotroski F</span></h3><span class="small muted">${EN ? `Nine questions about ${String(a1.datum).slice(0, 4)} compared with ${String(a0.datum).slice(0, 4)}.` : `Nio frågor om ${String(a1.datum).slice(0, 4)} jämfört med ${String(a0.datum).slice(0, 4)}. Ett etablerat mått från forskningen.`}</span></div><b class="ck-score num" style="color:var(--${okN >= done.length * 0.7 ? 'up' : okN >= done.length * 0.4 ? 'warn' : 'down'})">${okN} ${EN ? 'of' : 'av'} ${done.length}</b></div>
        <div class="ck-pf">${items.map(([tx, st]) => `<div class="ck-pi">${ckIcon(st)}<span>${esc(tx)}${st === 'na' ? ` · <span class="faint">${EN ? 'missing' : 'saknas'}</span>` : ''}</span></div>`).join('')}</div>
        ${miss ? `<p class="small faint" style="margin:0">${EN ? `${miss} of 9 questions are missing because the source lacks the figures. They are left out rather than guessed.` : `${miss} av 9 frågor saknas eftersom källan saknar siffrorna eller de inte går ihop. De räknas inte, i stället för att gissas.`}</p>` : ''}</section>`; }
    // Altman Z (versionen för alla branscher, med bokfört eget kapital)
    let az = '';
    if (rep) { const tl = t.skulder ?? (t.tillg != null && t.ek != null ? t.tillg - t.ek : null);
      const ok = !finans && t.tillg > 0 && t.omsTillg != null && t.kortSkuld != null && t.balVinst != null && t.rorelse != null && t.ek != null && tl > 0;
      const z = ok ? 6.56 * ((t.omsTillg - t.kortSkuld) / t.tillg) + 3.26 * (t.balVinst / t.tillg) + 6.72 * (t.rorelse / t.tillg) + 1.05 * (t.ek / tl) : null;
      const zone = z == null ? null : z < 1.1 ? ['down', EN ? 'Risk zone' : 'Riskzon'] : z < 2.6 ? ['warn', EN ? 'Grey zone' : 'Gråzon'] : ['up', EN ? 'Safe zone' : 'Säker zon'];
      const X = (v) => Math.max(0, Math.min(100, (v / 6) * 100));
      az = `<section class="b-card ck-card"><div class="ck-ch"><div><h3>${EN ? 'Risk of payment problems' : 'Risk för betalningsproblem'} <span class="faint">Altman Z</span></h3><span class="small muted">${EN ? 'Weighs four balance sheet figures. Below 1.1 is the risk zone, above 2.6 is safe.' : 'Väger ihop fyra tal från balansräkningen. Under 1,1 är riskzon, över 2,6 säker zon.'}</span></div>${z != null ? `<b class="ck-score num" style="color:var(--${zone[0]})">${bn(z, 1)}</b>` : ''}</div>
        ${z != null ? `<div class="ck-zbar"><span style="flex:1.1;background:var(--down)"></span><span style="flex:1.5;background:var(--warn)"></span><span style="flex:3.4;background:var(--up)"></span><b style="left:${X(z).toFixed(1)}%"></b></div><div class="ck-zl num"><span>0</span><span style="left:18.3%">1,1</span><span style="left:43.3%">2,6</span><span style="left:100%">6+</span></div><p class="small" style="margin:0"><b style="color:var(--${zone[0]})">${zone[1]}.</b> <span class="muted">${EN ? 'Version for all industries, with book equity.' : 'Versionen för alla branscher, med bokfört eget kapital. Räknat på senaste kvartalet.'}</span></p>`
        : `<p class="b-note">${finans ? (EN ? 'The measure does not fit banks and insurance companies.' : 'Måttet passar inte banker och försäkringsbolag.') : (EN ? 'Missing: the source lacks one of the balance sheet figures needed.' : 'Saknas: källan saknar någon av siffrorna från balansräkningen som behövs.')}</p>`}</section>`; }
    const list = (name, sub, rows) => { const done = rows.filter((r) => r.st !== 'na'); const okN = done.filter((r) => r.st === 'ok').length; const col = !done.length ? 'muted' : okN === done.length ? 'up' : okN >= done.length / 2 ? 'warn' : 'down';
      return `<section class="b-card ck-card"><div class="ck-ch"><div><h3>${name}</h3><span class="small muted">${sub}</span></div>${done.length ? `<b class="ck-score num" style="color:var(--${col})">${okN} ${EN ? 'of' : 'av'} ${done.length}</b>` : ''}</div>
        ${rows.map((r) => `<details class="ck-row"><summary>${ckIcon(r.st)}<span class="ck-t"><b>${esc(r.title)}</b><span>${esc(r.why)}</span></span><b class="num ck-v ${r.st}">${esc(r.val)}</b></summary>${r.how ? `<p class="small muted">${esc(r.how)}</p>` : ''}</details>`).join('')}</section>`; };
    box.querySelector('.ck-grid').innerHTML = list(EN ? "The company's strength" : 'Bolagets styrka', EN ? 'Debt, cash flow and earnings' : 'Skulder, kassaflöde och vinst', B) + list(EN ? 'How the stock moves' : 'Hur aktien rör sig', EN ? 'Price, short selling and insiders' : 'Kursen, blankning och ledningen', K) + pf + az;
  });
}
const ckIcon = (st) => `<span class="ck-i ${st}" aria-label="${st === 'ok' ? (EN ? 'passed' : 'klarad') : st === 'warn' ? (EN ? 'warning' : 'varning') : st === 'bad' ? (EN ? 'not passed' : 'inte klarad') : (EN ? 'missing' : 'saknas')}"></span>`;
function bRisk6(box, ctx) {
  const { s, get, idxName, se } = ctx;
  const { rows, near } = bRiskParts(s);
  const lv = Object.fromEntries(rows.map((r) => [r.n, r.l]));
  const gB = R6_B.filter((n) => lv[n]); const gK = R6_K.filter((n) => lv[n]);
  const sB = r6Score(gB.map((n) => lv[n])); const sK = r6Score(gK.map((n) => lv[n]));
  const all = rows.map((r) => r.l);
  const row = (r) => `<div class="r6-row">${svg(R6_IC[r.n] || 'info', 15)}<span class="r6-n">${esc(r.n)}${tip(r.n)}</span><span class="r6-v num">${esc(r.v)}</span>${bSeg(r.l)}<span class="r6-l" style="color:var(--${LV[r.l].c})">${LV[r.l].t}</span></div>`;
  const sub = (p, t, sub2) => `<div class="tile r6-sub"><span>${esc(t)}</span><span><b class="num" style="color:var(--${p ? LV[lvlOf(p)].c : 'muted'})">${p ?? '–'}</b><small>/10 · ${esc(sub2)}</small></span></div>`;
  // Närmast en förändring, med vad betyget blir om delen byter nivå
  const nearH = near.filter((x) => x.dist < 0.3).slice(0, 5).map((x, i) => { const r = rows.find((y) => y.n === x.n); const ls = rows.map((y) => (y.n === x.n ? y.l + (x.toUp ? 1 : -1) : y.l)); const ns = r6Score(ls);
    const c = x.toUp ? 'var(--down)' : 'var(--up)';
    return `<div class="r6-near"><div class="r6-nh"><span><span class="num faint">${i + 1}</span> <b>${esc(x.n)}</b> <em>${R6_B.includes(x.n) ? (EN ? 'Company' : 'Bolag') : (EN ? 'Price' : 'Kurs')}</em></span><span style="color:${c}">${x.toUp ? (EN ? '↑ higher risk' : '↑ högre risk') : (EN ? '↓ lower risk' : '↓ lägre risk')}</span></div>
      <span class="r6-nbar"><i style="width:${x.w.toFixed(0)}%;background:linear-gradient(90deg,rgba(var(--wt),.12),${c})"></i></span>
      <div class="r6-ns"><span>${esc(r.v)} · ${esc(x.rule)} · ${esc(x.left)}</span><span>${EN ? 'score' : 'betyget'} → <b>${ns}${ns === s.poang ? (EN ? ' (same)' : ' (kvar)') : ''}</b></span></div></div>`; }).join('');
  const lvlNow = lvlOf(s.poang);
  box.innerHTML = `<div class="r6">
    <aside class="r6-col">
      <section class="b-card r6-score"><div class="b-ch">${bLabel('Riskkoll', 'Riskkoll')}<a class="b-more" href="/metod" data-link>${EN ? 'How it works' : 'Så räknas den'} →</a></div>
        ${r6Gauge(s.poang)}
        <div style="text-align:center">${lvlNow ? r6Tag(lvlNow, (EN ? ['', 'LOW RISK', 'MEDIUM RISK', 'HIGH RISK'] : ['', 'LÅG RISK', 'MEDEL RISK', 'HÖG RISK'])[lvlNow]) : ''}<div class="small faint" style="margin-top:6px">${EN ? 'Updated' : 'Uppdaterad'} ${esc(when(s.hamtad))}</div></div>
        <div class="r6-subs">${sub(sB, EN ? 'Company risk' : 'Bolagsrisk', sB ? LV[lvlOf(sB)].t.toLowerCase() : '')}${sub(sK, EN ? 'Price risk' : 'Kursrisk', sK ? LV[lvlOf(sK)].t.toLowerCase() : '')}</div></section>
      <section class="b-card r6-nearc"><div class="b-ch">${bLabel(EN ? 'Closest to a change' : 'Närmast en förändring')}<span class="small faint">${EN ? 'how close to the limit' : 'hur nära gränsen'}</span></div>
        ${nearH || `<p class="b-note">${EN ? 'No part is close to a limit.' : 'Ingen del ligger nära en gräns.'}</p>`}</section>
    </aside>
    <div class="r6-col">
      <div class="r6-groups">
        <section class="b-card"><div class="r6-gh"><div><h3>${EN ? 'Company risk' : 'Bolagsrisk'}</h3><span class="small muted">${EN ? 'how strong the company is' : 'hur starkt bolaget är'}</span></div><span class="r6-gs num" style="color:var(--${sB ? LV[lvlOf(sB)].c : 'muted'})">${sB ?? '–'}<small>/10</small></span></div>
          ${rows.filter((r) => R6_B.includes(r.n)).map(row).join('') || `<p class="b-note">${EN ? 'Missing' : 'Saknas'}</p>`}<div class="r6-chips" id="r6-bchips"></div></section>
        <section class="b-card"><div class="r6-gh"><div><h3>${EN ? 'Price risk' : 'Kursrisk'}</h3><span class="small muted">${EN ? 'how much the stock moves' : 'hur mycket aktien rör sig'}</span></div><span class="r6-gs num" style="color:var(--${sK ? LV[lvlOf(sK)].c : 'muted'})">${sK ?? '–'}<small>/10</small></span></div>
          ${rows.filter((r) => R6_K.includes(r.n)).map(row).join('') || `<p class="b-note">${EN ? 'Missing' : 'Saknas'}</p>`}<div class="r6-chips" id="r6-kchips"></div></section>
      </div>
      <section class="b-card r6-big"><div class="b-ch"><div><h3 class="r6-h">${EN ? 'How it has felt to own the stock' : 'Så har det känts att äga aktien'}</h3><span class="small muted" id="r6-bigs">${loading()}</span></div>
        <div class="b-segc" role="tablist" hidden>${[['kurs', EN ? 'Price' : 'Kursen'], ['vinst', EN ? 'Earnings' : 'Vinsten'], ['kassa', EN ? 'Cash flow' : 'Kassaflödet']].map(([k, t], i) => `<button type="button" role="tab" data-r6v="${k}" aria-selected="${i === 0}">${t}</button>`).join('')}</div></div>
        <div id="r6-chart"></div><div class="r6-tiles" id="r6-tiles"></div></section>
    </div>
    <aside class="r6-col">
      <section class="b-card"><div class="b-ch">${bLabel(EN ? 'Three things to know' : 'Tre saker att veta')}</div><div id="r6-three">${loading()}</div></section>
      <section class="b-card" id="r6-val"></section>
      <section class="b-card"><div class="b-ch">${bLabel(EN ? 'Coming up' : 'Kommande')}</div><div id="r6-next">${loading()}</div></section>
    </aside></div>`;

  const U = cur(s.valuta); const money = (v, sign) => `${sign && v > 0 ? '+' : v < 0 ? '−' : sign ? '±' : ''}${nf(Math.abs(v), 0)} ${U}`;
  const three = []; let vol = null;
  const drawThree = (done) => { const el = $('#r6-three'); if (!el) return;
    const list = three.sort((a, b) => a.p - b.p).slice(0, 3);
    if (!list.length && done) { el.innerHTML = `<p class="b-note">${esc(s.sammanfattning || (EN ? 'Nothing stands out.' : 'Inget sticker ut.'))}</p>`; return; }
    el.innerHTML = list.map((x) => `<div class="r6-three"><span class="r6-ic" style="--c:var(--${x.c})">${svg(x.ic, 16)}</span><div><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div></div>`).join('') + (done ? '' : loading()); };
  // Rapporter: bolagsriskens tal och vinsten
  let rep = null;
  get.rep().then((r) => { rep = r?.ar?.length ? r : null; if (!$('#r6')) return;
    const chips = []; if (rep) {
      const t = rep.ttm || rep.ar[rep.ar.length - 1]; const ar = rep.ar;
      if (t.fcf > 0 && t.utd != null && t.utd < 0) { const p = (-t.utd / t.fcf) * 100; chips.push([EN ? 'To dividends' : 'Till utdelning', `${nf(p, 0)} %`, p > 100 ? 'warn' : 'up']); if (p > 100) three.push({ p: 2, c: 'warn', ic: 'chart', t: EN ? 'Dividends exceed cash flow' : 'Utdelningen är större än kassaflödet', s: EN ? `${nf(p, 0)} % of free cash flow, last 12 months` : `${nf(p, 0)} % av det fria kassaflödet senaste 12 mån` }); }
      if (t.rorelse != null && t.ranta > 0) { const c = t.rorelse / t.ranta; chips.push([EN ? 'Interest covered' : 'Räntor täcks', `${nf(c, c < 10 ? 1 : 0)}×`, c >= 5 ? 'up' : c >= 2 ? 'warn' : 'down']); }
      if (ar.length >= 2 && ar[ar.length - 1].eps != null && ar[ar.length - 2].eps > 0) { const a1 = ar[ar.length - 2], a2 = ar[ar.length - 1]; const ch = (a2.eps / a1.eps - 1) * 100; const y = (d) => String(d.datum).slice(0, 4);
        chips.push([`${EN ? 'Earnings' : 'Vinst'} ${y(a1)}→${y(a2).slice(2)}`, pct(ch, 0), ch >= 0 ? 'up' : 'down']);
        if (Math.abs(ch) >= 15) three.push({ p: 1, c: ch < 0 ? 'warn' : 'up', ic: 'line', t: ch < 0 ? (EN ? 'Earnings swing with the economy' : 'Vinsten svänger') : (EN ? 'Earnings are growing' : 'Vinsten växer'), s: `${EN ? 'Earnings per share' : 'Vinst per aktie'} ${pct(ch, 0)} ${y(a1)} → ${y(a2)}` }); }
    }
    const el = $('#r6-bchips'); if (el) el.innerHTML = chips.map(([k, v, c]) => `<div class="tile"><span>${esc(k)}</span><b class="num" style="color:var(--${c})">${esc(v)}</b></div>`).join('');
    // Flikarna Vinsten och Kassaflödet visas bara när rapporterna har siffror för dem
    const has = { vinst: !!rep?.ar.some((a) => a.eps != null), kassa: !!rep?.ar.some((a) => a.fcf != null) };
    document.querySelectorAll('.r6-big [data-r6v]').forEach((b) => { if (b.dataset.r6v !== 'kurs') b.hidden = !has[b.dataset.r6v]; });
    const sc = $('.r6-big .b-segc'); if (sc) sc.hidden = !has.vinst && !has.kassa;
    if (view !== 'kurs' && !has[view]) { view = 'kurs'; document.querySelectorAll('.r6-big [data-r6v]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.r6v === 'kurs'))); }
    valCard(); drawThree(false); if (view !== 'kurs') drawBig(); });
  // Värdering: P/E på en skala, och vad P/E blir med den lägsta vinsten de senaste åren
  const pe = (() => { const v = (s.nyckeltal || []).find((x) => x[0] === 'P/E')?.[1]; const n = v ? Number(String(v).replace(/\s/g, '').replace(',', '.')) : null; return Number.isFinite(n) && n > 0 ? n : null; })();
  const valCard = () => { const el = $('#r6-val'); if (!el) return; const l = lv['Värdering'];
    if (!pe) { el.innerHTML = `<div class="b-ch">${bLabel(EN ? 'Valuation' : 'Värdering', 'P/E')}</div><p class="b-note">${EN ? 'P/E is missing, usually because the company has no profit.' : 'P/E saknas, oftast för att bolaget inte går med vinst.'}</p>`; return; }
    const eps = rep?.ttm?.eps ?? rep?.ar?.[rep.ar.length - 1]?.eps; const minEps = rep?.ar?.length ? Math.min(...rep.ar.map((a) => a.eps).filter((x) => x > 0)) : null;
    const peLow = eps > 0 && minEps > 0 && minEps < eps ? pe * (eps / minEps) : null; const X = (v) => Math.min(100, (v / 40) * 100);
    el.innerHTML = `<div class="b-ch">${bLabel(EN ? 'Valuation' : 'Värdering', 'P/E')}${l ? r6Tag(l, LV[l].t.toUpperCase()) : ''}</div>
      <div><b class="num r6-pe">P/E ${bn(pe, 1)}</b> <span class="small muted">${EN ? `${nf(pe, 0)} ${U} per ${U} of yearly profit` : `${nf(pe, 0)} kr per krona i vinst`}</span></div>
      <div class="r6-scale"><span class="z"><i style="width:50%;background:var(--up)"></i><i style="width:37.5%;background:var(--warn)"></i><i style="width:12.5%;background:var(--down)"></i></span>
        ${peLow ? `<b class="o" style="left:${X(peLow).toFixed(1)}%"></b>` : ''}<b class="m" style="left:${X(pe).toFixed(1)}%"></b></div>
      <div class="r6-scl num"><span>0</span><span style="left:50%">20</span><span style="left:87.5%">35</span></div>
      ${peLow ? `<p class="small muted" style="margin:10px 0 0"><span class="r6-o"></span>${EN ? 'With the lowest earnings of recent years' : 'Med de senaste årens lägsta vinst'}: P/E <b class="num" style="color:var(--${peLow >= 35 ? 'down' : peLow >= 20 ? 'warn' : 'up'})">${bn(peLow, 1)}</b></p>` : ''}`; };
  valCard();
  // Kursen mot index senaste året, i kronor
  let view = 'kurs'; let ser = null;
  let kursTiles = '';
  const tileH = (list) => list.map(([k, v, sb, c]) => `<div class="tile"><span>${esc(k)}</span><b class="num" style="color:var(--${c})">${esc(v)}</b><small class="num">${esc(sb)}</small></div>`).join('');
  const repTiles = () => { const t = rep.ttm || rep.ar[rep.ar.length - 1]; const ar = rep.ar; const mdr = (v) => v == null ? (EN ? 'Missing' : 'Saknas') : `${bn(v / 1e9, 1)} ${EN ? 'bn' : 'mdr'} ${U}`;
    if (view === 'vinst') { const e = ar.map((a) => a.eps).filter((x) => x != null); const a1 = ar[ar.length - 2]?.eps, a2 = ar[ar.length - 1]?.eps; const ch = a1 > 0 && a2 != null ? (a2 / a1 - 1) * 100 : null; const neg = ar.filter((a) => a.eps != null && a.eps < 0).length;
      return tileH([[EN ? 'Earnings per share, 12 mo' : 'Vinst per aktie, 12 mån', t.eps != null ? `${bn(t.eps, 2)} ${U}` : (EN ? 'Missing' : 'Saknas'), '', t.eps < 0 ? 'down' : 'ink'],
        [EN ? 'Change last year' : 'Förändring senaste året', ch != null ? pct(ch, 0) : (EN ? 'Missing' : 'Saknas'), ch != null ? `${String(ar[ar.length - 2].datum).slice(0, 4)} → ${String(ar[ar.length - 1].datum).slice(0, 4)}` : '', ch == null ? 'ink' : ch >= 0 ? 'up' : 'down'],
        [EN ? 'Lowest of the years' : 'Lägsta av åren', e.length ? `${bn(Math.min(...e), 2)} ${U}` : (EN ? 'Missing' : 'Saknas'), `${e.length} ${EN ? 'years' : 'år'}`, 'ink'],
        [EN ? 'Years with a loss' : 'År med förlust', `${neg} ${EN ? 'of' : 'av'} ${e.length}`, '', neg ? 'warn' : 'up']]); }
    const p = t.fcf > 0 && t.utd != null ? (-t.utd / t.fcf) * 100 : null; const negF = ar.filter((a) => a.fcf != null && a.fcf < 0).length; const nF = ar.filter((a) => a.fcf != null).length;
    return tileH([[EN ? 'Free cash flow, 12 mo' : 'Fritt kassaflöde, 12 mån', mdr(t.fcf), '', t.fcf < 0 ? 'down' : 'ink'],
      [EN ? 'Dividends paid, 12 mo' : 'Utbetald utdelning, 12 mån', t.utd != null ? mdr(-t.utd) : (EN ? 'Missing' : 'Saknas'), '', 'ink'],
      [EN ? 'Share to dividends' : 'Andel till utdelning', p != null ? `${nf(p, 0)} %` : (EN ? 'Missing' : 'Saknas'), EN ? 'of free cash flow' : 'av fria kassaflödet', p == null ? 'ink' : p > 100 ? 'warn' : 'up'],
      [EN ? 'Years with negative cash flow' : 'År med negativt kassaflöde', `${negF} ${EN ? 'of' : 'av'} ${nF}`, '', negF ? 'warn' : 'up']]); };
  const drawBig = () => { const el = $('#r6-chart'); if (!el) return; const te = $('#r6-tiles');
    if (te) te.innerHTML = view === 'kurs' || !rep ? kursTiles : repTiles();
    if (view === 'kurs') { if (!ser) { el.innerHTML = loading('Hämtar kurser …'); return; } if (ser.error) { el.innerHTML = `<p class="b-note">${EN ? 'The prices could not be fetched.' : 'Kurserna kunde inte hämtas.'}</p>`; return; } r6Line(el, ser, U, idxName); return; }
    if (!rep) { el.innerHTML = `<p class="b-note">${EN ? 'Reports are missing for this security.' : 'Rapporter saknas för det här värdepappret.'}</p>`; return; }
    const ar = [...rep.ar, ...(rep.ttm ? [{ ...rep.ttm, datum: '12m' }] : [])].slice(-5); const lab = (d) => (d.datum === '12m' ? (EN ? '12 mo' : '12 mån') : String(d.datum).slice(0, 4));
    if (view === 'vinst') r6Bars(el, ar.map((a) => [lab(a), [[a.eps, 'var(--acc)']]]), (v) => bn(v, 2), EN ? 'Earnings per share' : 'Vinst per aktie, ' + U);
    else r6Bars(el, ar.map((a) => [lab(a), [[a.fcf != null ? a.fcf / 1e9 : null, 'var(--up)'], [a.utd != null ? -a.utd / 1e9 : null, 'var(--acc)']]]), (v) => bn(v, 1), EN ? `Free cash flow (green) and dividends paid (orange), bn ${U}` : `Fritt kassaflöde (grönt) och utbetald utdelning (orange), mdr ${U}`);
  };
  $('.r6-big').addEventListener('click', (e) => { const b = e.target.closest('[data-r6v]'); if (!b) return; view = b.dataset.r6v; $('.r6-big').querySelectorAll('[data-r6v]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); drawBig(); });
  Promise.all([get.px(), get.idx(), get.stats()]).then(([p, ix, stt]) => {
    if (!$('#r6')) return;
    const P = p?.punkter || []; if (P.length < 30) { ser = { error: true }; drawBig(); $('#r6-bigs').textContent = ''; return; }
    const tEnd = P[P.length - 1][0]; const y1 = P.filter((x) => x[0] >= tEnd - 365 * 86400);
    const im = new Map((ix?.punkter || []).map(([t, c]) => [bKey(t), c])); let li = null;
    const both = y1.map(([t, c]) => { const v = im.get(bKey(t)); if (v != null) li = v; return [t, c, li]; }).filter((x) => x[2] != null);
    const a0 = both[0]?.[1], i0 = both[0]?.[2];
    ser = { pts: both.map(([t, c, i]) => [t, (10000 * c) / a0, (10000 * i) / i0]) };
    // Största fallet senaste året
    let pk = y1[0][1], pkT = y1[0][0], dd = 0, ddA = null, ddB = null; for (const [t, c] of y1) { if (c > pk) { pk = c; pkT = t; } const d = c / pk - 1; if (d < dd) { dd = d; ddA = pkT; ddB = t; } }
    ser.dd = { v: dd * 100, a: ddA, b: ddB };
    const ratio = stt?.vol1 && stt?.idxVol1 ? stt.vol1 / stt.idxVol1 : null; vol = ratio;
    $('#r6-bigs').innerHTML = `10 000 ${esc(U)} ${EN ? 'over the last year' : 'senaste året'}${ratio ? ` · ${EN ? 'moves' : 'svänger'} <b style="color:var(--${ratio >= 1.3 ? 'warn' : 'ink'})">${bn(ratio, 1)} ${EN ? 'times as much as' : 'gånger så mycket som'}</b> ${esc(idxName)}` : ''}`;
    const last = ser.pts[ser.pts.length - 1];
    kursTiles = tileH([[EN ? 'Value after a year' : 'Värde efter ett år', money(last[1]), `${idxName} ${money(last[2])}`, 'ink'],
      [EN ? 'Normal swing in a year' : 'Normal svängning på ett år', stt?.vol1 ? '± ' + money(stt.vol1 * 100) : '–', stt?.idxVol1 ? `${idxName} ± ${money(stt.idxVol1 * 100)}` : '', 'warn'],
      [EN ? 'Worst day' : 'Sämsta dagen', stt?.worst ? money(stt.worst.v * 100) : '–', stt?.worst ? dayShort(new Date(stt.worst.t * 1000).toISOString()) : '', 'down'],
      ['Beta', s.beta != null ? bn(s.beta, 2) : '–', s.beta != null ? (s.beta < 0.8 ? (EN ? 'calmer than the market' : 'lugnare än börsen') : s.beta <= 1.3 ? (EN ? 'follows the market' : 'följer börsen') : (EN ? 'stronger than the market' : 'starkare än börsen')) : '', 'ink']]);
    const kc = [[EN ? 'Biggest fall' : 'Största fall', pct(ser.dd.v, 1), 'down'], ...(ratio ? [[EN ? 'Vs the market' : 'Mot börsen', `${bn(ratio, 1)}×`, ratio >= 1.3 ? 'warn' : 'up']] : []), ...(stt?.worst ? [[EN ? 'Worst day' : 'Sämsta dag', pct(stt.worst.v, 1), 'down']] : [])];
    const ke = $('#r6-kchips'); if (ke) ke.innerHTML = kc.map(([k, v, c]) => `<div class="tile"><span>${esc(k)}</span><b class="num" style="color:var(--${c})">${esc(v)}</b></div>`).join('');
    if (ratio >= 1.3) three.push({ p: 3, c: 'warn', ic: 'line', t: EN ? 'Moves more than the market' : 'Svänger mer än börsen', s: EN ? `${bn(ratio, 1)} times as much as ${idxName} last year` : `${bn(ratio, 1)} gånger så mycket som ${idxName} senaste året` });
    else if (ratio && ratio <= 0.8) three.push({ p: 3, c: 'up', ic: 'line', t: EN ? 'Calmer than the market' : 'Lugnare än börsen', s: EN ? `${bn(ratio, 1)} times the swings of ${idxName}` : `${bn(ratio, 1)} gånger svängningarna i ${idxName}` });
    drawThree(false); drawBig();
  }).catch(() => { ser = { error: true }; drawBig(); });
  // Insyn, blankning och nästa rapport
  Promise.all([get.insyn().catch(() => null), get.kal().catch(() => null)]).then(([ins, kal]) => {
    if (!$('#r6')) return;
    const k = ins?.kop?.antal ?? null, sl = ins?.salj?.antal ?? null;
    if (k != null && sl != null && k + sl >= 3) { if (k >= sl * 2) three.push({ p: 4, c: 'up', ic: 'users', t: EN ? 'Insiders are buying' : 'Ledningen köper', s: EN ? `${k} buys and ${sl} sells in 12 months` : `${k} köp och ${sl} sälj på 12 mån` }); else if (sl >= k * 2) three.push({ p: 4, c: 'warn', ic: 'users', t: EN ? 'Insiders are selling' : 'Ledningen säljer', s: EN ? `${sl} sells and ${k} buys in 12 months` : `${sl} sälj och ${k} köp på 12 mån` }); }
    if (near[0] && near[0].toUp && near[0].dist < 0.05) three.push({ p: 5, c: 'warn', ic: 'scale', t: EN ? `${near[0].n} close to the limit` : `${near[0].n} nära gränsen`, s: near[0].rule });
    drawThree(true);
    const nx = $('#r6-next'); if (!nx) return;
    const rows2 = [];
    if (kal?.rapport) { const d = new Date(kal.rapport + 'T12:00:00'); const days = Math.round((d - new Date()) / 864e5); if (days >= 0) rows2.push(`<div class="r6-ev"><span class="n-date"><span>${esc(bMon(d.getMonth()))}</span><b class="num">${d.getDate()}</b></span><div><b>${EN ? 'Next report' : 'Nästa rapport'}${kal.rapportUppskattad ? (EN ? ' (prel.)' : ' (prel.)') : ''}</b><span>${EN ? `in ${days} days` : `om ${days} dagar`} · ${EN ? 'new figures for earnings and debt' : 'nya siffror för vinst och skulder'}</span></div></div>`); }
    if (se && ins) rows2.push(`<div class="r6-kv"><span>${EN ? 'Insider trades, 12 mo' : 'Insyn, 12 mån'}</span><b class="num"><span class="up">${k ?? 0} ${EN ? 'buys' : 'köp'}</span> · ${sl ?? 0} ${EN ? 'sells' : 'sälj'}</b></div>`);
    if (lv['Blankning']) { const r = rows.find((y) => y.n === 'Blankning'); rows2.push(`<div class="r6-kv"><span>${EN ? 'Short selling' : 'Blankning'}</span><b>${esc(r.v)}</b></div>`); }
    nx.innerHTML = rows2.join('') || `<p class="b-note">${EN ? 'Nothing scheduled.' : 'Inget inplanerat.'}</p>`;
  });
}
// Linjediagram: 10 000 i aktien mot index, med största fallet markerat och värden när man håller över
function r6Line(el, ser, U, idxName) {
  const pts = ser.pts; const W = 1000, H = 230; const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const vals = pts.flatMap((p) => [p[1], p[2]]); let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const X = (t) => ((t - t0) / ((t1 - t0) || 1)) * W; const Y = (v) => (1 - (v - lo) / (hi - lo)) * H;
  const path = (k) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join(' ');
  const dd = ser.dd; const step = (hi - lo) > 4000 ? 2000 : 1000; const ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  el.innerHTML = `<div class="b-chart r6-plot" style="--h:${H}px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${EN ? 'Chart' : 'Diagram'}">
    <defs><linearGradient id="r6g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FF7A33" stop-opacity=".26"/><stop offset="1" stop-color="#FF7A33" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((v) => `<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="rgba(var(--wt),.05)" vector-effect="non-scaling-stroke"/>`).join('')}
    ${dd.a && dd.v < -5 ? `<rect x="${X(dd.a).toFixed(1)}" y="0" width="${(X(dd.b) - X(dd.a)).toFixed(1)}" height="${H}" fill="var(--down)" opacity=".09"/>` : ''}
    <path d="${path(1)} L${W} ${H} L0 ${H} Z" fill="url(#r6g)"/>
    <path d="${path(2)}" fill="none" stroke="#9AA0AA" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>
    <path d="${path(1)}" fill="none" stroke="#FF7A33" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
    ${dd.a && dd.v < -5 ? `<span class="r6-ddl" style="left:${((X(dd.a) + X(dd.b)) / 2 / W * 100).toFixed(1)}%">${pct(dd.v, 1)} ${EN ? 'in' : 'på'} ${Math.max(1, Math.round((dd.b - dd.a) / 604800))} ${EN ? 'weeks' : 'veckor'}</span>` : ''}
    ${ticks.map((v) => `<span class="r6-yt num" style="top:${(Y(v) / H * 100).toFixed(1)}%">${nf(v, 0)}</span>`).join('')}
    <span class="chart-cross" hidden></span><span class="chart-dot" hidden style="background:#FF7A33"></span><div class="chart-tip" hidden></div></div>
    <div class="r6-leg"><span><i style="border-top:2px solid #FF7A33"></i>10 000 ${esc(U)} ${EN ? 'in the stock' : 'i aktien'}</span><span><i style="border-top:2px dashed #9AA0AA"></i>10 000 ${esc(U)} ${EN ? 'in' : 'i'} ${esc(idxName)}</span><span class="b-xt num" style="margin-left:auto">${esc(new Date(t0 * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' }))} – ${esc(new Date(t1 * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' }))}</span></div>`;
  const plot = el.querySelector('.r6-plot'); const tipEl = plot.querySelector('.chart-tip'); const cross = plot.querySelector('.chart-cross'); const dot = plot.querySelector('.chart-dot');
  let fr = 0, lx = 0; const move = () => { fr = 0; const r = plot.getBoundingClientRect(); const t = t0 + Math.min(1, Math.max(0, (lx - r.left) / r.width)) * (t1 - t0);
    let k = 0; for (let i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - t) < Math.abs(pts[k][0] - t)) k = i;
    const px = (X(pts[k][0]) / W) * r.width; const py = (Y(pts[k][1]) / H) * r.height;
    cross.hidden = false; cross.style.transform = `translateX(${px}px)`; dot.hidden = false; dot.style.transform = `translate(${px}px, ${py}px)`;
    tipEl.hidden = false; tipEl.innerHTML = `<span class="small muted">${esc(new Date(pts[k][0] * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' }))}</span><span class="num" style="color:#FF9A5C">${EN ? 'Stock' : 'Aktien'} <b>${nf(pts[k][1], 0)} ${esc(U)}</b></span><span class="num small muted">${esc(idxName)} ${nf(pts[k][2], 0)} ${esc(U)}</span>`;
    const tw = tipEl.offsetWidth; tipEl.style.transform = `translateX(${Math.min(r.width - tw, Math.max(0, px - tw / 2))}px)`; };
  plot.addEventListener('pointermove', (e) => { lx = e.clientX; if (!fr) fr = requestAnimationFrame(move); });
  plot.addEventListener('pointerleave', () => { tipEl.hidden = true; cross.hidden = true; dot.hidden = true; });
}
// Staplar per år, en eller två serier
function r6Bars(el, groups, fmt, title) {
  const vals = groups.flatMap(([, s]) => s.map((x) => x[0])).filter((v) => v != null); const mx = Math.max(1e-9, ...vals.map(Math.abs)); const neg = vals.some((v) => v < 0);
  el.innerHTML = `<div class="r6-bars">${groups.map(([lab, ser], gi) => `<div class="r6-bg"><div class="r6-bb">${ser.map(([v, c]) => `<span class="r6-b" style="--h:${v == null ? 0 : (Math.abs(v) / mx * 100).toFixed(1)}%;--c:${v != null && v < 0 ? 'var(--down)' : c};opacity:${gi === groups.length - 1 ? 1 : 0.7}"><em class="num">${v == null ? '–' : esc(fmt(v))}</em></span>`).join('')}</div><span class="r6-bl">${esc(lab)}</span></div>`).join('')}</div><p class="small muted" style="margin:6px 0 0">${esc(title)}${neg ? (EN ? ' · negative values in red' : ' · negativa värden i rött') : ''}</p>`;
}

function bRiskOld(panel, ctx) {
  const { s, se, st, get, idxName, isEq } = ctx; const sShort = /^0P/.test(s.sym) ? (EN ? 'the fund' : 'fonden') : short(s.sym);
  const f = s.faktorer || []; const lvl = lvlOf(s.poang);
  const U = cur(s.valuta); const miss = `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`;
  const own = getPort().filter((h) => h.sym === s.sym).reduce((a, h) => a + h.antal, 0);
  // Läget på skalan för varje del. Saknas råvärdet ställs markören mitt i nivån.
  const rows = f.map(([n, l, v, t, raw]) => { const c = B_SCALE[n]; const ok = c && raw != null && Number.isFinite(raw);
    const pos = ok ? bPos(raw, c) : (l - 0.5) / 3; const same = ok && (pos < 1 / 3 - 1e-9 ? 1 : pos <= 2 / 3 + 1e-9 ? 2 : 3) === l;
    const vs = !ok ? String(v).split(' · ')[0] : n === 'Skulder' && raw >= 0 ? `${EN ? 'Debt/equity' : 'Skuld/EK'} ${bn(raw, 2)}` : n === 'Handel' ? `${mny(raw, 'SEK')} ${EN ? 'a day' : 'per dag'}` : n === 'Blankning' ? (raw > 0 ? `${bn(raw, 2)} % ${EN ? 'shorted' : 'blankat'}` : (EN ? 'None reported' : 'Ingen anmäld')) : n === 'Storlek' ? mny(raw, 'SEK') : String(v).split(' · ')[0];
    return { n, l, v: vs, t, raw, c, pos: same || !ok ? pos : (l - 0.5) / 3, same }; });
  // Närmast en ändring: den gräns som ligger närmast, uppåt eller nedåt
  const near = rows.filter((r) => r.same).map((r) => {
    const up = r.l < 3 ? r.l / 3 - r.pos : 9; const dn = r.l > 1 ? r.pos - (r.l - 1) / 3 : 9; const toUp = up <= dn; const dist = Math.min(up, dn); if (dist > 1) return null;
    const lim = r.c.a[toUp ? r.l : r.l - 1]; const asc = r.c.a[3] > r.c.a[0]; const over = toUp === asc;
    const fm = (x) => (r.c.money ? mny(x, 'SEK') : (r.c.b || r.c.f)(x));
    return { n: r.n, v: r.v, toUp, dist, w: Math.max(4, (1 - dist / (1 / 3)) * 100), rule: `${EN ? ['', 'Low', 'Medium', 'High'][toUp ? r.l + 1 : r.l - 1] : LV[toUp ? r.l + 1 : r.l - 1].t} ${over ? (EN ? 'above' : 'över') : (EN ? 'below' : 'under')} ${fm(lim)}`, left: `${r.c.money ? mny(Math.abs(r.raw - lim), 'SEK') : r.c.f(Math.abs(r.raw - lim))} ${EN ? 'left' : 'kvar'}` };
  }).filter(Boolean).sort((a, b) => a.dist - b.dist).slice(0, 3);
  panel.innerHTML = `
  
  <div class="b-grid r-top">
    ${bCard('c3', `${bLabel('Riskkoll', 'Riskkoll')}<div class="b-rk">${bGauge(s.poang)}<div class="stack" style="gap:6px;align-items:flex-start">${lvl ? bLevel(lvl) : `<span class="faint">${EN ? 'Too little data' : 'För lite data'}</span>`}<span class="small r-sum">${esc(s.sammanfattning || '')}</span></div></div><div id="r-cmp">${loading()}</div>`)}
    ${bCard('c6', `<div class="b-ch">${bLabel(EN ? 'What the risk check is built on' : 'Vad riskkollen bygger på')}<span class="small faint">${EN ? 'scale: Low to High · hover over a name for the rule' : 'skala: Låg till Hög · håll över namnet för regeln'}</span></div>${rows.length ? `<div class="r-parts">${rows.map((r) => `<div class="r-part"><span class="b-fn"><b>${esc(r.n)}</b>${tipMark(r.n, `${ORD[r.n] ? ORD[r.n] + ' ' : ''}${B_RULES[r.n] || ''}`)}</span><span class="b-fl">${bSeg(r.l)}${bLevel(r.l)}</span><span class="num r-pv" title="${esc(r.t)}">${esc(r.v)}</span><span class="r-pt">${esc(r.t)}</span>${bMeter(r.pos)}</div>`).join('')}</div>` : `<p class="b-note">${EN ? 'The data source does not have enough key figures for a risk check.' : 'Datakällan har inte tillräckligt med nyckeltal för en riskkoll.'}</p>`}`)}
    ${bCard('c3', `<div class="b-ch">${bLabel(EN ? 'Closest to a change' : 'Närmast en ändring')}</div>${near.length ? near.map((x) => `<div class="r-near"><div><b>${esc(x.n)}</b><span class="${x.toUp ? 'warn' : 'up'}">${esc(x.left)}</span></div><span class="small faint">${esc(x.v)} · ${esc(x.rule)}</span><span class="r-nbar"><i class="${x.toUp ? 'warn' : 'up'}" style="width:${x.w.toFixed(0)}%"></i></span></div>`).join('') : `<p class="b-note">${EN ? 'Cannot be calculated for this stock.' : 'Går inte att räkna för den här aktien.'}</p>`}<p class="b-src">${EN ? 'Yellow = towards higher risk, green = towards lower.' : 'Gult = mot högre risk, grönt = mot lägre.'}</p>`)}
  </div>
  <div class="r-krh"><b>${EN ? 'The risk in money' : 'Risken i kronor'}</b><span>${EN ? 'calculated on' : 'räknat på'} 10 000 ${esc(U)} ${EN ? (ctx.isEq ? 'in the stock' : 'in the fund') : (ctx.isEq ? 'i aktien' : 'i fonden')}</span><span class="r-src" id="r-src"></span></div>
  <div class="r-kr" id="r-kr">${loading('Räknar …')}</div>
  <div class="b-grid">${bCard('c12', `<div class="b-ch">${bLabel(EN ? 'Time horizon' : 'Tidshorisont')}</div><h3 class="hz-t">${EN ? 'The risk depends on how long you own it' : (ctx.isEq ? 'Risken beror på hur länge du äger aktien' : 'Risken beror på hur länge du äger fonden')}</h3><div id="r-hz">${loading('Hämtar kurshistorik …')}</div>`)}</div>
  ${bH('01', 'Kursrisk', EN ? 'How much and how hard the price moves' : 'Hur mycket och hur hårt kursen rör sig', 'r3')}
  <div class="b-grid">
    ${bCard('c4', `<div class="b-ch">${bLabel('Fall från toppen', 'Fall från toppen')}<span class="small faint" id="r-ddyrs"></span></div><div id="r-dd">${loading('Hämtar kurser …')}</div><div class="r-kv2" id="r-ddkv"></div>`)}
    ${bCard('c4', `<div class="b-ch">${bLabel(EN ? 'Swings over time' : 'Svängningar över tid', 'Volatilitet')}<span class="small faint">${EN ? 'rolling 21 trading days, yearly rate' : 'rullande 21 börsdagar, årstakt'}</span></div><div id="r-roll">${loading()}</div><div class="r-kv2" id="r-rollkv"></div>`)}
    ${bCard('c4', `<div class="b-ch">${bLabel('Dagsrörelser senaste året', 'Dålig dag')}<span class="small faint" id="r-hdays"></span></div><div id="r-hist">${loading()}</div><div class="r-kv2" id="r-histkv"></div>`)}
    ${bCard('c5', `<div class="b-ch">${bLabel(EN ? 'Month by month' : 'Månad för månad')}<span class="small faint">${EN ? 'return in percent, green up and red down' : 'avkastning i procent, grönt upp och rött ned'}</span></div><div id="r-mon">${loading()}</div>`)}
    ${bCard('c3', `<div class="b-ch">${bLabel(EN ? 'Up and down vs the market' : 'Upp och ned mot börsen')}<span class="small faint">${EN ? '1 year, vs' : '1 år, mot'} ${esc(idxName)}</span></div><div id="r-cap">${loading()}</div>`)}
    ${bCard('c4', `<div class="b-ch">${bLabel('Stresstest', 'Stresstest')}<div class="b-segc" role="tablist" aria-label="Börsfall">${[-10, -20, -30, -40].map((v, i) => `<button type="button" role="tab" data-sp="${i}" aria-selected="${st.sp === i}">−${Math.abs(v)} %</button>`).join('')}</div></div><div id="r-sim"></div><div id="r-falls">${loading()}</div>`)}
  </div>
  ${ctx.isEq ? `${bH('02', 'Bolagsrisk', EN ? 'Debts, how stable the profit is and events to keep an eye on' : 'Skulder, vinstens stabilitet och händelser att hålla koll på', 'r4')}
  <div class="b-grid">
    ${bCard('c5', `<div class="b-ch">${bLabel('Finansiell styrka')}<span class="small faint" id="r-finsub"></span></div><div id="r-fin">${loading('Hämtar rapportsiffror …')}</div>`)}
    ${bCard('c3', `<div class="b-ch">${bLabel(EN ? 'How stable is the profit' : 'Hur stabil är vinsten')}<span class="small faint">${EN ? 'operating margin per quarter, %' : 'rörelsemarginal per kvartal, %'}</span></div><div id="r-earn">${loading()}</div>`)}
    ${bCard('c4', `<div class="b-ch">${bLabel(EN ? 'Events and signals' : 'Händelser och signaler')}<span class="small faint">${EN ? 'things that can change the picture' : 'sådant som kan ändra bilden'}</span></div><div id="r-sig">${loading()}</div>`)}
  </div>` : ''}
  <p class="b-src" style="margin-top:6px">Riskkollen är vår egen förenkling räknad med fasta regler från siffrorna ovan. Ett högt tal betyder mer risk, inte att aktien är dålig. Inget råd. <a href="/metod" data-link>Så räknas riskkollen →</a></p>`;

  hzRisk(ctx);
  const kv = (k, v, t) => `<div class="b-kv"><span>${esc(k)}${t ? tip(t) : ''}</span><b class="num">${v ?? miss}</b></div>`;
  const sim = () => {
    const box = $('#r-sim'); if (!box) return;
    const m = [-10, -20, -30, -40][st.sp];
    if (s.beta == null) { box.innerHTML = `<p class="b-note">${EN ? 'Beta is missing in the data source, so an expected fall cannot be calculated.' : 'Beta saknas i datakällan, så vi kan inte räkna ett väntat fall.'}</p>`; return; }
    const exp = s.beta * m;
    box.innerHTML = `<div class="r-sim"><div><span class="b-mini-k">${EN ? 'The stock, if it follows its beta' : 'Aktien, om den följer sin beta'} (${bn(s.beta, 2)})${tip('Beta')}</span><b class="num down">${bSign(exp)}</b></div>
      ${own > 0 && s.kurs != null ? `<div><span class="b-mini-k">${EN ? 'Your holding' : 'Ditt innehav'}, ${esc(nfAntal(own))} st</span><b class="num down">−${nf(Math.abs(own * s.kurs * exp / 100), 0)} ${esc(U)}</b></div>` : `<div><span class="b-mini-k">Per 10 000 ${esc(U)}</span><b class="num down">−${nf(Math.abs(100 * exp), 0)} ${esc(U)}</b></div>`}</div>
      <p class="b-src">${EN ? 'Beta × the market fall. A simple calculation, not a forecast.' : 'Beta × börsfallet. En enkel räkning, ingen prognos.'}</p>`;
  };
  sim();
  panel.addEventListener('click', (e) => { const b = e.target.closest('[data-sp]'); if (!b) return; st.sp = Number(b.dataset.sp); panel.querySelectorAll('[data-sp]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); sim(); });

  Promise.all([get.stats(), ctx.isEq ? get.kal().catch(() => null) : null]).then(([x, kal]) => {
    { const src = $('#r-src'); const lt = x?.dd?.[x.dd.length - 1]?.[0]; if (src && lt) src.textContent = `${EN ? 'Source' : 'Källa'}: Yahoo Finance, ${EN ? 'closing prices up to' : 'stängningskurser till och med'} ${bDate(bKey(lt))}`; }
    if (!$('#r-kr')) return;
    /* 01: jämförelse med index */
    $('#r-cmp').innerHTML = kv(`${EN ? 'Volatility' : 'Volatilitet'}, ${sShort}`, bPct(x.vol1), 'Volatilitet') + kv(`${EN ? 'Volatility' : 'Volatilitet'}, ${idxName}`, bPct(x.idxVol1)) + kv('Beta', s.beta != null ? bn(s.beta, 2) : null, 'Beta');
    /* 02: i kronor per 10 000 */
    const badMonth = x.vol1 != null ? -1.2816 * (x.vol1 / Math.sqrt(12)) : null; const dy = kal && !kal.error ? kal.direktavkastning : null;
    const money = (p) => (p == null || !Number.isFinite(p) ? null : `${p > 0 ? '+' : p < 0 ? '−' : ''}${nf(Math.abs(p * 100), 0)} ${U}`);
    const cards = [
      [EN ? 'A normal bad day' : 'En vanlig dålig dag', money(x.var95), x.var95 != null ? (EN ? `1 day in 20 the stock falls ${bn(Math.abs(x.var95), 1)} % or more` : `1 av 20 dagar faller aktien ${bn(Math.abs(x.var95), 1)} % eller mer`) : '', 'down'],
      [EN ? 'A normal bad month' : 'En vanlig dålig månad', money(badMonth), EN ? 'about one month in ten, estimated from the swings' : 'ungefär var tionde månad, räknat från svängningarna', 'down'],
      [EN ? `If the market falls 20 %` : 'Om börsen faller 20 %', s.beta != null ? money(-20 * s.beta) : null, s.beta != null ? `${EN ? 'if the stock follows its beta' : 'om aktien följer sin beta'} ${bn(s.beta, 2)}` : (EN ? 'beta is missing' : 'beta saknas'), 'down'],
      [`${EN ? 'Largest fall' : 'Största fallet'}, ${x.years ? bn(Math.min(5, x.years), 0) : ''} ${EN ? 'years' : 'år'}`, x.maxDd ? money(x.maxDd.v) : null, x.maxDd?.t ? `${EN ? 'from the peak' : 'från toppen'} ${bDate(bKey(x.maxDd.from))} ${EN ? 'to the bottom' : 'till botten'} ${bDate(bKey(x.maxDd.t))}` : '', 'down'],
      ...(ctx.isEq ? [[EN ? 'Dividend per year' : 'Utdelning per år', dy != null ? (dy > 0 ? money(dy) : `0 ${U}`) : null, dy > 0 ? `${EN ? 'dividend yield' : 'direktavkastning'} ${bPct(dy, 1)}, ${EN ? 'no guarantee' : 'ingen garanti'}` : dy === 0 ? (EN ? 'no dividend' : 'ingen utdelning') : '', 'up']] : [])
    ];
    $('#r-kr').innerHTML = cards.map(([q, v, sub, c]) => `<section class="b-card r-krc ${c}"><span>${esc(q)}</span><b class="num">${v ?? miss}</b><span class="small faint" title="${esc(sub)}">${esc(sub)}</span></section>`).join('');
    const err = `<p class="b-note">${EN ? 'There are too few prices to calculate price risk.' : 'Det finns för få kurser för att räkna kursrisk.'}</p>`;
    if (!x.dd) { for (const id of ['#r-dd', '#r-roll', '#r-hist', '#r-mon', '#r-cap', '#r-falls']) $(id).innerHTML = err; return; }
    /* Fall från toppen */
    $('#r-ddyrs').textContent = `${bn(x.years, 1)} ${EN ? 'years' : 'år'} · ${EN ? 'now' : 'nu'} ${bSign(x.nowDd)}`;
    { const pts = x.dd; const W = 420; const H = 120; const lo = Math.min(-5, x.maxDd.v * 1.1); const t0 = pts[0][0]; const t1 = pts[pts.length - 1][0];
      const X = (t) => ((t - t0) / (t1 - t0)) * W; const Y = (v) => 6 + (v / lo) * (H - 14);
      const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
      const gl = [0, Math.round(lo / 2 / 5) * 5, Math.round(lo / 5) * 5].filter((v, i, a) => a.indexOf(v) === i);
      $('#r-dd').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="b-svg" role="img" aria-label="Fall från högsta kursen">${gl.map((v) => `<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line-soft)"/><text x="${W - 2}" y="${(Y(v) - 3).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--muted)">${String(v).replace('-', '−')} %</text>`).join('')}<path d="${path}L${W},${Y(0)}L0,${Y(0)}Z" fill="var(--down)" fill-opacity="0.12"/><path d="${path}" fill="none" stroke="var(--down)" stroke-width="1.4"/><circle cx="${X(x.maxDd.t).toFixed(1)}" cy="${Y(x.maxDd.v).toFixed(1)}" r="4" fill="var(--down)" stroke="var(--card)" stroke-width="1.5"/></svg><div class="b-xt num"><span>${esc(bDate(bKey(t0)))}</span><span>${esc(bDate(bKey(t1)))}</span></div>`;
      const mon = (d) => (d == null ? null : d < 45 ? `${bn(d, 0)} ${EN ? 'days' : 'dagar'}` : `${bn(d / 30.44, 0)} ${EN ? 'mo' : 'mån'}`);
      $('#r-ddkv').innerHTML = kv(EN ? 'Largest fall' : 'Största fall', bSign(x.maxDd.v), 'Fall från toppen') + kv(EN ? 'Below the peak' : 'Under toppen', x.recovery ? `${mon(x.recovery.days)}${x.recovery.to ? '' : (EN ? ', ongoing' : ', pågår')}` : null) + kv(EN ? 'Falls over 10 %' : 'Fall över 10 %', `${x.falls10}`) + kv(EN ? 'Time back, average' : 'Tid tillbaka, snitt', x.recAvg != null ? mon(x.recAvg) : `<span class="faint">${EN ? 'Not yet' : 'Inte än'}</span>`); }
    /* Svängningar över tid */
    if (x.roll?.length > 5) { const A = x.roll; const B = x.rollIdx || []; const W = 420; const H = 110; const hi = Math.max(...A.map((p) => p[1]), ...B.map((p) => p[1])) * 1.1; const t0 = A[0][0]; const t1 = A[A.length - 1][0];
      const X = (t) => ((t - t0) / (t1 - t0)) * W; const Y = (v) => H - 4 - (v / hi) * (H - 12); const pth = (arr) => arr.filter((p) => p[0] >= t0).map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
      const top = A.reduce((a, p) => (p[1] > a[1] ? p : a)); const gv = Math.round(hi / 2 / 5) * 5 || Math.round(hi / 2);
      $('#r-roll').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="b-svg" role="img" aria-label="Volatilitet över tid"><line x1="0" x2="${W}" y1="${Y(gv).toFixed(1)}" y2="${Y(gv).toFixed(1)}" stroke="var(--line-soft)"/><text x="${W - 2}" y="${(Y(gv) - 3).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--muted)">${gv} %</text>${B.length > 5 ? `<path d="${pth(B)}" fill="none" stroke="var(--b-ma200)" stroke-width="1.3"/>` : ''}<path d="${pth(A)}" fill="none" stroke="var(--info)" stroke-width="1.6"/><circle cx="${X(top[0]).toFixed(1)}" cy="${Y(top[1]).toFixed(1)}" r="3.5" fill="var(--info)" stroke="var(--card)" stroke-width="1.5"/></svg>
        <div class="r-leg"><span><i style="background:var(--info)"></i>${esc(sShort)} ${bPct(A[A.length - 1][1])}</span>${B.length > 5 ? `<span><i style="background:var(--b-ma200)"></i>${esc(idxName)} ${bPct(B[B.length - 1][1])}</span>` : ''}<span class="faint">${EN ? 'highest' : 'högst'} ${bPct(top[1], 0)}, ${esc(bDate(bKey(top[0]), false))}</span></div>`;
    } else $('#r-roll').innerHTML = err;
    $('#r-rollkv').innerHTML = kv(EN ? '1 year' : '1 år', bPct(x.vol1)) + kv(EN ? '3 years' : '3 år', bPct(x.vol3)) + kv(EN ? 'Own beta, 1 year' : 'Beta, egen 1 år', x.betaOwn != null ? bn(x.betaOwn, 2) : null, 'Beta') + kv(EN ? 'Correlation' : 'Samvariation', x.corr != null ? bn(x.corr, 2) : null, 'Korrelation');
    /* Dagsrörelser */
    if (x.hist) {
      $('#r-hdays').textContent = `${x.days} ${EN ? 'trading days' : 'börsdagar'}`;
      const ext = Math.min(15, Math.max(4, Math.ceil(Math.max(...x.hist.map(Math.abs)))));
      const NB = 24; const bw = (2 * ext) / NB; const cnt = Array(NB).fill(0); x.hist.forEach((v) => { const k = Math.min(NB - 1, Math.max(0, Math.floor((v + ext) / bw))); cnt[k]++; });
      const mx = Math.max(...cnt); const W2 = 420; const H2 = 96;
      $('#r-hist').innerHTML = `<svg viewBox="0 0 ${W2} ${H2 + 14}" class="b-svg" role="img" aria-label="Hur ofta kursen rört sig olika mycket på en dag">${cnt.map((c, i) => { const h = (c / mx) * (H2 - 10); const lo2 = -ext + i * bw; return `<rect x="${(i * W2 / NB + 1).toFixed(1)}" y="${(H2 - h).toFixed(1)}" width="${(W2 / NB - 2).toFixed(1)}" height="${Math.max(c ? 1.5 : 0, h).toFixed(1)}" rx="1" fill="${lo2 + bw <= x.var95 + 1e-9 ? 'var(--down)' : lo2 < 0 ? 'var(--line)' : 'var(--b-blue)'}"><title>${bn(lo2, 1)} till ${bn(lo2 + bw, 1)} %: ${c} ${EN ? 'days' : 'dagar'}</title></rect>`; }).join('')}<text x="0" y="${H2 + 12}" font-size="10" fill="var(--muted)">−${ext} %</text><text x="${W2 / 2}" y="${H2 + 12}" font-size="10" fill="var(--muted)" text-anchor="middle">0 %</text><text x="${W2}" y="${H2 + 12}" font-size="10" fill="var(--muted)" text-anchor="end">+${ext} %</text></svg>`;
      $('#r-histkv').innerHTML = kv(EN ? 'Worst day' : 'Sämsta dag', x.worst ? bSign(x.worst.v) : null) + kv(EN ? 'Best day' : 'Bästa dag', x.best ? bSign(x.best.v) : null) + kv(EN ? 'Days up' : 'Dagar upp', bPct(x.upDays, 0)) + kv(EN ? 'Days over ±2 %' : 'Dagar över ±2 %', x.big2 != null ? `${x.big2}` : null);
    } else $('#r-hist').innerHTML = `<p class="b-note">${EN ? 'Too few prices in the last year.' : 'Det finns för få kurser det senaste året.'}</p>`;
    /* Månad för månad */
    { const mm = new Map(x.months || []); const yNow = Number(bKey(Date.now() / 1000).slice(0, 4)); const yrs = [4, 3, 2, 1, 0].map((d) => yNow - d).filter((y) => [...mm.keys()].some((k) => k.startsWith(String(y))));
      const cell = (v) => { if (v == null) return '<span class="r-mc none"></span>'; const a = Math.min(1, Math.abs(v) / 12); return `<span class="r-mc" style="background:rgba(${v >= 0 ? '76,195,138' : '240,113,103'},${(0.14 + a * 0.7).toFixed(2)})" title="${bSign(v)}">${bn(Math.abs(v), 0)}</span>`; };
      const all = [...mm.entries()].filter(([k]) => yrs.includes(Number(k.slice(0, 4)))); const best = all.reduce((a, b) => (b[1] > a[1] ? b : a), all[0]); const worst = all.reduce((a, b) => (b[1] < a[1] ? b : a), all[0]);
      const ml = ([k, v]) => `${bMon(Number(k.slice(5)) - 1)} ${k.slice(0, 4)} (${bSign(v)})`;
      $('#r-mon').innerHTML = all.length ? `<div class="r-mon"><span></span>${Array.from({ length: 12 }, (_, i) => `<span class="r-mh">${esc(bMon(i).slice(0, 1).toUpperCase())}</span>`).join('')}${yrs.map((y) => `<span class="r-my num">${y}</span>${Array.from({ length: 12 }, (_, i) => cell(mm.get(`${y}-${String(i + 1).padStart(2, '0')}`))).join('')}`).join('')}</div><p class="b-src">${EN ? 'Worst month' : 'Sämsta månad'} ${esc(ml(worst))}. ${EN ? 'Best month' : 'Bästa månad'} ${esc(ml(best))}. ${EN ? 'The current month runs until today.' : 'Innevarande månad räknas fram till i dag.'}</p>` : err; }
    /* Upp och ned mot börsen */
    $('#r-cap').innerHTML = x.capUp != null && x.capDn != null ? `<div class="r-cap"><div><span class="b-mini-k">${EN ? 'When the market rises' : 'När börsen stiger'}</span><b class="num up">${bn(x.capUp, 0).replace('-', '−')} %</b><span class="small faint">${EN ? 'of the rise is followed' : 'av uppgången följer med'}</span></div><div><span class="b-mini-k">${EN ? 'When the market falls' : 'När börsen faller'}</span><b class="num down">${bn(x.capDn, 0).replace('-', '−')} %</b><span class="small faint">${EN ? 'of the fall is followed' : 'av nedgången följer med'}</span></div></div><p class="b-src">${EN ? `The stock's average move on days when ${esc(idxName)} rose or fell, compared with the index's own. Over 100 % means the stock moves more than the market in that direction.` : `Aktiens snittrörelse de dagar ${esc(idxName)} steg respektive föll, jämfört med indexets egen. Över 100 % betyder att aktien rör sig mer än börsen åt det hållet.`}</p>` : `<p class="b-note">${EN ? 'Needs a year of prices for both the stock and the index.' : 'Kräver ett års kurser för både aktien och index.'}</p>`;
    /* Verkliga fall */
    $('#r-falls').innerHTML = x.falls?.length ? `<div class="b-falls"><div class="b-fhead"><span>${EN ? 'Real falls' : 'Verkliga fall'}</span><span>${esc(idxName)}</span><span>${esc(sShort)}</span></div>${x.falls.map((w) => `<div><span class="small">${esc(bDate(w.from))} → ${esc(bDate(w.to))}</span><b class="num down">${bSign(w.idx)}</b><b class="num ${tone(w.own)}">${bSign(w.own)}</b></div>`).join('')}</div><p class="b-src">${EN ? `The ${x.falls.length} largest falls for ${esc(idxName)} over 20 trading days in the last five years.` : `De ${x.falls.length} största fallen för ${esc(idxName)} under 20 börsdagar de senaste fem åren.`}</p>` : `<p class="b-note">${esc(idxName)} ${EN ? 'has not fallen more than 5 % in 20 trading days during the period.' : 'har inte fallit mer än 5 % på 20 börsdagar under perioden vi har kurser för.'}</p>`;
  });

  if (!ctx.isEq) return;
  const repP = get.rep().catch(() => null);
  repP.then((rep) => {
    const box = $('#r-fin'); if (!box) return;
    if (!rep || rep.error || (!rep.ttm && !rep.kvartal?.length && !rep.ar?.length)) { box.innerHTML = bErr(rep, 'Datakällan har inga rapportsiffror för bolaget, så vi kan inte visa finansiell styrka.'); $('#r-earn').innerHTML = `<p class="b-note">${EN ? 'Missing.' : 'Saknas.'}</p>`; return; }
    const ar = rep.ar || []; const L0 = rep.kvartal?.length ? rep.kvartal[rep.kvartal.length - 1] : ar[ar.length - 1];
    const T = rep.ttm || ar[ar.length - 1]; const A = ar[ar.length - 1];
    $('#r-finsub').textContent = `${EN ? 'report' : 'rapport'} ${bDate(L0.datum)}`;
    const spark = (vals) => { if (vals.length < 2) return '<span></span>'; const lo = Math.min(...vals), hi = Math.max(...vals); return `<svg viewBox="0 0 60 18" class="r-spark" aria-hidden="true"><path d="${vals.map((v, i) => `${i ? 'L' : 'M'}${(i / (vals.length - 1) * 60).toFixed(1)} ${(16 - ((v - lo) / ((hi - lo) || 1)) * 14).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--muted)" stroke-width="1.5"/></svg>`; };
    box.innerHTML = `<div class="r-fin">${Object.entries(B_FIN).map(([key, c]) => {
      const now = key === 'pay' ? (() => { const src = T.netto != null && T.utd ? T : A && A.netto != null && A.utd ? A : null; return src ? src.netto / Math.abs(src.utd) : null; })() : bFinVal[key](L0, T);
      const ok = now != null && Number.isFinite(now);
      const hist = ar.map((r) => bFinVal[key](r, r)).filter((v) => v != null && Number.isFinite(v));
      const ser = ok && rep.kvartal?.length && A && L0.datum > A.datum ? [...hist, now] : hist;
      const d = ser.length >= 2 ? (ser[ser.length - 1] - ser[0]) / (Math.abs(ser[0]) || 1) : null;
      const dir = d == null ? '' : d > 0.05 ? (EN ? 'rising' : 'stiger') : d < -0.05 ? (EN ? 'falling' : 'sjunker') : (EN ? 'stable' : 'stabil');
      return `<div class="r-finr"><span>${esc(c.n)}${tipMark(c.k, `${ORD[c.k] ? ORD[c.k] + ' ' : ''}${c.rule}`)}</span><b class="num">${ok ? esc(c.f(now)) : miss}</b><span>${ok ? bLevel(key === 'nd' && now < 0 ? 1 : bFinLvl(now, c)) : ''}</span>${spark(ser)}<span class="small faint">${esc(dir)}</span></div>`; }).join('')}</div>
      <p class="b-src">${EN ? 'Balance sheet items from the latest report, results' : 'Balansposter från senaste rapporten, resultat'} ${rep.ttm ? (EN ? 'for the last 12 months' : 'för de senaste 12 månaderna') : `${EN ? 'for the full year' : 'för helåret'} ${esc(bYear(T))}`}. ${EN ? 'The curve shows' : 'Kurvan visar'} ${ar.length ? `${esc(bYear(ar[0]))}–${esc(bYear(A))}` : ''}${rep.kvartal?.length && A && L0.datum > A.datum ? (EN ? ' and now' : ' och nu') : ''}. ${EN ? 'The levels are our own simple limits, hover over a name to see them. Banks and companies with their own finance operations often have higher debts for natural reasons.' : 'Nivåerna är våra egna enkla gränser, håll över namnet för att se dem. Banker och bolag med egen finansverksamhet har ofta högre skulder av naturliga skäl.'} ${EN ? 'Source' : 'Källa'}: ${esc(rep.kalla || 'Yahoo Finance')}.</p>`;
    /* Vinstens stabilitet */
    const q = (rep.kvartal || []).filter((r) => r.oms > 0 && r.rorelse != null).slice(-8).map((r) => ({ d: r.datum, m: (r.rorelse / r.oms) * 100, n: r.netto }));
    const eb = $('#r-earn');
    if (q.length < 2) { eb.innerHTML = `<p class="b-note">${EN ? 'The data source has too few quarterly reports.' : 'Datakällan har för få kvartalsrapporter.'}</p>`; return; }
    const hi = Math.max(1, ...q.map((x) => Math.abs(x.m))); const mean = q.reduce((a, x) => a + x.m, 0) / q.length; const sd = Math.sqrt(q.reduce((a, x) => a + (x.m - mean) ** 2, 0) / (q.length - 1));
    const withN = q.filter((x) => x.n != null);
    eb.innerHTML = `<div class="r-bars">${q.map((x) => `<div title="${esc(bDate(x.d))}"><span class="num">${bn(x.m, 1)}</span><i class="${x.m >= 0 ? '' : 'neg'}" style="height:${Math.max(3, (Math.abs(x.m) / hi) * 100).toFixed(0)}%"></i><span class="faint">${esc(bMon(Number(x.d.slice(5, 7)) - 1))} ${x.d.slice(2, 4)}</span></div>`).join('')}</div>
      ${kv(EN ? 'Quarters with profit' : 'Kvartal med vinst', withN.length ? `${withN.filter((x) => x.n > 0).length} ${EN ? 'of' : 'av'} ${withN.length}` : null)}${kv(EN ? 'Lowest margin' : 'Lägsta marginal', bPct(Math.min(...q.map((x) => x.m))))}${kv(EN ? 'Spread' : 'Spridning', `±${bn(sd, 1)} ${EN ? 'pp' : 'p.e.'}`)}
      <p class="b-src">${EN ? 'Operating profit divided by sales. The month is when the quarter ended. A small spread means an even profit.' : 'Rörelseresultat delat med försäljning. Månaden är när kvartalet slutade. Liten spridning betyder jämn vinst.'}</p>`;
  });
  /* Händelser och signaler */
  Promise.all([get.kal().catch(() => null), isEq ? get.insyn().catch(() => null) : null, isEq ? get.blank().catch(() => null) : null, repP]).then(([kal, ins, bl, rep]) => {
    const box = $('#r-sig'); if (!box) return;
    const today = isoDay(Date.now()); const out = [];
    const sig = (c, n, sub, v) => out.push(`<div class="r-sig"><i class="${c}"></i><span><span>${esc(n)}</span><span class="small faint">${esc(sub)}</span></span><b class="num">${v}</b></div>`);
    if (kal && !kal.error && kal.rapport) { const fut = kal.rapport >= today; const n = daysTo(kal.rapport);
      sig('info', fut ? (EN ? 'Next report' : 'Nästa rapport') : (EN ? 'Latest report' : 'Senaste rapport'), fut ? `${kal.rapportUppskattad ? (EN ? 'Preliminary date. ' : 'Preliminärt datum. ') : ''}${EN ? 'The price often moves more around reports' : 'Kursen brukar röra sig mer runt rapporter'}` : (EN ? 'The date of the next one is not known' : 'Datum för nästa är inte känt'), `${esc(bDate(kal.rapport, false))}${fut ? ` · ${n === 0 ? (EN ? 'today' : 'i dag') : `${EN ? 'in' : 'om'} ${n} ${EN ? 'days' : 'dagar'}`}` : ''}`); }
    else sig('info', EN ? 'Next report' : 'Nästa rapport', EN ? 'No known date' : 'Inget känt datum', miss);
    if (!se && isEq) {
      if (ins && !ins.error && ins.affarer?.length) { const net = (ins.kop.varde || 0) - (ins.salj.varde || 0); sig(net > 0 ? 'up' : net < 0 ? 'down' : 'mut', EN ? 'Insider trading, 12 mo' : 'Insynshandel, 12 mån', ins.kop.antal + ins.salj.antal ? `${EN ? 'Net' : 'Netto'} ${net > 0 ? '+' : net < 0 ? '−' : ''}${mny(Math.abs(net), ins.valuta)}` : (EN ? 'Only grants, gifts and options' : 'Bara tilldelningar, gåvor och optioner'), `${ins.kop.antal} ${EN ? 'buys' : 'köp'} · ${ins.salj.antal} ${EN ? 'sells' : 'sälj'}`); }
      else if (ins && !ins.error && ins.us) sig('mut', EN ? 'Insider trading, 12 mo' : 'Insynshandel, 12 mån', EN ? 'No reported trades' : 'Inga anmälda affärer', '0');
      if (bl?.kort?.andel != null) { const a = bl.kort.andel; sig(a < 2 ? 'up' : a < 5 ? 'warn' : 'down', EN ? 'Short selling' : 'Blankning', EN ? 'Share of the free float' : 'Andel av de fritt handlade aktierna', bPct(a, 2)); }
    }
    if (se) {
      if (ins && !ins.error && !ins.saknas && ins.kop) { const net = (ins.kop.varde || 0) - (ins.salj.varde || 0); sig(net > 0 ? 'up' : net < 0 ? 'down' : 'mut', EN ? 'Insider trading, 12 mo' : 'Insynshandel, 12 mån', ins.kop.antal + ins.salj.antal ? `${EN ? 'Net' : 'Netto'} ${net > 0 ? '+' : net < 0 ? '−' : ''}${mny(Math.abs(net), ins.valuta)}` : (EN ? 'No reported purchases or sales' : 'Inga anmälda köp eller försäljningar'), `${ins.kop.antal} ${EN ? 'buys' : 'köp'} · ${ins.salj.antal} ${EN ? 'sells' : 'sälj'}`); }
      else sig('mut', EN ? 'Insider trading, 12 mo' : 'Insynshandel, 12 mån', ins?.saknas ? (EN ? 'The company was not found in the register' : 'Bolaget hittades inte i registret') : (EN ? 'Could not be fetched right now' : 'Kunde inte hämtas just nu'), miss);
      if (bl && !bl.error) { const b = bl.bolag; sig(!b ? 'up' : b.summa < 2 ? 'up' : b.summa < 5 ? 'warn' : 'down', EN ? 'Short selling' : 'Blankning', b ? `${b.positioner.length} ${EN ? 'investors with at least 0.5 % each' : 'investerare med minst 0,5 % var'}` : (EN ? 'No reported position of 0.5 % or more' : 'Ingen anmäld position på 0,5 % eller mer'), b ? bPct(b.summa, 2) : '0 %'); }
      else sig('mut', EN ? 'Short selling' : 'Blankning', EN ? 'Could not be fetched right now' : 'Kunde inte hämtas just nu', miss);
    }
    const hf = f.find((x) => x[0] === 'Handel'); if (hf) sig(LV[hf[1]].c, EN ? 'Trading' : 'Handel', hf[3], esc(String(hf[2]).replace(/^Omsätter ca /, '').replace(/ per dag$/, EN ? ' a day' : '/dag')));
    if (rep && !rep.error) { const T = rep.ttm || rep.ar?.[rep.ar.length - 1]; const A = rep.ar?.[rep.ar.length - 1]; const src = T && T.netto != null && T.utd ? T : A && A.netto != null && A.utd ? A : null;
      if (src) { const c1 = src.netto / Math.abs(src.utd); const c2 = src.fcf != null ? src.fcf / Math.abs(src.utd) : null; sig(c1 >= 1.5 ? 'up' : c1 >= 1 ? 'warn' : 'down', EN ? 'The dividend' : 'Utdelningen', c2 != null ? `${EN ? 'Free cash flow covers it' : 'Fritt kassaflöde täcker den'} ${bn(c2, 1)} ${EN ? 'times' : 'ggr'}` : '', `${EN ? 'covered' : 'täcks'} ${bn(c1, 1)} ${EN ? 'times by profit' : 'ggr av vinsten'}`); } }
    box.innerHTML = out.join('') + (se ? `<p class="b-src">${EN ? 'Insider trading and short selling from Finansinspektionen.' : 'Insynshandel och blankning från Finansinspektionen.'} <a href="#" data-bgo="insyn">${EN ? 'See all →' : 'Se allt →'}</a></p>` : isEq && (ins?.affarer?.length || bl?.kort) ? `<p class="b-src">${esc(intlSrc(ins || bl))} <a href="#" data-bgo="insyn">${EN ? 'See all →' : 'Se allt →'}</a></p>` : '');
  });
}

/* ---------- Rapporter och nyckeltal ---------- */
function bRapporter(panel, ctx) {
  const { s, st, get } = ctx;
  panel.innerHTML = `
  <nav class="b-jump" aria-label="Delar av rapporter"><a href="#p1">01 Senaste rapporten</a><a href="#p2">02 Kvartal</a><a href="#p3">03 Nyckeltal</a><a href="#p4">04 Per år</a><a href="#p5">05 Räkenskaper</a></nav>
  <div id="p-body">${loading('Hämtar rapportsiffror …')}</div>`;
  Promise.all([get.rep(), get.kal()]).then(([rep, kal]) => {
    const box = $('#p-body'); if (!box) return;
    const c = rep?.valuta;
    const has = rep && !rep.error && (rep.ar?.length || rep.kvartal?.length);
    const today = isoDay(Date.now());
    const kalTxt = !kal || kal.error ? (kal?.error === 'ingen' ? 'Saknas' : 'Kunde inte hämtas just nu') : !kal.rapport ? 'Datum inte känt än' : null;
    const web = safeUrl(s.webb);
    const nextCard = bCard('c3', `${bLabel(kal?.rapport && kal.rapport < today ? 'Senaste rapportdag' : 'Nästa rapport')}<b class="b-big">${kalTxt ? `<span class="faint">${esc(kalTxt)}</span>` : esc(bDate(kal.rapport))}</b>${kal?.rapport && kal.rapport >= today ? `<span class="small muted">${kal.rapportUppskattad ? 'Preliminärt datum · ' : ''}om ${Math.round((new Date(kal.rapport + 'T12:00:00') - Date.now()) / 864e5)} dagar</span>` : ''}<div class="b-links">${web ? `<a href="${esc(web)}" target="_blank" rel="noopener noreferrer">Bolagets webbplats ↗</a>` : ''}<a href="https://finance.yahoo.com/quote/${encodeURIComponent(s.sym)}/financials/" target="_blank" rel="noopener noreferrer">Yahoo Finance ↗</a></div><span class="small faint">Hela rapporterna finns oftast under Investerare på bolagets webbplats.</span>`);
    let h = bH('01', 'Senaste rapporten', has && rep.kvartal?.length ? `Kvartalet som slutade ${esc(bDate(rep.kvartal[rep.kvartal.length - 1].datum))}` : '', 'p1');
    if (has && rep.kvartal?.length) {
      const q = rep.kvartal[rep.kvartal.length - 1];
      const tiles = ['oms', 'marg', 'eps', 'fcf'].map((m) => { const y = bYoY(rep.kvartal, q, B_MET[m].f); const chg = bChange(m, y.a, y.b); return `<div><span class="b-mini-k">${esc(B_MET[m].n)}${tip(B_MET[m].k)}</span><b class="num">${bMiss(y.a == null ? null : B_MET[m].fmt(y.a, c))}</b><span class="small num ${chg ? bTone(chg.v) : 'faint'}">${chg ? `${esc(chg.t)} ${EN ? 'vs' : 'mot'} ${esc(bQ(y.prev))}` : (y.prev ? 'Jämförelse saknas' : 'Samma kvartal i fjol saknas')}</span></div>`; }).join('');
      const say = repSay(rep.kvartal, q);
      h += `<div class="b-grid">${bCard('c9', `<div class="b-tiles5">${tiles}</div>${say ? `<p class="rep-say">${esc(say)}</p>` : ''}<p class="b-src">Jämfört med samma kvartal året innan. Marginaler jämförs i procentenheter. Källa: ${esc(rep.kalla)}.</p>`)}${nextCard}</div>`;
    } else h += `<div class="b-grid">${bCard('c9', bErr(rep, 'Datakällan har inga kvartalssiffror för bolaget.'))}${nextCard}</div>`;
    // Kvartal
    h += bH('02', 'Kvartal för kvartal', has && rep.kvartal?.length ? `${rep.kvartal.length} senaste kvartalen som finns i datakällan` : '', 'p2');
    h += has && rep.kvartal?.length ? `<div class="b-grid">${bCard('c12', `<div class="b-ch"><div class="b-chl">${bLabel('Utveckling per kvartal')}</div><div class="b-segc" role="tablist" aria-label="Mått">${['oms', 'rorelse', 'marg', 'eps', 'fcf'].map((m) => `<button type="button" role="tab" data-qm="${m}" aria-selected="${st.qm === m}">${esc(B_MET[m].n)}</button>`).join('')}</div></div><div id="p-q"></div>`)}</div>` : `<div class="b-grid">${bCard('c12', '<p class="b-note">Kvartalssiffror saknas i datakällan.</p>')}</div>`;
    // Nyckeltal
    h += bH('03', 'Nyckeltal', 'Senaste 12 månaderna', 'p3');
    h += `<div class="b-grid">${bCard('c12', s.nyckeltal?.length ? `<div class="b-ntgrid">${s.nyckeltal.map(([k, v, t]) => `<div><span class="b-mini-k">${esc(k)}${ORD[k] ? tip(k) : tipMark(k, t)}</span><b class="num">${bMiss(v)}</b></div>`).join('')}</div><p class="b-src">Källa: Yahoo Finance. Nyckeltalen visar läget i dag och säger inget om hur aktien går framöver.</p>` : '<p class="b-note">Datakällan har inga nyckeltal för det här värdepappret.</p>')}</div>`;
    // Per år
    h += bH('04', 'Per år', has && rep.ar?.length ? `Helår ${esc(bYear(rep.ar[0]))}–${esc(bYear(rep.ar[rep.ar.length - 1]))}${rep.ttm ? ' och senaste 12 månaderna' : ''}` : '', 'p4');
    h += has && rep.ar?.length ? `<div class="b-grid b-g4">${['oms', 'rorelse', 'marg', 'netmarg', 'eps', 'fcf', 'utd', 'sol'].map((m) => { const ser = bAnnualSeries(rep, m); const lastV = [...ser].reverse().find((x) => x.v != null); return bCard('', `<div class="b-ch">${bLabel(B_MET[m].n, B_MET[m].k)}<b class="num small">${bMiss(lastV?.txt)}</b></div>${bBars(ser, { h: 96 })}`); }).join('')}</div><p class="b-src">Staplarnas tal: ${['Försäljning', 'rörelseresultat', 'kassaflöde och utdelning'].join(', ')} i miljarder ${esc(cur(c))}. Rapportsiffrorna kommer från bolagens redovisning via ${esc(rep.kalla)} och kan skilja något från nyckeltalen ovan, som räknas på ett annat sätt (till exempel andra kvartal eller antal aktier).</p>` : `<div class="b-grid">${bCard('c12', '<p class="b-note">Helårssiffror saknas i datakällan.</p>')}</div>`;
    // Räkenskaper
    h += bH('05', 'Räkenskaper', c ? `Belopp i ${EN ? 'billions' : 'miljarder'} ${esc(cur(c))} om inget annat står` : '', 'p5');
    h += has && rep.ar?.length ? `<div class="b-grid">${bCard('c8', `<div class="b-ch">${bLabel('Sammanställning')}<div class="b-segc" role="tablist" aria-label="Räkenskap">${[['res', 'Resultat'], ['bal', 'Balans'], ['kf', 'Kassaflöde']].map(([k, l]) => `<button type="button" role="tab" data-fs="${k}" aria-selected="${st.fs === k}">${l}</button>`).join('')}</div></div><div id="p-fs"></div>`)}${bCard('c4', `${bLabel('Fritt kassaflöde mot utdelning', 'Fritt kassaflöde')}<div id="p-cash"></div>`)}</div>` : '';
    box.innerHTML = h;
    if (!has) return;
    const drawQ = () => {
      const qb = $('#p-q'); if (!qb || !rep.kvartal?.length) return; const m = st.qm;
      const ser = rep.kvartal.map((r) => ({ l: bQ(r), v: B_MET[m].f(r) })).map((x) => ({ ...x, txt: x.v == null ? '–' : B_MET[m].fmt(x.v, c) }));
      const q = rep.kvartal[rep.kvartal.length - 1]; const y = bYoY(rep.kvartal, q, B_MET[m].f); const chg = bChange(m, y.a, y.b);
      qb.innerHTML = `${bBars(ser, { h: 160 })}<p class="b-src">${chg ? `Senaste kvartalet <b class="${bTone(chg.v)}">${esc(chg.t)}</b> mot samma kvartal året innan. ` : ''}Staplarna visar kvartal efter slutmånad. Källa: ${esc(rep.kalla)}.</p>`;
    };
    const drawFS = () => {
      const fb = $('#p-fs'); if (!fb) return;
      const ROWS = { res: [['Försäljning', 'oms'], ['Bruttoresultat', 'brutto'], ['Rörelseresultat', 'rorelse'], ['Resultat före skatt', 'fore'], ['Nettoresultat', 'netto'], ['Vinst per aktie', 'eps', 'eps']], bal: [['Totala tillgångar', 'tillg'], ['Eget kapital', 'ek'], ['Skulder (lån)', 'skuld'], ['Kassa', 'kassa'], ['Soliditet', 'sol', 'pct']], kf: [['Kassaflöde från rörelsen', 'kassaflode'], ['Investeringar', 'capex'], ['Fritt kassaflöde', 'fcf'], ['Utbetald utdelning', 'utd']] }[st.fs];
      const cols = [...rep.ar.map((r) => ({ l: bYear(r), r }))];
      if (st.fs === 'bal' && rep.kvartal?.length) cols.push({ l: bQ(rep.kvartal[rep.kvartal.length - 1]), r: rep.kvartal[rep.kvartal.length - 1] });
      else if (rep.ttm) cols.push({ l: EN ? '12 m' : '12 mån', r: rep.ttm });
      const val = (r, k, t) => { if (t === 'pct') { const v = bRatio(r.ek, r.tillg); return v == null ? null : v * 100; } return r[k]; };
      const fm = (v, t) => (v == null ? '–' : t === 'eps' ? bn(v, 2) : t === 'pct' ? bPct(v) : bn(v / 1e9, 1));
      fb.innerHTML = `<div class="b-fs" style="--n:${cols.length}"><div class="b-fs-h"><span></span>${cols.map((x) => `<span>${esc(x.l)}</span>`).join('')}<span>${EN ? 'Change' : 'Ändring'}</span></div>${ROWS.map(([n, k, t]) => { const vs = cols.map((x) => val(x.r, k, t)); const a = vs[vs.length - 1]; const b = vs[vs.length - 2]; const ch = t === 'pct' ? (a != null && b != null ? { t: `${a - b >= 0 ? '+' : '−'}${bn(Math.abs(a - b), 1)} pe`, v: a - b } : null) : (a != null && b != null && b > 0 ? { t: bSign((a / b - 1) * 100), v: a / b - 1 } : null); return `<div class="b-fs-r"><span>${esc(n)}${tip(n)}${t === 'eps' ? ` <span class="faint">(${esc(cur(c))})</span>` : ''}</span>${vs.map((v, i) => `<span class="num ${i === vs.length - 1 ? '' : 'muted'}">${fm(v, t)}</span>`).join('')}<span class="num ${ch ? bTone(ch.v) : 'faint'}">${ch ? esc(ch.t) : '–'}</span></div>`; }).join('')}</div><p class="b-src">Ändring = sista kolumnen mot kolumnen före. ${st.fs === 'bal' ? 'Balansen visar läget vid periodens slut.' : rep.ttm ? '12 mån = de fyra senaste kvartalen tillsammans.' : ''} Negativa tal (−) är pengar som gått ut. Källa: ${esc(rep.kalla)}.</p>`;
    };
    const cb = $('#p-cash');
    if (cb) {
      const rows = rep.ar.map((r) => ({ l: bYear(r), a: r.fcf, b: r.utd == null ? null : Math.abs(r.utd) }));
      if (rep.ttm) rows.push({ l: EN ? '12 m' : '12 mån', a: rep.ttm.fcf, b: rep.ttm.utd == null ? null : Math.abs(rep.ttm.utd) });
      const ok = rows.filter((x) => x.a != null || x.b != null);
      if (!ok.length) cb.innerHTML = '<p class="b-note">Saknas i datakällan.</p>';
      else {
        const mx = Math.max(1, ...ok.flatMap((x) => [Math.abs(x.a || 0), x.b || 0]));
        cb.innerHTML = `<div class="b-pairs">${rows.map((x) => `<div><span class="b-pair"><i class="${x.a != null && x.a < 0 ? 'neg' : ''}" style="height:${x.a == null ? 0 : Math.max(2, Math.abs(x.a) / mx * 100).toFixed(0)}%" title="Fritt kassaflöde ${esc(bBig(x.a, c) || 'saknas')}"></i><i class="b" style="height:${x.b == null ? 0 : Math.max(2, x.b / mx * 100).toFixed(0)}%" title="Utdelning ${esc(bBig(x.b, c) || 'saknas')}"></i></span><span class="b-bar-l">${esc(x.l)}</span></div>`).join('')}</div><div class="b-legend"><span><i style="background:var(--up)"></i>Fritt kassaflöde</span><span><i style="background:var(--line)"></i>Utbetald utdelning</span></div><p class="b-src">Är den grå stapeln högre än den gröna betalade bolaget ut mer i utdelning än det fria kassaflödet det året. Röd stapel = negativt kassaflöde.</p>`;
      }
    }
    drawQ(); drawFS();
    box.addEventListener('click', (e) => {
      if (e.target.closest('.tip')) return;
      const q = e.target.closest('[data-qm]'); if (q) { st.qm = q.dataset.qm; box.querySelectorAll('[data-qm]').forEach((b) => b.setAttribute('aria-selected', String(b === q))); drawQ(); return; }
      const f = e.target.closest('[data-fs]'); if (f) { st.fs = f.dataset.fs; box.querySelectorAll('[data-fs]').forEach((b) => b.setAttribute('aria-selected', String(b === f))); drawFS(); }
    });
  });
}

/* ---------- Insyn, kalender, nyheter, om ---------- */
function bInsyn(panel, ctx) {
  panel.innerHTML = `<div class="b-grid">${bCard('c7', `${bLabel('Insynshandel', 'Insynshandel')}<p class="small muted" style="margin:4px 0 10px">Personer i bolagets ledning och styrelse${!ctx.se && !/\./.test(ctx.sym) ? ', och i USA även storägare med över 10 %,' : ''} måste anmäla sina affärer i aktien. Här är de senaste tolv månaderna.</p><div id="i-body" class="stack" style="gap:14px">${loading('Hämtar insynsaffärer …')}</div>`)}${bCard('c5', `${bLabel('Blankning', 'Blankning')}<div id="i-blank" class="stack" style="gap:14px;margin-top:8px">${loading('Hämtar blankning …')}</div>`)}</div>`;
  ctx.get.insyn().then((d) => { const b = $('#i-body'); if (b) b.innerHTML = insynHTML(d); });
  ctx.get.blank().then((d) => { const b = $('#i-blank'); if (b) b.innerHTML = blankHTML(d); });
}
function bKalender(panel, ctx) {
  const { s } = ctx;
  panel.innerHTML = `<div class="b-grid">${bCard('c7', `${bLabel('Kommande och senaste händelser')}<div id="c-list">${loading('Hämtar kalendern …')}</div>`)}${bCard('c5', `${bLabel('Utdelning')}<div id="c-utd">${loading()}</div>`)}</div>`;
  ctx.get.kal().then((k) => {
    const lb = $('#c-list'); if (!lb) return;
    if (!k || k.error) { lb.innerHTML = bErr(k?.error === 'ingen' ? null : k, 'Kalendern kunde inte hämtas just nu.'); $('#c-utd').innerHTML = '<p class="b-note">Saknas.</p>'; return; }
    const today = isoDay(Date.now());
    const ev = [[k.rapport, k.rapport && k.rapport >= today ? 'Nästa rapport' : 'Senaste rapport', 'rep', k.rapportUppskattad ? 'Preliminärt datum' : ''], [k.exUtdelning, 'X-dag för utdelning', 'utd', 'Sista dagen med rätt till utdelning är dagen före.'], [k.utbetalning, 'Utbetalning av utdelning', 'utd', '']].filter((x) => x[0]).sort((a, b) => a[0].localeCompare(b[0]));
    lb.innerHTML = ev.length ? ev.map(([d, t, c, n]) => { const dd = new Date(d + 'T12:00:00'); return `<div class="b-ev ${d < today ? 'past' : ''}"><span class="b-ev-d"><span>${esc(bMon(dd.getMonth()))}</span><b class="num">${dd.getDate()}</b><span class="faint">${dd.getFullYear()}</span></span><span class="grow"><b>${esc(t)}</b>${n ? `<span class="small faint" style="display:block">${esc(n)}</span>` : ''}</span><span class="pill ${c === 'rep' ? 'info' : 'up'}">${c === 'rep' ? 'Rapport' : 'Utdelning'}</span><span class="small faint num">${d >= today ? `${EN ? 'in' : 'om'} ${Math.round((dd - Date.now()) / 864e5)} ${EN ? 'd' : 'dagar'}` : ''}</span></div>`; }).join('') + `<a class="b-more" href="/portfolj?flik=kalender" data-link>Kalender för alla dina aktier →</a>` : '<p class="b-note">Datakällan har inga kända datum för bolaget just nu.</p>';
    $('#c-utd').innerHTML = `<div class="b-kv"><span>Utdelning per aktie och år</span><b class="num">${k.utdelningPerAktie != null ? `${bn(k.utdelningPerAktie, 2)} ${esc(cur(k.valuta || s.valuta))}` : '<span class="faint">Saknas</span>'}</b></div><div class="b-kv"><span>Direktavkastning${tip('Direktavkastning')}</span><b class="num">${k.direktavkastning != null ? bPct(k.direktavkastning, 2) : '<span class="faint">Saknas</span>'}</b></div><div class="b-kv"><span>X-dag</span><b class="num">${k.exUtdelning ? esc(bDate(k.exUtdelning)) : '<span class="faint">Saknas</span>'}</b></div><p class="b-src">Källa: ${esc(k.kalla || 'Yahoo Finance')}. Datumen kan ändras, kontrollera hos bolaget.</p>`;
  });
}
async function bNyheter(panel, ctx) {
  const { s, sym } = ctx;
  // Bolagsmeddelanden från Nasdaq Nordic: Stockholm, Köpenhamn och Helsingfors
  const md = (ctx.se || /\.(CO|HE)$/.test(sym)) && ctx.isEq;
  panel.innerHTML = `<div class="b-grid">${md ? bCard('c12', `${bLabel(EN ? 'Company announcements and the price reaction' : 'Bolagets meddelanden och kursreaktionen')}<div id="b-md">${loading(EN ? 'Fetching announcements …' : 'Hämtar meddelanden …')}</div>`) : ''}${bCard('c12', `${bLabel(`Senaste om ${s.namn}`)}<div id="ai-sum"></div><div id="bolagnews">${loading('Hämtar nyheter …')}</div>`)}</div>`;
  if (md) bMeddelanden(ctx);
  aiSummary(sym, s.namn);
  const n = await ctx.get.news(); const box = $('#bolagnews'); if (!box) return;
  const items = (n?.items || []).map((x) => prepNews(x, null, sym));
  box.innerHTML = items.length ? `<div>${items.slice(0, 15).map((it) => `
    <div class="row-link" style="align-items:flex-start">
      <span class="small muted num" style="width:96px;flex:none;padding-top:2px">${esc(it.tidTxt)}</span>
      <span class="grow"><span style="display:block;font-weight:500">${newsTitle(it)}</span><span class="small muted src">${it.amne ? `<span class="pill news-topic t-${esc(it.amne)}">${esc(it.amne)}</span> ` : ''}${flag(it.land)}${esc(it.kalla)}</span></span>
    </div>`).join('')}</div>` : `<p class="b-note">${n?.error ? esc(errText(n)) : n?.ingenAtkomst ? 'Inga nyheter om bolaget hittades just nu.' : 'Inga nyheter om bolaget de senaste två veckorna.'}</p>`;
}
/* ================= Bolagsmeddelanden från Nasdaq Nordic, med kursreaktion ================= */
// Varje meddelande visas med hur aktien rörde sig: från stängningen före meddelandet till stängningen efter.
// Ingen tolkning, bara rörelsen. Index samma dagar visas bredvid så att man ser om hela börsen rörde sig.
const getMdd = (namn, marknad = 'se') => api('/api/meddelanden?sprak=' + (EN ? 'en' : 'sv') + (namn ? '&namn=' + encodeURIComponent(namn) : marknad === 'nord' ? '&marknad=nord' : ''), (namn ? 15 : 5) * 60e3);
// Grupper för filtret. Kategorierna kommer från Nasdaq, på svenska eller engelska.
const MD_GROUPS = [
  ['rapport', ['Rapporter', 'Reports'], /rapport|report|bokslut|annual|interim|half.?year|quarter|årsredovisning/i, '#60A5FA'],
  ['insider', ['Insiderinformation', 'Inside information'], /insider/i, '#FF5A00'],
  ['ledning', ['Ledning och stämma', 'Management and meetings'], /stämma|meeting|styrelse|board|ledning|management|revisor|auditor|valberedning|nomination/i, '#A78BFA'],
  ['rutin', ['Återköp och rutin', 'Buybacks and routine'], /återköpta|buy.?back|repurchase|nav\b|nav kurs|rösträtter|voting rights|antal aktier|number of shares/i, '#6B6F76']
];
const mdLbl = (g) => g[1][EN ? 1 : 0];
const mdGroup = (k) => (MD_GROUPS.find((g) => g[2].test(k || '')) || ['nyhet', ['Nyheter och ordrar', 'News and orders'], null, '#4CC38A']);
const mdWhen = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const y = d.toLocaleDateString('sv-SE', { year: 'numeric', timeZone: 'Europe/Stockholm' }); return when(iso) + (y !== String(new Date().getFullYear()) ? ' ' + y : ''); };
// Svensk dag och minut för en tidpunkt
const stoParts = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }; };
const CLOSE_MIN = 17 * 60 + 30;
// Kursreaktionen: senaste stängning före meddelandet och första stängningen efter
// closeMin: när börsen stänger i svensk tid (Stockholm 17:30, USA 22:00)
function mdReact(P, I, iso, closeMin = CLOSE_MIN) {
  if (!P?.length || !iso) return null;
  const a = stoParts(new Date(iso).getTime());
  const days = P.map((p) => bKey(p[0]));
  let b = -1; for (let i = 0; i < P.length; i++) { if (days[i] < a.day || (days[i] === a.day && a.min >= closeMin)) b = i; else break; }
  if (b < 0) return null;
  const after = b + 1 < P.length ? b + 1 : null;
  const today = stoParts(Date.now());
  const live = after != null && days[after] === today.day && today.min < closeMin;
  const pct = after != null ? (P[after][1] / P[b][1] - 1) * 100 : null;
  let idx = null;
  if (after != null && I?.length) { const im = new Map(I.map((p) => [bKey(p[0]), p[1]])); const i0 = im.get(days[b]); const i1 = im.get(days[after]); if (i0 && i1) idx = (i1 / i0 - 1) * 100; }
  return { b, after, pct, idx, live };
}
// Litet diagram: några dagar före och efter, med meddelandet markerat
function mdSpark(P, r) {
  if (!r) return '';
  const end = r.after ?? r.b; const i0 = Math.max(0, r.b - 7); const i1 = Math.min(P.length - 1, end + 7);
  const pts = P.slice(i0, i1 + 1); if (pts.length < 2) return '';
  const W = 100; const H = 34; const lo = Math.min(...pts.map((p) => p[1])); const hi = Math.max(...pts.map((p) => p[1])); const span = hi - lo || hi * 0.01 || 1;
  const X = (i) => ((i - i0) / (i1 - i0 || 1)) * W; const Y = (v) => 3 + (1 - (v - lo) / span) * (H - 6);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${X(i0 + k).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const c = r.pct == null ? 'var(--muted)' : r.pct >= 0 ? 'var(--up)' : 'var(--down)';
  const xm = X(r.after != null ? (r.b + r.after) / 2 : r.b);
  const seg = r.after != null ? `<path d="M${X(r.b).toFixed(1)} ${Y(P[r.b][1]).toFixed(1)}L${X(r.after).toFixed(1)} ${Y(P[r.after][1]).toFixed(1)}" stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="${X(r.after).toFixed(1)}" cy="${Y(P[r.after][1]).toFixed(1)}" r="2.6" fill="${c}"/>` : '';
  return `<svg class="md-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="0" y2="${H}" stroke="var(--muted)" stroke-dasharray="2 2" stroke-opacity=".6"/><path d="${line}" fill="none" stroke="var(--muted)" stroke-opacity=".75" stroke-width="1.3"/>${seg}</svg>`;
}
function mdPxHTML(P, I, iso, idxName = 'OMXS30', closeMin = CLOSE_MIN) {
  const r = mdReact(P, I, iso, closeMin);
  if (!r) return `<span class="md-pxt faint small">${EN ? 'Price missing' : 'Kurs saknas'}</span>`;
  const txt = r.pct == null ? `<span class="faint small">${EN ? 'No trading since' : 'Ingen handel sedan dess'}</span>`
    : `<b class="num ${tone(r.pct)}">${esc(pct(r.pct, 1))}</b><span class="small faint">${r.live ? (EN ? 'so far today' : 'hittills i dag') : (EN ? 'the stock' : 'aktien')}${r.idx != null ? ` · ${esc(idxName)} ${esc(pct(r.idx, 1))}` : ''}</span>`;
  return `${mdSpark(P, r)}<span class="md-pxt">${txt}</span>`;
}
function mdRow(it, opt = {}) {
  const g = mdGroup(it.kategori); const u = safeUrl(it.lank);
  return `<article class="md-row" data-mdid="${esc(it.id)}"${opt.sym ? ` data-mdsym="${esc(opt.sym)}"` : ''} style="--c:${g[3]}">
    <div class="md-main">
      <div class="md-meta small"><span class="md-cat" data-noi18n>${esc(it.kategori && it.kategori.length <= 32 ? it.kategori : mdLbl(g))}</span>${opt.showCo ? (opt.sym ? `<a class="md-co" href="/bolag/${encodeURIComponent(opt.sym)}" data-link data-noi18n>${esc(ovName(opt.sym))}</a>` : `<span class="md-co" data-noi18n>${esc(it.bolag)}</span>`) : ''}<span class="faint num">${esc(mdWhen(it.tid))}</span></div>
      ${u ? `<a class="md-title" href="${esc(u)}" target="_blank" rel="noopener noreferrer" data-noi18n>${esc(it.rubrik)}<span class="sr-only">${EN ? ' (opens in a new tab)' : ' (öppnas i ny flik)'}</span></a>` : `<span class="md-title" data-noi18n>${esc(it.rubrik)}</span>`}
    </div>
    <div class="md-px" aria-label="${EN ? 'Price reaction' : 'Kursreaktion'}">${opt.px ?? (opt.sym || opt.pending ? '<span class="md-skel"></span>' : '')}</div>
    ${opt.sym && it.tid ? `<div class="md-mer">${merBtn({ sym: opt.sym, tid: it.tid, rubrik: it.rubrik, grupp: mdGroup(it.kategori)[0], bolag: it.bolag, id: it.id })}</div>` : ''}
  </article>`;
}
/* ================= Visa mer om en nyhet ================= */
// Ord som ofta står i börsnyheter, med en förklaring på en mening
const NEWS_ORD = [
  [/vinstvarning|profit warning/i, ['Vinstvarning', 'Profit warning'], ['Bolaget säger i förväg att resultatet blir sämre än väntat.', 'The company says in advance that the result will be worse than expected.']],
  [/delårsrapport|kvartalsrapport|interim report|quarterly report|\bq[1-4]\b/i, ['Delårsrapport', 'Interim report'], ['Bolagets redovisning för ett kvartal eller halvår: försäljning, vinst och utsikter.', 'The company’s accounts for a quarter or half-year: sales, profit and outlook.']],
  [/bokslutskommuniké|year-end report/i, ['Bokslutskommuniké', 'Year-end report'], ['Den första sammanfattningen av hela räkenskapsåret, före årsredovisningen.', 'The first summary of the whole financial year, before the annual report.']],
  [/rörelseresultat|rörelsemarginal|operating (income|profit|margin)|\bebit\b/i, ['Rörelseresultat', 'Operating profit'], ['Vinsten från själva verksamheten, före räntor och skatt. Marginalen är den delen av försäljningen.', 'Profit from the business itself, before interest and tax. The margin is that share of sales.']],
  [/orderingång|order intake/i, ['Orderingång', 'Order intake'], ['Värdet av nya beställningar under perioden. Visar ofta hur försäljningen kan bli framöver.', 'The value of new orders in the period. Often shows what future sales may look like.']],
  [/återköp|buy.?back|repurchase/i, ['Återköp', 'Buyback'], ['Bolaget köper tillbaka egna aktier. Då blir det färre aktier och varje aktie äger en större del av bolaget.', 'The company buys back its own shares, so each remaining share owns a larger part of the company.']],
  [/nyemission|riktad emission|företrädesemission|share issue|rights issue|directed issue/i, ['Nyemission', 'Share issue'], ['Bolaget tar in pengar genom att ge ut nya aktier. Befintliga ägares andel blir mindre om de inte köper.', 'The company raises money by issuing new shares. Existing owners’ stake shrinks if they do not buy.']],
  [/insiderinformation|inside information/i, ['Insiderinformation', 'Inside information'], ['Information som kan påverka kursen och som bolaget måste offentliggöra direkt.', 'Information that can move the price and must be published immediately.']],
  [/utdelning|dividend/i, ['Utdelning', 'Dividend'], ['Den del av vinsten som betalas ut till ägarna.', 'The part of profit paid out to the owners.']],
  [/förvärv|uppköp|acquisition|acquire|takeover|\bbud\b|offer for/i, ['Förvärv', 'Acquisition'], ['Ett bolag köper ett annat bolag eller en del av det.', 'A company buys another company or part of one.']],
  [/riktkurs|price target/i, ['Riktkurs', 'Price target'], ['En analytikers bedömning av vad aktien kan vara värd om ett år. Ingen garanti och ofta fel.', 'An analyst’s view of what the share may be worth in a year. No guarantee and often wrong.']],
  [/blankning|short (position|selling)|kortsälj/i, ['Blankning', 'Short selling'], ['Någon lånar aktier och säljer dem i hopp om att kunna köpa tillbaka billigare.', 'Someone borrows shares and sells them hoping to buy them back cheaper.']],
  [/årsstämma|extra bolagsstämma|annual general meeting|\bagm\b|\begm\b/i, ['Bolagsstämma', 'General meeting'], ['Mötet där ägarna röstar om till exempel utdelning och styrelse.', 'The meeting where owners vote on for example dividends and the board.']],
  [/likviditet|liquidity/i, ['Likviditet', 'Liquidity'], ['Hur mycket pengar bolaget har tillgängligt för att betala sina räkningar.', 'How much cash the company has available to pay its bills.']]
];
const newsWords = (t) => NEWS_ORD.filter(([re]) => re.test(String(t || ''))).slice(0, 3).map(([, n, d]) => [n[EN ? 1 : 0], d[EN ? 1 : 0]]);
// Större diagram: tre veckor före och en vecka efter, med nyheten markerad
function merChart(P, r) {
  if (!r) return '';
  const end = r.after ?? r.b; const i0 = Math.max(0, r.b - 15); const i1 = Math.min(P.length - 1, end + 5);
  const pts = P.slice(i0, i1 + 1); if (pts.length < 2) return '';
  const W = 320; const H = 90; const lo = Math.min(...pts.map((p) => p[1])); const hi = Math.max(...pts.map((p) => p[1])); const span = hi - lo || hi * 0.01 || 1;
  const X = (i) => 4 + ((i - i0) / (i1 - i0 || 1)) * (W - 8); const Y = (v) => 6 + (1 - (v - lo) / span) * (H - 12);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${X(i0 + k).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const c = r.pct == null ? 'var(--muted)' : r.pct >= 0 ? 'var(--up)' : 'var(--down)';
  const xm = X(r.after != null ? (r.b + r.after) / 2 : r.b);
  const seg = r.after != null ? `<path d="M${X(r.b).toFixed(1)} ${Y(P[r.b][1]).toFixed(1)}L${X(r.after).toFixed(1)} ${Y(P[r.after][1]).toFixed(1)}" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="${X(r.after).toFixed(1)}" cy="${Y(P[r.after][1]).toFixed(1)}" r="3.4" fill="${c}"/>` : '';
  return `<svg class="nm-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="0" y2="${H}" stroke="var(--accent,#FF5A00)" stroke-dasharray="3 3"/><path d="${line}" fill="none" stroke="var(--ink-2,#A9ABB1)" stroke-width="1.6"/>${seg}</svg>`;
}
const merBtn = (o) => `<button type="button" class="linkbtn small nm-btn" data-nmer data-sym="${esc(o.sym)}" data-tid="${esc(o.tid)}" data-rubrik="${esc(o.rubrik)}" data-grupp="${esc(o.grupp || '')}" data-bolag="${esc(o.bolag || '')}" data-id="${esc(o.id || '')}" aria-expanded="false">${EN ? 'Show more' : 'Visa mer'}</button>`;
async function merFill(btn) {
  const host = btn.closest('.md-row, .news-item'); if (!host) return;
  let panel = host.querySelector('.nm-panel');
  if (panel) { const open = panel.hidden; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? (EN ? 'Show less' : 'Visa mindre') : (EN ? 'Show more' : 'Visa mer'); return; }
  panel = document.createElement('div'); panel.className = 'nm-panel'; panel.innerHTML = loading(EN ? 'Loading …' : 'Hämtar …');
  ((host.classList.contains('news-item') && btn.closest('.news-item > *')) || host).appendChild(panel); btn.setAttribute('aria-expanded', 'true'); btn.textContent = EN ? 'Show less' : 'Visa mindre';
  const h = await merHTML(btn.dataset);
  if (panel.isConnected) panel.innerHTML = h;
}
// Ord i rubriken, kursreaktionen med diagram och "Senast det hände". Används av Visa mer och nyhetspanelen.
async function merHTML({ sym, tid, rubrik, grupp, bolag, id }, opt = {}) {
  const m = mktOf(sym) || { close: CLOSE_MIN, idx: '^OMX', idxNamn: 'OMXS30' };
  const [c, I] = await Promise.all([api(`/api/chart?s=${encodeURIComponent(sym)}&r=1y`, 60 * 60e3).then(bOnePerDay).catch(() => null), api(`/api/chart?s=${encodeURIComponent(m.idx)}&r=1y`, 60 * 60e3).then(bOnePerDay).catch(() => null)]);
  const P = c?.punkter; const r = P ? mdReact(P, I?.punkter, tid, m.close) : null;
  const words = newsWords(rubrik);
  let h = '';
  if (words.length && !opt.utanOrd) h += `<div class="nm-sec"><span class="label-up">${EN ? 'Words in the headline' : 'Ord i rubriken'}</span>${words.map(([n, d]) => `<p class="nm-ord"><b>${esc(n)}</b> ${esc(d)}</p>`).join('')}</div>`;
  h += `<div class="nm-sec"><span class="label-up">${EN ? 'How the market reacted' : 'Så tog marknaden emot den'}</span>${r ? `${merChart(P, r)}<p class="small" style="margin:4px 0 0">${r.pct != null ? `<b class="num ${tone(r.pct)}">${esc(pct(r.pct, 1))}</b> ${r.live ? (EN ? 'so far today' : 'hittills i dag') : (EN ? 'from the close before to the close after' : 'från stängningen före till stängningen efter')}${r.idx != null ? ` · ${esc(m.idxNamn)} ${esc(pct(r.idx, 1))}` : ''}` : (EN ? 'No trading since the news.' : 'Ingen handel sedan nyheten.')}</p>` : `<p class="small muted" style="margin:0">${EN ? 'The price reaction is missing.' : 'Kursreaktionen saknas.'}</p>`}</div>`;
  // Senast det hände: samma sorts meddelande från bolaget tidigare, med hur aktien rörde sig
  if (sym.endsWith('.ST') && (grupp === 'rapport' || grupp === 'insider') && bolag && P) {
    const md = await getMdd(bolag).catch(() => null);
    const prev = (md?.items || []).filter((it) => it.id !== id && it.tid < tid && mdGroup(it.kategori)[0] === grupp).slice(0, 4)
      .map((it) => ({ it, r: mdReact(P, I?.punkter, it.tid, m.close) })).filter((x) => x.r?.pct != null);
    if (prev.length) {
      const mx = Math.max(...prev.map((x) => Math.abs(x.r.pct)), 0.5); const avg = prev.reduce((s, x) => s + Math.abs(x.r.pct), 0) / prev.length;
      h += `<div class="nm-sec"><span class="label-up or">${EN ? 'Last times' : 'Senast det hände'}</span>${prev.map((x) => `<div class="nm-bar"><span class="small faint">${esc(mdWhen(x.it.tid))}</span><span class="nm-track"><span class="nm-fill ${x.r.pct >= 0 ? 'up' : 'down'}" style="${x.r.pct >= 0 ? 'left:50%' : `right:50%`};width:${(Math.abs(x.r.pct) / mx) * 50}%"></span></span><b class="num ${tone(x.r.pct)}">${esc(pct(x.r.pct, 1))}</b></div>`).join('')}<p class="small faint" style="margin:6px 0 0">${EN ? `On average the stock moved ${bn(avg, 1)} % the day after.` : `I snitt rörde sig aktien ${bn(avg, 1)} % dagen efter.`} ${EN ? 'History says nothing about the next time.' : 'Historiken säger inget om nästa gång.'}</p></div>`;
    }
  }
  return h;
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-nmer]'); if (b) merFill(b); });

const MD_NOTE = () => `<p class="small faint md-note">${EN ? 'Source: company announcements via Nasdaq Nordic. The price shows the move from the close before the announcement to the close after. Other news the same day can also affect the price.' : 'Källa: bolagens meddelanden via Nasdaq Nordic. Kursen visar rörelsen från stängningen före meddelandet till stängningen efter. Andra nyheter samma dag kan också påverka kursen.'}</p>`;

// Bolagssidan: meddelanden med kursreaktion
async function bMeddelanden(ctx) {
  const box = $('#b-md'); if (!box) return;
  const d = await getMdd(ctx.s.namn).catch(() => null); if (!$('#b-md')) return;
  const items = d && !d.error ? d.items || [] : null;
  if (!items) { box.innerHTML = `<p class="b-note">${EN ? 'The announcements could not be fetched right now.' : 'Meddelandena kunde inte hämtas just nu.'}</p>`; return; }
  if (!items.length) { box.innerHTML = `<p class="b-note">${EN ? 'No announcements from the company found in the last year.' : 'Inga meddelanden från bolaget hittades det senaste året.'}</p>`; return; }
  let filt = 'alla'; const list = items;
  const draw = (P, I) => {
    const shown = list.filter((x) => (filt === 'alla' ? mdGroup(x.kategori)[0] !== 'rutin' : filt === 'allt' ? true : mdGroup(x.kategori)[0] === filt)).slice(0, 15);
    const groups = MD_GROUPS.filter((g) => list.some((x) => mdGroup(x.kategori)[0] === g[0]));
    box.innerHTML = `<div class="chips md-filt">${[['alla', EN ? 'Important' : 'Viktiga'], ...groups.filter((g) => g[0] !== 'rutin').map((g) => [g[0], mdLbl(g)]), ['allt', EN ? 'All' : 'Alla, även rutin']].map(([k, t]) => `<button type="button" class="chip-btn" data-noi18n data-mdf="${k}" aria-pressed="${k === filt}">${esc(t)}</button>`).join('')}</div>
      <div class="md-list">${shown.map((it) => mdRow(it, { sym: ctx.sym, px: P ? mdPxHTML(P, I, it.tid, ctx.idxName, mktOf(ctx.sym)?.close) : undefined, pending: !P })).join('') || `<p class="b-note">${EN ? 'Nothing in this category.' : 'Inget i den här kategorin.'}</p>`}</div>${MD_NOTE()}`;
  };
  draw(null, null);
  const [px, ix] = await Promise.all([ctx.get.px().catch(() => null), ctx.get.idx().catch(() => null)]);
  const P = px?.punkter || null; const I = ix?.punkter || null;
  draw(P, I);
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-mdf]'); if (!b) return; filt = b.dataset.mdf; draw(P, I); });
}

// Nyhetssidan: alla bolag. Bolagets namn hos Nasdaq kopplas till rätt aktie via listan med alla svenska aktier.
const normCo = (n) => String(n || '').toLowerCase().replace(/\(publ\.?\)/g, ' ').replace(/[,.()"'&]/g, ' ').replace(/\b(ab|aktiebolag|aktiebolaget|publ|asa|oyj|a\/s|plc|inc|corp|ltd|sa|nv|ag|se|ser|class|series)\b/g, ' ').replace(/\b[ab]\b$/g, ' ').replace(/\s+/g, ' ').trim();
const MD_MAP = {};
async function mdSymMap(mk = 'se') {
  if (MD_MAP[mk]) return MD_MAP[mk];
  const d = await api('/api/aktier?m=' + mk, 10 * 60e3).catch(() => null); const m = new Map();
  const put = (k, a) => { if (!k) return; const o = m.get(k); if (!o || (a.oms || 0) > (o.oms || 0)) m.set(k, a); };
  for (const a of d?.aktier || []) { const n = String(a.namn).replace(/\s+ser\.?\s*[A-Z]$/i, '').replace(/,?\s*[A-Z]-aktie$/i, ''); put(normCo(n), a); if (mdSig(n)) put('#' + mdSig(n), a); }
  MD_MAP[mk] = m; return m;
}
const MD_SIGFILL = new Set(['h', 'm', 'l', 'lm', 'the', 'telefonaktiebolaget', 'telefonab', 'holding', 'holdings', 'group', 'gruppen', 'koncernen', 'b', 'a', 'abp', 'oyj']);
const mdSig = (n) => normCo(n).split(' ').filter((w) => w && !MD_SIGFILL.has(w)).sort().join(' ');
const MD_FILL = new Set(['h', 'm', 'lm', 'the', 'telefonaktiebolaget', 'holding', 'holdings', 'group', 'gruppen', 'koncernen', 'svenska', 'sverige', 'sweden', 'international', 'b', 'a']);
// Exakt namn först, annars samma regel som för insyn: det kortare namnet ingår i det längre och resten är allmänna ord
const mdSymOf = (map, co) => {
  const k = normCo(co); if (!k) return null; const hit = map.get(k) || (mdSig(co) ? map.get('#' + mdSig(co)) : null); if (hit) { rememberName(hit.sym, hit.namn); return hit.sym; }
  const x = k.split(' ');
  for (const [key, a] of map) { if (key[0] === '#') continue; const y = key.split(' '); const [s, l] = x.length <= y.length ? [x, y] : [y, x]; if (s.some((w) => w.length >= 4) && s.every((w) => l.includes(w)) && l.filter((w) => !s.includes(w)).every((w) => MD_FILL.has(w))) { rememberName(a.sym, a.namn); return a.sym; } }
  return null;
};

async function mdNyheter(state) {
  const list = $('#newslist'); if (!list) return;
  list.innerHTML = loading(EN ? 'Fetching announcements …' : 'Hämtar meddelanden …');
  const mk = state.marknad || 'se';
  const [d, map] = await Promise.all([getMdd(null, mk).catch(() => null), mdSymMap(mk)]);
  if (!$('#newslist') || state.region !== 'md' || (state.marknad || 'se') !== mk) return;
  if (!d || d.error) { list.innerHTML = `<div class="empty">${EN ? 'The announcements could not be fetched right now.' : 'Meddelandena kunde inte hämtas just nu.'}</div>`; return; }
  const mine = new Set(mySyms().all);
  const items = (d.items || []).map((it) => ({ ...it, sym: mdSymOf(map, it.bolag) }));
  let filt = 'alla';
  const draw = () => {
    const shown = items.filter((x) => { const g = mdGroup(x.kategori)[0]; return filt === 'alla' ? g !== 'rutin' : filt === 'allt' ? true : filt === 'mina' ? mine.has(x.sym) : g === filt; });
    $('#news-status').innerHTML = items.length ? liveTag(d.hamtad) : '';
    $('#news-count').textContent = String(shown.length);
    const times = items.map((n) => n.tid).sort(); $('#news-range').textContent = items.length ? `${EN ? 'Latest' : 'Senaste'} ${when(times[times.length - 1])}, ${EN ? 'oldest' : 'äldsta'} ${when(times[0])}` : '';
    const chips = [['alla', EN ? 'Important' : 'Viktiga'], ...(mine.size ? [['mina', EN ? 'My stocks' : 'Mina aktier']] : []), ...MD_GROUPS.filter((g) => g[0] !== 'rutin').map((g) => [g[0], mdLbl(g)]), ['nyhet', EN ? 'News and orders' : 'Nyheter och ordrar'], ['allt', EN ? 'All, incl. routine' : 'Alla, även rutin']];
    $('#newsfilter').innerHTML = `<span class="seg-mk">${[['se', EN ? 'Sweden' : 'Sverige'], ['nord', EN ? 'Copenhagen and Helsinki' : 'Köpenhamn och Helsingfors']].map(([k, t]) => `<button type="button" class="chip-btn" data-noi18n data-mdm="${k}" aria-pressed="${k === mk}">${esc(t)}</button>`).join('')}</span>` + chips.map(([k, t]) => `<button type="button" class="chip-btn" data-noi18n data-mdf="${k}" aria-pressed="${k === filt}">${esc(t)}</button>`).join('');
    $('#news-help').innerHTML = mk === 'nord' ? (EN ? 'Announcements from companies on Nasdaq Copenhagen and Helsinki. Oslo is not included, the exchange is not part of Nasdaq. <b>Important</b> hides buybacks and other routine notices.' : 'Meddelanden från bolag på Nasdaq Köpenhamn och Helsingfors. Oslo är inte med, börsen hör inte till Nasdaq. <b>Viktiga</b> döljer återköp och andra rutinmeddelanden.') : (EN ? 'Announcements from companies on the Stockholm Stock Exchange and First North. <b>Important</b> hides buybacks and other routine notices.' : 'Meddelanden från bolag på Stockholmsbörsen och First North. <b>Viktiga</b> döljer återköp och andra rutinmeddelanden.');
    list.innerHTML = shown.length ? `<section class="card md-card">${shown.map((it) => mdRow(it, { sym: it.sym, showCo: true })).join('')}${MD_NOTE()}</section>` : `<div class="empty">${EN ? 'Nothing in this category right now.' : 'Inget i den här kategorin just nu.'}</div>`;
    watchPx();
  };
  // Kurserna hämtas först när raden syns, och bara en gång per aktie
  const cache = new Map(); const idxC = new Map();
  const getIdx = (ix) => { if (!idxC.has(ix)) idxC.set(ix, api(`/api/chart?s=${encodeURIComponent(ix)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null)); return idxC.get(ix); };
  const fill = async (row) => {
    const sym = row.dataset.mdsym; const it = items.find((x) => x.id === row.dataset.mdid); if (!sym || !it) return;
    const m = mktOf(sym) || { close: CLOSE_MIN, idx: '^OMX', idxNamn: 'OMXS30' };
    if (!cache.has(sym)) cache.set(sym, api(`/api/chart?s=${encodeURIComponent(sym)}&r=1m`, 15 * 60e3).then(bOnePerDay).catch(() => null));
    const [c, ix] = await Promise.all([cache.get(sym), getIdx(m.idx)]);
    const el = row.querySelector('.md-px'); if (el) el.innerHTML = c?.punkter ? mdPxHTML(c.punkter, ix?.punkter, it.tid, m.idxNamn, m.close) : `<span class="md-pxt faint small">${EN ? 'Price missing' : 'Kurs saknas'}</span>`;
  };
  let io = null;
  const watchPx = () => {
    io?.disconnect(); const rows = [...document.querySelectorAll('#newslist .md-row[data-mdsym]')];
    if (!('IntersectionObserver' in window)) { rows.forEach(fill); return; }
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), { rootMargin: '200px 0px' });
    rows.forEach((r) => io.observe(r));
  };
  $('#newsfilter').onclick = (e) => { const mm = e.target.closest('[data-mdm]'); if (mm && mm.dataset.mdm !== mk) { state.marknad = mm.dataset.mdm; mdNyheter(state); return; } const b = e.target.closest('[data-mdf]'); if (!b) return; filt = b.dataset.mdf; draw(); };
  draw();
}

/* ================= Tidshorisont, kursläge och börsen just nu ================= */
// Tidshorisont: varje månad i kurshistoriken räknas som en tänkt köpdag. Sedan: hur hade det gått efter 1, 3, 5 och 10 år?
// Bygger på månadskurser utan utdelningar. Beskriver historiken, inte framtiden.
const HZ_Y = [1, 3, 5, 10];
const hzMed = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
function hzCalc(P) {
  const pts = (P || []).filter((p) => Number.isFinite(p[1]) && p[1] > 0);
  return HZ_Y.map((y) => {
    const m = y * 12; const rs = [];
    for (let i = 0; i + m < pts.length; i++) rs.push((pts[i + m][1] / pts[i][1] - 1) * 100);
    if (rs.length < 12) return { y, n: rs.length };
    rs.sort((a, b) => a - b);
    return { y, n: rs.length, neg: (rs.filter((x) => x < 0).length / rs.length) * 100, worst: rs[0], med: hzMed(rs), best: rs[rs.length - 1] };
  });
}
const hzNeg = (p) => (p === 0 ? '0 %' : p < 1 ? (EN ? 'under 1 %' : 'under 1 %') : `${bn(p, 0)} %`);
const hzNegShort = (p) => (p > 0 && p < 1 ? '<1 %' : hzNeg(p));
const hzYr = (y) => (EN ? `${y} year${y > 1 ? 's' : ''}` : `${y} år`);
const getHz = (sym) => api(`/api/chart?s=${encodeURIComponent(sym)}&r=max`, 6 * 3600e3);
const hzMonth = (t) => new Date(t * 1000).toLocaleDateString(EN ? 'en-GB' : 'sv-SE', { month: 'long', year: 'numeric', timeZone: 'Europe/Stockholm' });

// Riskfliken: hela tidshorisonten
async function hzRisk(ctx) {
  const box = $('#r-hz'); if (!box) return;
  const isF = /^0P/.test(ctx.s.sym) || !ctx.isEq; const who = isF ? (EN ? 'the fund' : 'fonden') : esc(ovName(ctx.s.sym));
  const d = await getHz(ctx.s.sym).catch(() => null); if (!$('#r-hz')) return;
  const P = (d?.punkter || []).filter((p) => p[1] > 0);
  const rows = hzCalc(P); const ok = rows.filter((r) => r.neg != null);
  if (!ok.length) { box.innerHTML = `<p class="b-note">${EN ? 'Too short price history. At least two years of monthly prices are needed.' : 'För kort kurshistorik. Det behövs minst två års månadskurser.'}</p>`; return; }
  const lo = Math.min(-10, ...ok.map((r) => r.worst)); const hi = Math.max(10, ...ok.map((r) => r.best)); const W = 240;
  const X = (v) => ((v - lo) / (hi - lo)) * W;
  const span = (r) => `<svg class="hz-spn" width="${W}" height="22" viewBox="0 0 ${W} 22" aria-hidden="true"><line x1="${X(0).toFixed(1)}" x2="${X(0).toFixed(1)}" y1="0" y2="22" stroke="var(--muted)" stroke-opacity=".6" stroke-dasharray="2 3"/><line x1="${X(r.worst).toFixed(1)}" x2="${X(r.best).toFixed(1)}" y1="11" y2="11" stroke="var(--muted)" stroke-width="2"/><circle cx="${X(r.worst).toFixed(1)}" cy="11" r="3" fill="var(--down)"/><circle cx="${X(r.best).toFixed(1)}" cy="11" r="3" fill="var(--up)"/><circle cx="${X(r.med).toFixed(1)}" cy="11" r="5.5" fill="var(--text, #F4F4F2)"/></svg>`;
  const miss = `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`;
  box.innerHTML = `<p class="hz-lead muted">${EN ? `If you had bought ${who} in a random month since ${hzMonth(P[0][0])} and owned it for …` : `Om du köpt ${who} en slumpmässig månad sedan ${hzMonth(P[0][0])} och ägt ${isF ? 'den' : 'aktien'} i …`}</p>
    <div class="hz-tbl" role="table" aria-label="${EN ? 'Time horizon' : 'Tidshorisont'}">
      <div class="hz-r hz-h" role="row"><span role="columnheader"></span><span role="columnheader">${EN ? 'Lost money' : 'Gått back'}</span><span role="columnheader">${EN ? 'Worst' : 'Sämsta'}</span><span role="columnheader">${EN ? 'Middle' : 'Mitten'}</span><span role="columnheader" class="hz-sh">${EN ? 'From worst to best (dashed line = 0 %)' : 'Från sämsta till bästa (streckad linje = 0 %)'}</span></div>
      ${rows.map((r) => r.neg == null ? `<div class="hz-r" role="row"><b role="cell">${hzYr(r.y)}</b><span role="cell">${miss}</span><span role="cell"></span><span role="cell"></span><span role="cell" class="hz-sh small faint">${EN ? 'Too short history' : 'För kort historik'}</span></div>`
        : `<div class="hz-r" role="row"><b role="cell">${hzYr(r.y)}</b><span role="cell" class="hz-neg"><span class="hz-nb"><i style="width:${Math.max(r.neg, r.neg > 0 ? 1.5 : 0)}%"></i></span><span class="num">${hzNeg(r.neg)}</span></span><span role="cell" class="num ${tone(r.worst)}">${esc(pct(r.worst, 0))}</span><span role="cell" class="num">${esc(pct(r.med, 0))}</span><span role="cell" class="hz-sh">${span(r)}</span></div>`).join('')}
    </div>
    <p class="b-src">${EN ? `Calculated on ${P.length} monthly prices, ${hzMonth(P[0][0])}–${hzMonth(P[P.length - 1][0])}. Dividends are not included, so the outcomes are lower than what an owner received. Past performance says nothing about the future.` : `Räknat på ${P.length} månadskurser, ${hzMonth(P[0][0])}–${hzMonth(P[P.length - 1][0])}. Utdelningar ingår inte, så utfallen är lägre än vad en ägare fått. Historisk utveckling säger inget om framtiden.`} <a href="/metod#hz" data-link>${EN ? 'How it is calculated' : 'Så räknas den'}</a></p>`;
}

// Översiktsfliken: kort version
async function hzMini(ctx) {
  const box = $('#ov-hz'); if (!box) return;
  const d = await getHz(ctx.s.sym).catch(() => null); if (!$('#ov-hz')) return;
  const ok = hzCalc(d?.punkter).filter((r) => r.neg != null);
  if (!ok.length) { box.innerHTML = `<p class="b-note">${EN ? 'Too short price history.' : 'För kort kurshistorik.'}</p>`; return; }
  const pick = ok.length > 3 ? ok.filter((r) => r.y !== 3) : ok;
  box.innerHTML = `<div class="hz-mini">${pick.map((r) => `<div><b class="num">${hzNegShort(r.neg)}</b><span class="small faint">${EN ? `lost money, ${hzYr(r.y)}` : `gick back, ${hzYr(r.y)}`}</span></div>`).join('')}</div>
    <p class="b-src">${EN ? 'Share of all start months since' : 'Andel av alla startmånader sedan'} ${hzMonth(d.punkter.find((p) => p[1] > 0)[0])}. ${EN ? 'Excl. dividends.' : 'Utan utdelningar.'}</p>`;
}

// Kursläge: avstånd till årets högsta och lägsta, och läget mot snitten. Fakta, inga signaler.
async function klFill(ctx) {
  const box = $('#ov-kl'); if (!box) return;
  const d = await ctx.get.px().catch(() => null); if (!$('#ov-kl')) return;
  const P = (d?.punkter || []).filter((p) => p[1] > 0);
  if (P.length < 60) { box.innerHTML = `<p class="b-note">${EN ? 'Too short price history.' : 'För kort kurshistorik.'}</p>`; return; }
  if (bJump(P, P[0][0], P[P.length - 1][0])) { box.innerHTML = `<p class="b-note">${EN ? 'Price position not shown: the price jumps in a way that is probably a split the data source has not adjusted for.' : 'Kursläget visas inte: kursen hoppar på ett sätt som troligen är en split som datakällan inte har räknat om.'}</p>`; return; }
  const last = P[P.length - 1]; const yr = P.filter((p) => p[0] >= last[0] - 365 * 86400).map((p) => p[1]);
  const hi = Math.max(...yr); const lo = Math.min(...yr); const pos = hi > lo ? ((last[1] - lo) / (hi - lo)) * 100 : 50;
  const ma = (n) => (P.length >= n ? P.slice(-n).reduce((a, p) => a + p[1], 0) / n : null);
  const U = cur(d.valuta || ctx.s.valuta);
  const rel = (m) => { const x = (last[1] / m - 1) * 100; return `${bn(Math.abs(x), 1)} % ${x >= 0 ? (EN ? 'above' : 'över') : (EN ? 'below' : 'under')}`; };
  const row = (k, v) => `<div class="b-kv"><span>${k}</span><b class="num">${v}</b></div>`;
  const m50 = ma(50); const m200 = ma(200);
  box.innerHTML = `<div class="small faint" style="margin:2px 0 8px">${EN ? 'Last 52 weeks, closing prices' : 'Senaste 52 veckorna, stängningskurser'}</div>
    <div class="kl-rng" aria-hidden="true"><i style="left:${pos.toFixed(1)}%"></i></div><div class="kl-rl num"><span>${kr(lo)}</span><b>${kr(last[1])} ${esc(U)}</b><span>${kr(hi)}</span></div>
    ${row(EN ? 'Below the year\'s high' : 'Under årets högsta', `${bn(Math.abs((last[1] / hi - 1) * 100), 1)} %`)}
    ${row(EN ? 'Above the year\'s low' : 'Över årets lägsta', `${bn((last[1] / lo - 1) * 100, 1)} %`)}
    ${row(`${EN ? '50-day average' : 'Snitt 50 dagar'} · ${kr(m50)}`, rel(m50))}
    ${m200 ? row(`${EN ? '200-day average' : 'Snitt 200 dagar'} · ${kr(m200)}`, rel(m200)) : row(EN ? '200-day average' : 'Snitt 200 dagar', `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`)}`;
}

// Börsen just nu: trend, svängningar och bredd. Beskriver läget, säger inget om vad som händer härnäst.
const getBorsen = () => api('/api/borsen', 20 * 60e3);
const BS_NIVA = { lugn: ['Lugnare än vanligt', 'Calmer than usual'], normal: ['Normala', 'Normal'], orolig: ['Oroligare än vanligt', 'More turbulent than usual'] };
function borsenItems(d) {
  const i = d.index; const s = d.svang; const b = d.bredd;
  return [
    [EN ? 'Trend' : 'Trend', i.diff >= 0 ? (EN ? 'Above the average' : 'Över snittet') : (EN ? 'Below the average' : 'Under snittet'), EN ? `OMXS30 ${bn(i.kurs, 0)}, ${bn(Math.abs(i.diff), 1)} % ${i.diff >= 0 ? 'above' : 'below'} the 200-day average` : `OMXS30 ${bn(i.kurs, 0)}, ${bn(Math.abs(i.diff), 1)} % ${i.diff >= 0 ? 'över' : 'under'} 200-dagarssnittet`],
    [EN ? 'Swings' : 'Svängningar', BS_NIVA[s.niva][EN ? 1 : 0], EN ? `${bn(s.nu, 1)} % yearly rate the last 20 days, usually ${bn(s.normal, 1)} %` : `${bn(s.nu, 1)} % i årstakt senaste 20 dagarna, normalt ${bn(s.normal, 1)} %`],
    [EN ? 'Breadth' : 'Bredd', EN ? `${b.over} of ${b.antal}` : `${b.over} av ${b.antal}`, EN ? 'of the most traded stocks are above their 200-day average' : 'av de mest omsatta aktierna ligger över sitt 200-dagarssnitt']
  ];
}
const BS_NOTE = () => (EN ? 'Describes the situation, says nothing about what happens next.' : 'Beskriver läget, säger inget om vad som händer härnäst.');
async function borsenFill(sel, variant) {
  const box = $(sel); if (!box) return;
  const d = await getBorsen().catch(() => null); if (!$(sel)) return;
  if (!d || d.error || !d.index) { box.innerHTML = variant === 'lp' ? '' : `<p class="b-note">${EN ? 'The market data could not be fetched right now.' : 'Börsläget kunde inte hämtas just nu.'}</p>`; if (variant === 'lp') box.closest('section')?.remove(); return; }
  const it = borsenItems(d);
  if (variant === 'lp') { box.innerHTML = it.map(([k, v, x]) => `<div class="lp-bj"><span class="lp-k lp-xs">${k}</span><b>${esc(v)}</b><span class="lp-k lp-xs">${esc(x)}</span></div>`).join(''); return; }
  box.innerHTML = `<div class="bs-row">${it.map(([k, v, x]) => `<div class="bs-it"><span class="small faint">${k}</span><b>${esc(v)}</b><span class="small faint">${esc(x)}</span></div>`).join('')}</div><p class="b-src">${BS_NOTE()} <a href="/metod#hz" data-link>${EN ? 'How it is calculated' : 'Så räknas det'}</a></p>`;
}
const borsenCard = (cls = 'card') => `<section class="${cls} bs-card" aria-labelledby="bs-h"><div class="b-ch"><h2 class="b-lbl" id="bs-h">${EN ? 'The market right now' : 'Börsen just nu'}</h2><span class="small faint">${EN ? 'Stockholm' : 'Stockholm'}</span></div><div id="bs-box">${loading()}</div></section>`;

/* ================= Anteckningar per bolag ================= */
// Sparas på kontot. Bara den inloggade ser dem. Kursen sparas med varje anteckning så att man ser hur det gått sedan.
const NOTE_KEY = 'mk-anteckningar';
const getNotes = (sym) => { const all = readLS(NOTE_KEY, {}); return Array.isArray(all?.[sym]) ? all[sym] : []; };
function setNotes(sym, list) { const all = { ...readLS(NOTE_KEY, {}) }; if (list.length) all[sym] = list.slice(0, 200); else delete all[sym]; writeLS(NOTE_KEY, all); }
const noteCount = (sym) => getNotes(sym).length;
function closeNotes() { const d = $('#nd'); if (!d) return; d.classList.remove('on'); setTimeout(() => d.remove(), 200); document.removeEventListener('keydown', notesKey); const b = document.querySelector('[data-notes][aria-expanded="true"]'); b?.setAttribute('aria-expanded', 'false'); b?.focus(); }
function notesKey(e) { if (e.key === 'Escape') closeNotes(); }
function openNotes(btn) {
  const sym = btn.dataset.notes; const namn = btn.dataset.namn || ovName(sym); const kurs = Number(btn.dataset.kurs) || null; const valuta = btn.dataset.valuta || '';
  if ($('#nd')) { closeNotes(); return; }
  const d = document.createElement('aside'); d.id = 'nd'; d.className = 'nd'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', EN ? 'My notes' : 'Mina anteckningar');
  const draw = () => {
    const list = getNotes(sym);
    d.innerHTML = `<div class="nd-h"><div><b>${EN ? 'My notes' : 'Mina anteckningar'}</b><span class="small faint" data-noi18n>${esc(namn)}</span></div><button type="button" class="nd-x" data-ndclose aria-label="${EN ? 'Close' : 'Stäng'}">×</button></div>
      <form class="nd-f" data-ndform><label class="sr-only" for="nd-t">${EN ? 'New note' : 'Ny anteckning'}</label><textarea id="nd-t" maxlength="2000" rows="4" placeholder="${EN ? 'Write a note about' : 'Skriv en anteckning om'} ${esc(namn)} …"></textarea>
        <div class="nd-fr"><span class="small faint">${EN ? 'Only you can see your notes.' : 'Bara du ser dina anteckningar.'}</span><button class="btn small" type="submit">${EN ? 'Save' : 'Spara'}</button></div></form>
      <div class="nd-l">${list.length ? list.map((n) => { const since = kurs && n.kurs ? (kurs / n.kurs - 1) * 100 : null;
        return `<article class="nd-n"><div class="nd-m small faint"><span>${esc(bDate(n.t.slice(0, 10)))}${n.kurs ? ` · ${EN ? 'price' : 'kurs'} ${kr(n.kurs)} ${esc(cur(n.valuta || valuta))}` : ''}${since != null ? ` · <span class="${tone(since)}">${esc(pct(since))} ${EN ? 'since' : 'sedan'}</span>` : ''}</span><button type="button" class="nd-del" data-nddel="${esc(n.id)}" aria-label="${EN ? 'Delete note' : 'Ta bort anteckningen'}">${EN ? 'Delete' : 'Ta bort'}</button></div><p data-noi18n>${esc(n.text)}</p></article>`; }).join('')
        : `<p class="small faint nd-e">${EN ? 'No notes yet. Write down why you bought, what you are waiting for or what to check in the next report.' : 'Inga anteckningar än. Skriv varför du köpte, vad du väntar på eller vad du ska kolla i nästa rapport.'}</p>`}</div>`;
    const c = document.querySelector(`[data-notes="${CSS.escape(sym)}"] .nt-n`); if (c) c.textContent = list.length ? String(list.length) : '';
  };
  draw(); document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
  btn.setAttribute('aria-expanded', 'true'); setTimeout(() => d.querySelector('textarea')?.focus(), 60);
  document.addEventListener('keydown', notesKey);
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-ndclose]')) { closeNotes(); return; }
    const del = e.target.closest('[data-nddel]');
    if (del) { if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = EN ? 'Delete?' : 'Ta bort?'; return; } setNotes(sym, getNotes(sym).filter((n) => n.id !== del.dataset.nddel)); draw(); }
  });
  d.addEventListener('submit', (e) => {
    e.preventDefault(); const ta = d.querySelector('textarea'); const text = ta.value.trim(); if (!text) { ta.focus(); return; }
    setNotes(sym, [{ id: uid(), t: new Date().toISOString(), text: text.slice(0, 2000), kurs, valuta }, ...getNotes(sym)]); draw(); d.querySelector('textarea')?.focus();
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-notes]'); if (!b) return;
  e.preventDefault(); if (askLogin(EN ? 'save notes' : 'spara anteckningar')) return; openNotes(b);
});
window.addEventListener('popstate', () => closeNotes());

/* ================= Rita i kursdiagrammet ================= */
// Linjer sparas i kursens egna enheter (tid och pris), så de ligger kvar på rätt ställe när man byter period.
const DRAW_KEY = 'mk-ritningar';
const getDraw = (sym) => { const all = readLS(DRAW_KEY, {}); return Array.isArray(all?.[sym]) ? all[sym] : []; };
function setDraw(sym, list) { const all = { ...readLS(DRAW_KEY, {}) }; if (list.length) all[sym] = list.slice(-200); else delete all[sym]; writeLS(DRAW_KEY, all); }
const DR_TOOLS = [['peka', 'Peka', 'Point', 'M5 3l13 7-6 1.5L9 18z'], ['linje', 'Trendlinje', 'Trend line', 'M4 19L20 5M4 19h0M20 5h0'], ['h', 'Horisontell linje', 'Horizontal line', 'M3 12h18'], ['fri', 'Rita fritt', 'Free draw', 'M4 16c3-6 5 2 8-3s5 1 8-4']];
const drBar = () => `<div class="dr-bar" role="toolbar" aria-label="${EN ? 'Drawing tools' : 'Ritverktyg'}">${DR_TOOLS.map(([k, sv, en, d], i) => `<button type="button" class="dr-b" data-dr="${k}" aria-pressed="${i === 0}" title="${EN ? en : sv}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg><span>${EN ? en : sv}</span></button>`).join('')}<span class="dr-sep"></span><button type="button" class="dr-b" data-drundo>${EN ? 'Undo' : 'Ångra'}</button><button type="button" class="dr-b" data-drclear>${EN ? 'Clear all' : 'Rensa'}</button></div>`;
function drawLayer(box, sym, geo) {
  const plot = box.querySelector('.b-chart'); if (!plot || !geo) return;
  plot.querySelector('.dr-svg')?.remove();
  const { t0, t1, lo, hi, W, H } = geo;
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W; const Y = (v) => (1 - (v - lo) / (hi - lo)) * H;
  const T = (x) => t0 + (x / W) * (t1 - t0); const V = (y) => lo + (1 - y / H) * (hi - lo);
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'dr-svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'none');
  plot.appendChild(s);
  const lab = document.createElement('div'); lab.className = 'dr-labs'; plot.querySelector('.dr-labs')?.remove(); plot.appendChild(lab);
  const shape = (o) => {
    if (o.typ === 'linje') return `<line x1="${X(o.a[0]).toFixed(1)}" y1="${Y(o.a[1]).toFixed(1)}" x2="${X(o.b[0]).toFixed(1)}" y2="${Y(o.b[1]).toFixed(1)}"/>`;
    if (o.typ === 'h') return `<line x1="0" x2="${W}" y1="${Y(o.v).toFixed(1)}" y2="${Y(o.v).toFixed(1)}" stroke-dasharray="6 5"/>`;
    if (o.typ === 'fri' && o.p?.length > 1) return `<polyline points="${o.p.map((q) => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ')}"/>`;
    return '';
  };
  const render = (tmp) => {
    const list = getDraw(sym); s.innerHTML = [...list, ...(tmp ? [tmp] : [])].map(shape).join('');
    lab.innerHTML = list.filter((o) => o.typ === 'h' && o.v > lo && o.v < hi).map((o) => `<span class="dr-lab num" style="top:${((Y(o.v) / H) * 100).toFixed(2)}%">${kr(o.v)}</span>`).join('');
  };
  render();
  let tool = 'peka'; let cur = null;
  const pt = (e) => { const r = s.getBoundingClientRect(); return [T(((e.clientX - r.left) / r.width) * W), V(((e.clientY - r.top) / r.height) * H)]; };
  const setTool = (k) => { tool = k; plot.classList.toggle('dr-on', k !== 'peka'); box.closest('.b-card')?.querySelectorAll('[data-dr]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dr === k))); };
  s.addEventListener('pointerdown', (e) => {
    if (tool === 'peka') return; e.preventDefault(); s.setPointerCapture(e.pointerId); const p = pt(e);
    if (tool === 'h') { setDraw(sym, [...getDraw(sym), { typ: 'h', v: p[1] }]); render(); return; }
    cur = tool === 'linje' ? { typ: 'linje', a: p, b: p } : { typ: 'fri', p: [p] }; render(cur);
  });
  s.addEventListener('pointermove', (e) => {
    if (!cur) return; const p = pt(e);
    if (cur.typ === 'linje') cur.b = p; else { const q = cur.p[cur.p.length - 1]; if (Math.abs(X(p[0]) - X(q[0])) + Math.abs(Y(p[1]) - Y(q[1])) > 4) cur.p.push(p); }
    render(cur);
  });
  const end = () => { if (!cur) return; const ok = cur.typ === 'linje' ? Math.abs(X(cur.a[0]) - X(cur.b[0])) + Math.abs(Y(cur.a[1]) - Y(cur.b[1])) > 6 : cur.p.length > 2; if (ok) setDraw(sym, [...getDraw(sym), cur]); cur = null; render(); };
  s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
  const card = box.closest('.b-card'); if (!card) return;
  card._drRender = render; card._drSet = setTool; if (card._drTool) setTool(card._drTool);
  if (card.dataset.drwired) return; card.dataset.drwired = '1';
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dr]'); if (b) { card._drTool = b.dataset.dr; card._drSet(b.dataset.dr); return; }
    if (e.target.closest('[data-drundo]')) { setDraw(sym, getDraw(sym).slice(0, -1)); card._drRender(); return; }
    const c = e.target.closest('[data-drclear]');
    if (c) { if (!getDraw(sym).length) return; if (c.dataset.sure !== '1') { c.dataset.sure = '1'; c.textContent = EN ? 'Clear all?' : 'Rensa alla?'; setTimeout(() => { c.dataset.sure = ''; c.textContent = EN ? 'Clear all' : 'Rensa'; }, 3000); return; } c.dataset.sure = ''; c.textContent = EN ? 'Clear all' : 'Rensa'; setDraw(sym, []); card._drRender(); }
  });
}

function bOm(panel, ctx) {
  const { s, sym } = ctx;
  panel.innerHTML = `<div class="b-grid">${bCard('c8', `${bLabel(ctx.isEq ? 'Affärsidé och historia' : (EN ? 'About' : 'Om'))}<div id="about-body">${loading('Hämtar affärsidé och historia …')}</div>`)}${bCard('c4', `${bLabel('Fakta')}${s.fakta?.length ? s.fakta.filter(([k]) => k !== 'Börs' || s.typ !== 'Fond').map(([k, v]) => `<div class="b-kv"><span>${esc(k)}${tip(k)}</span><b>${esc(v)}</b></div>`).join('') : '<p class="b-note">Saknas.</p>'}${safeUrl(s.webb) ? `<a class="b-more" href="${esc(safeUrl(s.webb))}" target="_blank" rel="noopener noreferrer">Bolagets webbplats ↗</a>` : ''}`)}</div>`;
  api('/api/about?s=' + encodeURIComponent(sym) + (EN ? '&lang=en' : ''), 60 * 60e3).then((a) => { const b = $('#about-body'); if (b) b.innerHTML = aboutHTML(a, s); });
}

function viewNotFound() {
  return `
  ${topbar([['Översikt', '/oversikt'], ['Sidan finns inte', location.pathname]])}
  <div class="card stack" style="max-width:560px">
    <h1 class="title" style="font-size:36px">Sidan finns inte</h1>
    <p class="muted" style="margin:0">Länken kan vara fel, eller så har sidan flyttat.</p>
    <a class="btn" href="/oversikt" data-link style="align-self:flex-start">Till översikten</a>
  </div>`;
}

/* ================= Router ================= */
const LEGACY = { evo: 'EVO.ST', saab: 'SAAB-B.ST', volvo: 'VOLV-B.ST' };
/* ================= Utforska: aktier, fonder, ETF, ETP och krypto ================= */
// Filter till vänster, en tabell till höger. Varje tillgångsslag har egna filter och kolumner.
// Inom en filtergrupp räcker det att ett val stämmer, mellan grupperna måste alla stämma.
const UT = {
  aktier: { namn: 'Aktier', m: ['se', 'nord', 'us'], url: (m) => `/api/aktier?m=${m}`, ar: (m) => m, en: 'aktie', fler: 'aktier', sok: 'Sök aktie eller ticker …' },
  fonder: { namn: 'Fonder', m: null, url: () => '/api/lista?typ=fonder', ar: () => 'fonder', en: 'fond', fler: 'fonder', sok: 'Sök fond …' },
  etf: { namn: 'ETF', m: ['se', 'us'], url: (m) => `/api/lista?typ=etf&m=${m}`, ar: (m) => `etf-${m}`, en: 'ETF', fler: 'ETF:er', sok: 'Sök ETF …' },
  etp: { namn: 'ETP och certifikat', m: null, url: () => '/api/lista?typ=etp', ar: () => 'etp', en: 'produkt', fler: 'produkter', sok: 'Sök produkt …' },
  krypto: { namn: 'Krypto', m: null, url: () => '/api/lista?typ=krypto', ar: () => 'krypto', en: 'kryptovaluta', fler: 'kryptovalutor', sok: 'Sök kryptovaluta …' }
};
const UT_M = { se: 'Sverige', nord: 'Norden', us: 'USA' };
// Svängning: årlig standardavvikelse det senaste året. Fem steg, samma gränser som fonders faktablad använder ungefär.
const volDots = (v) => (v == null ? null : v < 5 ? 1 : v < 12 ? 2 : v < 20 ? 3 : v < 30 ? 4 : 5);
const volLvl = (v) => { const d = volDots(v); return d == null ? null : d <= 2 ? 'lag' : d === 3 ? 'medel' : 'hog'; };
const VOL_OPTS = [['lag', 'Låg · under 12 %'], ['medel', 'Medel · 12–20 %'], ['hog', 'Hög · över 20 %']];
const FTYP = { aktie: 'Aktiefond', ranta: 'Räntefond', bland: 'Blandfond', ovrig: 'Övrig' };
const FTYP_EN = { aktie: 'Equity fund', ranta: 'Fixed income', bland: 'Mixed fund', ovrig: 'Other' };
const REGION = { sverige: 'Sverige', norden: 'Norden', europa: 'Europa', usa: 'USA', global: 'Globalt', tillvaxt: 'Tillväxtmarknader', ovrig: 'Övriga' };
const REGION_EN = { sverige: 'Sweden', norden: 'Nordics', europa: 'Europe', usa: 'USA', global: 'Global', tillvaxt: 'Emerging markets', ovrig: 'Other' };
const sizeOf = (a) => a.mcapSek ?? a.mcap ?? a.storlek ?? null;
// Storleksgränser i kronor, eller i dollar för amerikanska listor
const SIZE_OPTS = (usd) => (usd
  ? [['stora', 'Stora · över 200 mdr $', (v) => v >= 200e9], ['medel', 'Medel · 10–200 mdr $', (v) => v >= 10e9 && v < 200e9], ['sma', 'Mindre · under 10 mdr $', (v) => v < 10e9]]
  : [['stora', 'Stora · över 10 mdr kr', (v) => v >= 10e9], ['medel', 'Medel · 1–10 mdr kr', (v) => v >= 1e9 && v < 10e9], ['sma', 'Små · under 1 mdr kr', (v) => v < 1e9]]);
const ETFSIZE = [['stora', 'Stora · över 10 mdr $', (v) => v >= 10e9], ['medel', 'Medel · 1–10 mdr $', (v) => v >= 1e9 && v < 10e9], ['sma', 'Mindre · under 1 mdr $', (v) => v < 1e9]];
const mine = () => new Set(getWatch());

// Filtergrupperna för varje tillgångsslag: [id, rubrik, [[nyckel, text, test]]]
function utGroups(typ, m, items) {
  const vol = ['vol', 'Svängning', VOL_OPTS.map(([k, t]) => [k, t, (a) => volLvl(a.vol) === k])];
  const visa = ['visa', 'Visa', [['mina', 'Mina bevakade', (a) => mine().has(a.sym)]]];
  if (typ === 'aktier') {
    const br = [...new Set(items.map((a) => a.bransch).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sv'));
    const sz = SIZE_OPTS(m === 'us');
    return [['bransch', 'Bransch', br.map((b) => [b, b, (a) => a.bransch === b])], ['storlek', 'Storlek', sz.map(([k, t, f]) => [k, t, (a) => { const v = m === 'us' ? a.mcap : sizeOf(a); return v != null && f(v); }])],
      vol, ['mer', 'Nyckeltal', [['utd', 'Utdelning minst 3 %', (a) => a.utd != null && a.utd >= 3], ['vinst', 'Går med vinst', (a) => a.pe != null && a.pe > 0], ['forlust', 'Går med förlust', (a) => a.pe === -1]]], visa];
  }
  if (typ === 'fonder') {
    return [['ftyp', 'Typ av fond', [['aktie', 'Aktiefonder', (a) => a.ftyp === 'aktie'], ['ranta', 'Räntefonder', (a) => a.ftyp === 'ranta'], ['bland', 'Blandfonder', (a) => a.ftyp === 'bland'], ['index', 'Indexfonder', (a) => a.index], ['ovrig', 'Övriga', (a) => a.ftyp === 'ovrig']]],
      ['region', 'Region', Object.entries(REGION).map(([k, t]) => [k, t, (a) => a.region === k])], 'avgift', vol,
      ['storlek', 'Storlek', SIZE_OPTS(false).map(([k, t, f]) => [k, t, (a) => a.storlek != null && f(a.storlek)])], visa];
  }
  if (typ === 'etf') {
    return [['region', 'Region', Object.entries(REGION).map(([k, t]) => [k, t, (a) => a.region === k])], vol,
      ['storlek', 'Storlek', (m === 'us' ? ETFSIZE : SIZE_OPTS(false)).map(([k, t, f]) => [k, t, (a) => a.storlek != null && f(a.storlek)])], visa];
  }
  if (typ === 'etp') return [['slag', 'Typ', [['etp', 'ETP:er', (a) => a.slag === 'etp'], ['havstang', 'Hävstång', (a) => a.slag === 'havstang']]], vol, visa];
  return [['slag', 'Typ', [['krypto', 'Kryptovalutor', (a) => !a.stable], ['stable', 'Stablecoins', (a) => a.stable]]],
    ['storlek', 'Storlek', [['stora', 'Stora · över 100 mdr kr', (a) => a.mcapSek >= 100e9], ['medel', 'Medel · 1–100 mdr kr', (a) => a.mcapSek >= 1e9 && a.mcapSek < 100e9], ['sma', 'Små · under 1 mdr kr', (a) => a.mcapSek != null && a.mcapSek < 1e9]]], vol, visa];
}
const SORTS_T = {
  aktier: [['mcap', 'Börsvärde'], ['d1', 'I dag'], ['ar', '1 år'], ['ar5', '5 år'], ['vol', 'Lägst svängning'], ['pe', 'P/E'], ['utd', 'Utdelning'], ['namn', 'Namn']],
  fonder: [['storlek', 'Fondförmögenhet'], ['avgift', 'Lägst avgift'], ['ar', '1 år'], ['ar3', '3 år'], ['vol', 'Lägst svängning'], ['namn', 'Namn']],
  etf: [['storlek', 'Storlek'], ['d1', 'I dag'], ['ar', '1 år'], ['ar5', '5 år'], ['vol', 'Lägst svängning'], ['namn', 'Namn']],
  etp: [['ar', '1 år'], ['d1', 'I dag'], ['vol', 'Lägst svängning'], ['namn', 'Namn']],
  krypto: [['mcap', 'Börsvärde'], ['d1', 'I dag'], ['ar', '1 år'], ['ar5', '5 år'], ['vol', 'Lägst svängning'], ['namn', 'Namn']]
};
const ASC = new Set(['namn', 'pe', 'avgift', 'vol']);
const akVal = (a, k) => (k === 'mcap' ? a.mcapSek ?? a.mcap ?? a.storlek : k === 'storlek' ? a.storlek : k === 'kurs' ? a.kursSek ?? a.kurs : k === 'avgift' ? a.avgift?.[1] ?? null : k === 'pe' && a.pe === -1 ? null : a[k]);
const PAGE = 50;
const FEE_MAX = 2;
const UT_NOTE = {
  aktier: 'Aktier i Sverige, Norden (Oslo, Helsingfors och Köpenhamn) och de större bolagen i USA. I Norden sorteras börsvärdet i kronor. P/E räknas på vinsten de senaste tolv månaderna, och utdelning är direktavkastningen det senaste året.',
  fonder: 'Avgiften är fondens förvaltningsavgift som fondbolaget har rapporterat till Finansinspektionen, via Fondinsyn (öppna data, CC BY 4.0). Har fonden flera andelsklasser visas spannet från den billigaste till den dyraste. Fonder som är registrerade utomlands finns inte i den källan, där står det Saknas. Typ och region läses ur fondens namn och jämförelseindex. Där det inte framgår hamnar fonden under Övriga.',
  etf: 'Börshandlade fonder på Stockholmsbörsen, och de största i USA efter storlek. Region läses ur namnet.',
  etp: 'ETP:er följer till exempel en kryptovaluta eller ett index. Hävstångsprodukter som bull, bear och minifutures rör sig flera gånger mer än det de följer och kan bli värdelösa.',
  krypto: 'De 100 största kryptovalutorna efter börsvärde. Kursen är i dollar och räknas om till kronor med dagens växelkurs. Stablecoins följer en valuta, oftast dollarn.'
};
const UT_NOTE_ALL = 'Svängning är hur mycket kursen har rört sig det senaste året, räknat som årlig standardavvikelse: under 12 % är Låg, 12–20 % Medel och över 20 % Hög. Det är inte samma sak som Riskkollen på sidan för varje värdepapper. 1, 3 och 5 år räknas som där: senaste kurs mot stängningskursen så många år tidigare, utan utdelningar. För fonder visas 3 år, eftersom datakällan ofta bara har fondkurser sedan 2022.';

function viewAktier() {
  return `
  ${topbar([['Översikt', '/oversikt'], ['Utforska', '/aktier']])}
  <div class="stack" style="gap:6px">
    <span class="eyebrow" id="ak-status">Hämtar listan …</span>
    <h1 class="title">Utforska</h1>
  </div>
  <div class="ut-pills" role="tablist" aria-label="Typ av värdepapper">${Object.entries(UT).map(([k, t]) => `<button type="button" role="tab" data-typ="${k}">${esc(t.namn)}</button>`).join('')}</div>
  <div class="ut-wrap">
    <button type="button" class="btn ghost ut-ftog" data-ftog aria-expanded="false" aria-controls="ut-side">Filter <span id="ut-fn"></span></button>
    <aside class="ut-side" id="ut-side" aria-label="Filter"></aside>
    <div class="ut-main">
      <div class="ut-bar">
        <form class="searchbar ut-q" role="search" data-akform>
          ${svg('search', 18, '#6B6F76')}
          <label class="sr-only" for="ak-q">Sök i listan</label>
          <input id="ak-q" type="search" autocomplete="off">
        </form>
        <label class="ut-sort"><span class="small muted">Sortera:</span> <select class="ut-sel" id="ak-sort"></select></label>
      </div>
      <div class="ut-count"><span class="small muted" id="ak-count">Hämtar …</span><button class="linkbtn small" type="button" data-reset hidden>Rensa filter</button></div>
      <div id="ak-list">${loading('Hämtar listan …')}</div>
      <p class="ut-note" id="ak-help"></p>
    </div>
  </div>
  ${footer('Källa: Yahoo Finance. Kurser kan vara fördröjda upp till 15 minuter. Fondavgifter: Finansinspektionen via Fondinsyn.')}`;
}

function mountAktier(params) {
  const typ0 = UT[params.get('typ')] ? params.get('typ') : 'aktier';
  const st = { typ: typ0, m: null, q: params.get('q') || '', s: params.get('s') || null, d: null, n: PAGE, f: {}, fee: FEE_MAX };
  const T = () => UT[st.typ];
  const defM = () => (T().m ? T().m[0] : null);
  st.m = T().m?.includes(params.get('m')) ? params.get('m') : defM();
  const sorts = () => SORTS_T[st.typ];
  if (!sorts().some((x) => x[0] === st.s)) st.s = sorts()[0][0];
  st.d = params.get('d') === 'asc' || params.get('d') === 'desc' ? params.get('d') : ASC.has(st.s) ? 'asc' : 'desc';
  // Filter i adressen: f.region=global,sverige
  for (const [k, v] of params) if (k.startsWith('f.') && v) st.f[k.slice(2)] = new Set(v.split(','));
  if (params.get('k') === 'bevakade') st.f.visa = new Set(['mina']);
  const fee0 = Number(params.get('avgift')); if (Number.isFinite(fee0) && fee0 > 0 && fee0 < FEE_MAX) st.fee = fee0;
  let data = null; let groups = []; let ar = { klar: false, lista: null };

  const syncUrl = () => {
    const p = new URLSearchParams();
    if (st.typ !== 'aktier') p.set('typ', st.typ); if (st.m && st.m !== defM()) p.set('m', st.m); if (st.q) p.set('q', st.q);
    for (const [k, v] of Object.entries(st.f)) if (v.size) p.set('f.' + k, [...v].join(','));
    if (st.typ === 'fonder' && st.fee < FEE_MAX) p.set('avgift', String(st.fee));
    if (st.s !== sorts()[0][0]) p.set('s', st.s); if (st.d !== (ASC.has(st.s) ? 'asc' : 'desc')) p.set('d', st.d);
    history.replaceState(null, '', '/aktier' + (p.toString() ? '?' + p : ''));
  };
  const setup = () => {
    document.querySelectorAll('[data-typ]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.typ === st.typ)));
    $('#ak-sort').innerHTML = sorts().map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join(''); $('#ak-sort').value = st.s;
    $('#ak-q').placeholder = T().sok; $('#ak-q').value = st.q;
    $('#ak-help').innerHTML = `<span>${esc(UT_NOTE[st.typ])}</span> <span>${esc(UT_NOTE_ALL)}</span>`;
  };
  setup();

  const nActive = () => Object.values(st.f).reduce((s, v) => s + v.size, 0) + (st.typ === 'fonder' && st.fee < FEE_MAX ? 1 : 0);
  // skip = gruppen som räknas, så att siffran bredvid ett val visar hur många det blir med övriga filter
  const pass = (a, skip) => {
    if (st.q) { const q = st.q.toLowerCase(); if (!a.namn.toLowerCase().includes(q) && !a.sym.toLowerCase().includes(q) && !(a.kod || '').toLowerCase().includes(q)) return false; }
    for (const g of groups) {
      if (g === 'avgift') { if (skip !== 'avgift' && st.fee < FEE_MAX && !(a.avgift && a.avgift[1] <= st.fee + 1e-9)) return false; continue; }
      const [id, , opts] = g; if (id === skip) continue;
      const sel = st.f[id]; if (!sel?.size) continue;
      if (!opts.some(([k, , f]) => sel.has(k) && f(a))) return false;
    }
    return true;
  };
  const sorted = (list) => {
    const dir = st.d === 'asc' ? 1 : -1; const k = st.s;
    return list.slice().sort((x, y) => {
      if (k === 'namn') return dir * x.namn.localeCompare(y.namn, 'sv');
      const a = akVal(x, k); const b = akVal(y, k);
      if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1;
      return dir * (a - b);
    });
  };

  const box = (on) => `<span class="ut-box${on ? ' on' : ''}" aria-hidden="true">${on ? svg('check', 12) : ''}</span>`;
  const drawSide = () => {
    const base = data.items;
    const mk = T().m ? `<div class="ut-g"><div class="label-up">Marknad</div><div class="ut-seg" role="tablist">${T().m.map((m) => `<button type="button" role="tab" data-m="${m}" aria-selected="${m === st.m}">${esc(UT_M[m])}</button>`).join('')}</div></div>` : '';
    const html = groups.map((g) => {
      if (g === 'avgift') {
        const n = base.filter((a) => pass(a, 'avgift') && a.avgift).length;
        return `<div class="ut-g"><label class="label-up" for="ut-fee">Avgift högst</label><input type="range" class="ut-range" id="ut-fee" min="0.05" max="${FEE_MAX}" step="0.05" value="${st.fee}" style="--p:${((st.fee - 0.05) / (FEE_MAX - 0.05)) * 100}%"><div class="small muted num" id="ut-fee-v">${st.fee < FEE_MAX ? `${nf(st.fee, 2)} %` : 'Alla avgifter'}</div><div class="small faint">${n.toLocaleString(L)} med avgift i källan</div></div>`;
      }
      const [id, lbl, opts] = g; const sel = st.f[id] || new Set();
      const rows = opts.map(([k, t, f]) => { const c = base.filter((a) => pass(a, id) && f(a)).length; const on = sel.has(k); return `<button type="button" class="ut-chk" data-fg="${esc(id)}" data-fk="${esc(k)}" aria-pressed="${on}" ${c || on ? '' : 'disabled'}>${box(on)}<span>${esc(t)}</span><span class="ut-n">${c.toLocaleString(L)}</span></button>`; }).join('');
      return `<div class="ut-g"><div class="label-up">${esc(lbl)}${id === 'vol' ? tip('Svängning') : ''}</div><div class="ut-opts${opts.length > 8 ? ' many' : ''}">${rows}</div></div>`;
    }).join('');
    $('#ut-side').innerHTML = mk + html;
    const n = nActive(); $('#ut-fn').textContent = n ? `· ${n}` : '';
  };

  // Celler
  const th = (k, t, cls = '') => `<th scope="col" class="${cls}" aria-sort="${st.s === k ? (st.d === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" class="th-sort" data-sort="${k}">${t}${st.s === k ? (st.d === 'asc' ? ' ↑' : ' ↓') : ''}</button>${tip(t)}</th>`;
  const thp = (t, cls = '') => `<th scope="col" class="${cls}">${t}${tip(t)}</th>`;
  const wait = () => (ar.klar ? '–' : '…');
  const pctCell = (v, cls) => (v != null ? `<td class="r num ${cls}" style="color:var(--${tone(v)})">${pct(v, Math.abs(v) < 10 ? 1 : 0)}</td>` : `<td class="r num ${cls} faint">${wait()}</td>`);
  const d1Cell = (a) => `<td class="r"><span class="pill ${tone(a.d1)}">${a.d1 != null ? pct(a.d1, 1) : '–'}</span></td>`;
  const spark = (a) => {
    const v = a.sp; if (!v?.length) return `<td class="hide-xs ut-spc faint">${ar.klar ? '' : '…'}</td>`;
    const lo = Math.min(...v); const hi = Math.max(...v); const sp = hi - lo || 1;
    const d = v.map((y, i) => `${i ? 'L' : 'M'}${(1 + (i * 88) / (v.length - 1)).toFixed(1)} ${(2 + (1 - (y - lo) / sp) * 20).toFixed(1)}`).join(' ');
    return `<td class="hide-xs ut-spc"><svg class="ut-spark" width="76" height="22" viewBox="0 0 90 24" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--${v[v.length - 1] >= v[0] ? 'up' : 'down'})" stroke-width="1.6" stroke-linejoin="round"/></svg></td>`;
  };
  const volCell = (a) => {
    const n = volDots(a.vol); if (n == null) return `<td class="r hide-xs faint">${wait()}</td>`;
    const l = volLvl(a.vol);
    return `<td class="r hide-xs"><span class="ut-dots ${l}" title="${esc(`${EN ? 'Swings' : 'Svängning'} ${nf(a.vol, 1)} % ${EN ? 'per year' : 'per år'}`)}" aria-label="${esc(EN ? `Swings ${{ lag: 'low', medel: 'medium', hog: 'high' }[l]}, ${nf(a.vol, 1)} % per year` : `Svängning ${{ lag: 'Låg', medel: 'Medel', hog: 'Hög' }[l]}, ${nf(a.vol, 1)} % per år`)}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span></td>`;
  };
  const feeTxt = (f) => (!f ? '' : f[0] === f[1] ? `${nf(f[0], 2)} %` : `${nf(f[0], 2)}–${nf(f[1], 2)} %`);
  const star = (a, watch) => `<td class="r"><button type="button" class="star-btn" data-star="${esc(a.sym)}" data-namn="${esc(a.namn)}" aria-pressed="${watch.has(a.sym)}" aria-label="${watch.has(a.sym) ? 'Sluta bevaka' : 'Bevaka'} ${esc(a.namn)}">${svg('star', 18)}</button></td>`;
  const nameCell = (a, sub) => `<td><a class="ak-name" href="/bolag/${encodeURIComponent(a.sym)}" data-link data-namn="${esc(a.namn)}">${av(a.sym, a.kod ? a.kod.slice(0, 4) : undefined, a.namn)}<span><b>${esc(a.namn)}</b><span class="small muted">${sub}</span></span></a></td>`;
  const pxTxt = (a) => (a.kurs != null ? esc(kr(a.kurs)) + ' ' + esc(cur(a.valuta)) : '–');
  const ROWS = {
    aktier: { head: () => `${th('namn', 'Bolag')}${th('d1', 'I dag', 'r')}${thp('Utveckling', 'hide-xs')}${th('ar', '1 år', 'r')}${th('ar5', '5 år', 'r hide-xs')}${th('pe', 'P/E', 'r hide-md')}${th('utd', 'Utdelning', 'r hide-md')}${th('mcap', 'Börsvärde', 'r hide-md')}${th('vol', 'Svängning', 'r hide-xs')}`,
      row: (a) => `${nameCell(a, `${symFlag(a.sym, 'mob-ak')}${esc(a.sym)} · ${pxTxt(a)}${a.bransch ? ` · ${esc(a.bransch)}` : ''}`)}${d1Cell(a)}${spark(a)}${pctCell(a.ar, '')}${pctCell(a.ar5, 'hide-xs')}<td class="r num hide-md">${a.pe === -1 ? '<span class="small muted">Förlust</span>' : a.pe != null ? esc(nf(a.pe, 1)) : '–'}</td><td class="r num hide-md">${a.utd ? esc(nf(a.utd, 1)) + ' %' : a.utd === 0 ? '0 %' : '–'}</td><td class="r num hide-md">${a.mcap ? esc(mny(a.mcap, a.valuta)) : '–'}</td>${volCell(a)}` },
    fonder: { head: () => `${th('namn', 'Fond')}${th('avgift', 'Avgift', 'r')}${thp('Utveckling', 'hide-xs')}${th('ar', '1 år', 'r')}${th('ar3', '3 år', 'r hide-xs')}${th('vol', 'Svängning', 'r hide-xs')}`,
      row: (a) => `${nameCell(a, `${esc([a.region !== 'ovrig' ? (EN ? REGION_EN : REGION)[a.region] : null, a.index ? 'Index' : a.ftyp !== 'ovrig' ? (EN ? FTYP_EN : FTYP)[a.ftyp] : null].filter(Boolean).join(' · ') || (EN ? 'Fund' : 'Fond'))} · ${pxTxt(a)}${a.klasser > 1 ? ` · ${a.klasser} ${EN ? 'share classes' : 'andelsklasser'}` : ''}`)}<td class="r num">${a.avgift ? esc(feeTxt(a.avgift)) : '<span class="small faint">Saknas</span>'}</td>${spark(a)}${pctCell(a.ar, '')}${pctCell(a.ar3, 'hide-xs')}${volCell(a)}` },
    etf: { head: () => `${th('namn', 'ETF')}${th('d1', 'I dag', 'r')}${thp('Utveckling', 'hide-xs')}${th('ar', '1 år', 'r')}${th('ar5', '5 år', 'r hide-xs')}${th('storlek', 'Fondförmögenhet', 'r hide-md')}${th('vol', 'Svängning', 'r hide-xs')}`,
      row: (a) => `${nameCell(a, `${symFlag(a.sym, 'mob-ak')}${esc(a.sym)} · ${pxTxt(a)}`)}${d1Cell(a)}${spark(a)}${pctCell(a.ar, '')}${pctCell(a.ar5, 'hide-xs')}<td class="r num hide-md">${a.storlek ? esc(mny(a.storlek, a.valuta)) : '–'}</td>${volCell(a)}` },
    etp: { head: () => `${th('namn', 'Produkt')}<th scope="col" class="hide-md">Typ</th>${th('d1', 'I dag', 'r')}${thp('Utveckling', 'hide-xs')}${th('ar', '1 år', 'r')}${th('vol', 'Svängning', 'r hide-xs')}`,
      row: (a) => `${nameCell(a, `${esc(a.sym)} · ${pxTxt(a)} · ${a.slag === 'havstang' ? (EN ? 'Leverage' : 'Hävstång') : 'ETP'}`)}<td class="hide-md small">${a.slag === 'havstang' ? '<span class="pill down">Hävstång</span>' : '<span class="pill">ETP</span>'}</td>${d1Cell(a)}${spark(a)}${pctCell(a.ar, '')}${volCell(a)}` },
    krypto: { head: () => `${th('namn', 'Kryptovaluta')}${th('kurs', 'Kurs', 'r hide-md')}${th('d1', 'I dag', 'r')}${thp('Utveckling', 'hide-xs')}${th('ar', '1 år', 'r')}${th('ar5', '5 år', 'r hide-xs')}${th('mcap', 'Börsvärde', 'r hide-md')}${th('vol', 'Svängning', 'r hide-xs')}`,
      row: (a) => `${nameCell(a, `${esc(a.kod)}${a.stable ? ' · stablecoin' : ''} · ${esc(kr(a.kurs))} $${a.kursSek != null ? ` · ${esc(kr(a.kursSek))} kr` : ''}`)}<td class="r num hide-md">${a.kursSek != null ? esc(kr(a.kursSek)) + ' kr' : '–'}</td>${d1Cell(a)}${spark(a)}${pctCell(a.ar, '')}${pctCell(a.ar5, 'hide-xs')}<td class="r num hide-md">${a.mcapSek ? esc(mny(a.mcapSek, 'SEK')) : '–'}</td>${volCell(a)}` }
  };
  const drawList = () => {
    const list = sorted(data.items.filter((a) => pass(a)));
    const filtered = st.q || nActive() > 0;
    $('#ak-count').textContent = `${list.length.toLocaleString(L)} ${list.length === 1 ? T().en : T().fler}`;
    $('[data-reset]').hidden = !filtered;
    if (!list.length) { $('#ak-list').innerHTML = '<div class="empty">Inget matchar filtren. Prova att ta bort något filter.</div>'; return; }
    const watch = new Set(getWatch());
    const show = list.slice(0, st.n); const R = ROWS[st.typ];
    const waitSort = ['ar', 'ar3', 'ar5', 'vol'].includes(st.s) && !ar.klar;
    $('#ak-list').innerHTML = `${waitSort ? '<p class="small faint" style="margin:6px 0">Räknar fortfarande. Listan sorteras om när det är klart.</p>' : ''}<div class="table-wrap ut-tw"><table class="ak-table ut-table">
      <thead><tr>${R.head()}<th scope="col" class="r"><span class="sr-only">Bevaka</span></th></tr></thead>
      <tbody>${show.map((a) => `<tr>${R.row(a)}${star(a, watch)}</tr>`).join('')}</tbody></table></div>
      ${list.length > show.length ? `<div style="display:flex;justify-content:center;padding:14px"><button class="btn ghost" type="button" data-more>Visa fler (${(list.length - show.length).toLocaleString(L)} kvar)</button></div>` : ''}`;
  };
  const draw = () => { if (!data) return; syncUrl(); drawSide(); drawList(); };

  // 1 år, 5 år, svängning och kurvan hämtas för 250 åt gången, tre delar i taget.
  // Samma uträkning som på sidan för varje värdepapper.
  const loadAr = async (key, items) => {
    ar = { klar: false, lista: key };
    const parts = Math.ceil(items.length / 250); let redraw = 0;
    const one = (i) => api(`/api/ar?lista=${key}&del=${i}&v=4`, 3 * 3600e3).then((r) => {
      if (ar.lista !== key || !r?.ref) return;
      for (const a of items) {
        const k = a.sym; const r1 = r.ref[k]; const r5 = r.ref5?.[k];
        if (r1 && a.kurs) a.ar = Math.round((a.kurs / r1 - 1) * 10000) / 100;
        if (r5 && a.kurs) a.ar5 = Math.round((a.kurs / r5 - 1) * 10000) / 100;
        const r3 = r.ref3?.[k]; if (r3 && a.kurs) a.ar3 = Math.round((a.kurs / r3 - 1) * 10000) / 100;
        if (r.vol?.[k] != null) a.vol = r.vol[k];
        if (r.sp?.[k]) a.sp = r.sp[k];
      }
      // Rita om då och då medan resten hämtas, så att siffrorna dyker upp
      if (Date.now() - redraw > 900 && $('#ak-list') && data?.items === items) { redraw = Date.now(); drawList(); }
    }).catch(() => null);
    for (let i = 0; i < parts; i += 3) await Promise.all([i, i + 1, i + 2].filter((x) => x < parts).map(one));
    if (ar.lista !== key) return;
    ar.klar = true; if ($('#ak-list') && data?.items === items) draw();
  };

  const load = async () => {
    $('#ak-status').textContent = 'Hämtar listan …';
    $('#ak-list').innerHTML = loading('Hämtar listan …');
    const typ = st.typ; const m = st.m;
    const d = await api(T().url(m), 10 * 60e3);
    if (!$('#ak-list') || typ !== st.typ || m !== st.m) return;
    const items = d?.aktier || d?.items;
    if (!d || d.error || !items?.length) {
      $('#ak-status').textContent = 'Listan kunde inte hämtas';
      $('#ak-count').textContent = 'Inget att visa';
      $('#ak-list').innerHTML = `<div class="empty">${esc(d?.error ? errText(d) : 'Datakällan svarade inte.')} Prova igen om en stund.</div>`;
      return;
    }
    items.forEach((a) => { a.ar = null; a.ar3 = null; a.ar5 = null; a.vol = null; a.sp = null; });
    data = { ...d, items };
    groups = utGroups(typ, m, items);
    // Val som inte finns i den här listan tas bort
    for (const g of groups) { if (g === 'avgift') continue; const sel = st.f[g[0]]; if (sel) for (const k of [...sel]) if (!g[2].some((o) => o[0] === k)) sel.delete(k); }
    for (const k of Object.keys(st.f)) if (!groups.some((g) => g !== 'avgift' && g[0] === k)) delete st.f[k];
    $('#ak-status').textContent = `${items.length.toLocaleString(L)} ${T().fler}${d.komplett === false ? ' (delar av listan saknas just nu)' : ''} · ${d.kalla} · hämtat kl ${clock(d.hamtad)}${typ === 'krypto' && d.usdsek ? ` · 1 $ = ${nf(d.usdsek, 2)} kr` : ''}`;
    draw();
    loadAr(T().ar(m), items);
  };

  let qt;
  $('#ak-q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim(); st.n = PAGE; draw(); }, 150); });
  $('[data-akform]').addEventListener('submit', (e) => e.preventDefault());
  $('#ak-sort').addEventListener('change', (e) => { st.s = e.target.value; st.d = ASC.has(st.s) ? 'asc' : 'desc'; st.n = PAGE; draw(); });
  $('.main').addEventListener('input', (e) => {
    if (e.target.id !== 'ut-fee') return;
    st.fee = Number(e.target.value); e.target.style.setProperty('--p', `${((st.fee - 0.05) / (FEE_MAX - 0.05)) * 100}%`);
    $('#ut-fee-v').textContent = st.fee < FEE_MAX ? `${nf(st.fee, 2)} %` : 'Alla avgifter';
    clearTimeout(qt); qt = setTimeout(() => { st.n = PAGE; syncUrl(); drawList(); $('#ut-fn').textContent = nActive() ? `· ${nActive()}` : ''; }, 120);
  });
  $('.main').addEventListener('change', (e) => { if (e.target.id === 'ut-fee') draw(); });
  $('.main').addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) { const a = e.target.closest('.ak-name'); if (a) rememberName(decodeURIComponent(a.getAttribute('href').split('/').pop()), a.dataset.namn); return; }
    if (t.dataset.typ && t.dataset.typ !== st.typ) { st.typ = t.dataset.typ; st.m = defM(); st.f = {}; st.fee = FEE_MAX; st.s = sorts()[0][0]; st.d = ASC.has(st.s) ? 'asc' : 'desc'; st.q = ''; st.n = PAGE; data = null; setup(); syncUrl(); load(); return; }
    if (t.dataset.m && t.dataset.m !== st.m) { st.m = t.dataset.m; st.f = {}; st.n = PAGE; data = null; setup(); syncUrl(); load(); return; }
    if (t.dataset.fg) { const s = (st.f[t.dataset.fg] ||= new Set()); if (s.has(t.dataset.fk)) s.delete(t.dataset.fk); else s.add(t.dataset.fk); st.n = PAGE; draw(); return; }
    if (t.hasAttribute('data-ftog')) { const o = !$('#ut-side').classList.contains('open'); $('#ut-side').classList.toggle('open', o); t.setAttribute('aria-expanded', String(o)); return; }
    if (t.dataset.sort) { const k = t.dataset.sort; if (st.s === k) st.d = st.d === 'asc' ? 'desc' : 'asc'; else { st.s = k; st.d = ASC.has(k) ? 'asc' : 'desc'; } if (sorts().some((x) => x[0] === k)) $('#ak-sort').value = st.s; st.n = PAGE; draw(); return; }
    if (t.hasAttribute('data-more')) { st.n += PAGE * 2; drawList(); return; }
    if (t.hasAttribute('data-reset')) { st.q = ''; st.f = {}; st.fee = FEE_MAX; $('#ak-q').value = ''; st.n = PAGE; draw(); return; }
    if (t.dataset.star) {
      if (askLogin()) return;
      rememberName(t.dataset.star, t.dataset.namn);
      const on = toggleWatch(t.dataset.star, t.dataset.namn);
      t.setAttribute('aria-pressed', String(!!on)); refreshNav('aktier'); drawSide();
      if (st.f.visa?.has('mina') && !on) drawList();
      toast(on ? `${t.dataset.namn} bevakas` : `${t.dataset.namn} bevakas inte längre`, '');
    }
  });
  load();
}

/* ================= Ordförklaringar ================= */
const ORD = {
  'Riskkoll': 'Vår egen sammanvägning av sju saker som påverkar hur riskabel en aktie är, från 1 (låg) till 10 (hög). Ett högt tal betyder att värdet kan svänga mer, inte att aktien är dålig.',
  'Börsvärde': 'Vad hela bolaget är värt på börsen just nu: aktiekursen gånger antalet aktier.',
  '52 veckor': 'Lägsta och högsta kursen under dagen det senaste året (inte bara stängningskurserna). Visar hur mycket aktien har svängt.',
  'Bransch': 'Vilken typ av verksamhet bolaget har, till exempel teknik, bank eller fastigheter.',
  'Utdelning': 'Den del av vinsten som bolaget betalar ut till ägarna, räknat i procent av aktiekursen (direktavkastning). 3 % betyder ungefär 3 kr per år för varje 100 kr du äger, om utdelningen ligger kvar.',
  'P/E': 'Pris delat med vinst per aktie. Visar hur många års vinst du betalar för aktien. Lågt tal betyder billigare i förhållande till vinsten, men kan också betyda att marknaden tror på sämre tider.',
  'Kurssvängningar': 'Hur mycket och hur snabbt kursen brukar röra sig. Mäts med beta och årets högsta och lägsta kurs.',
  'Beta': 'Jämför aktiens svängningar med börsen. Beta 1 betyder att den svänger som börsen, 1,5 betyder ungefär 50 % mer.',
  'Skulder': 'Hur mycket bolaget har lånat jämfört med ägarnas egna pengar i bolaget (skuld/eget kapital). Mycket lån blir tungt om räntorna stiger.',
  'Värdering': 'Hur dyr aktien är jämfört med vinsten (P/E). Dyra aktier kan falla mycket om bolaget gör besvikelse.',
  'Lönsamhet': 'Hur stor del av försäljningen som blir vinst (vinstmarginal).',
  'Handel': 'Hur mycket aktien köps och säljs per dag. Lite handel gör det svårare att sälja när man vill.',
  'Storlek': 'Bolagets börsvärde. Små bolag svänger ofta mer och granskas mindre av analytiker och media.',
  'Blankning': 'Att låna aktier och sälja dem för att tjäna pengar om kursen faller. Hög blankning betyder att många professionella investerare tror på ett fall. Det är en signal, inte ett facit.',
  'Insynshandel': 'Köp och försäljningar av personer i bolagets ledning och styrelse, och deras närstående. De måste anmäla affärerna till Finansinspektionen.',
  '1 år': 'Hur mycket kursen har gått upp eller ner det senaste året.',
  '5 år': 'Hur mycket kursen har gått upp eller ner de senaste fem åren, utan utdelningar.',
  '3 år': 'Hur mycket kursen har gått upp eller ner de senaste tre åren, utan utdelningar.',
  'Svängning': 'Hur mycket kursen har rört sig upp och ner det senaste året, räknat som årlig standardavvikelse. Under 12 % är Låg, 12–20 % Medel och över 20 % Hög. Fler prickar betyder större svängningar.',
  'Utveckling': 'Kursen det senaste året. Grön om den är högre nu än för ett år sedan.',
  'Avgift': 'Fondens årliga förvaltningsavgift enligt Finansinspektionen. Den dras från fondens värde lite varje dag. 0,20 % betyder ungefär 20 kr per år för varje 10 000 kr.',
  'Fondförmögenhet': 'Hur mycket pengar som finns i fonden totalt.',
  'Ticker': 'Aktiens förkortning på börsen, till exempel VOLV-B.ST för Volvo B på Stockholmsbörsen.',
  'Aktieslag': 'Många svenska bolag har A- och B-aktier. A-aktier har oftast mer rösträtt, B-aktier handlas oftast mest.',
  'ETF': 'En fond som handlas på börsen som en aktie. Den följer ofta ett index, till exempel hela Stockholmsbörsen.',
  'Prislarm': 'Du får en notis när en aktie du bevakar rör sig mer än gränsen du valt under dagen.',
  'Direktavkastning': 'Utdelningen per år i procent av aktiekursen. 3 % betyder ungefär 3 kr per år för varje 100 kr du äger, om utdelningen ligger kvar.',
  'MA50': 'Glidande medelvärde 50 dagar: snittet av de senaste 50 börsdagarnas stängningskurser. Visar trenden på kort sikt.',
  'MA200': 'Glidande medelvärde 200 dagar: snittet av de senaste 200 börsdagarnas stängningskurser, ungefär ett år. Visar den långa trenden.',
  'Insatt': 'Summan av det du betalat för dina köp, med courtage om du skrivit in det. Köp utan belopp räknas inte med.',
  'Sedan köp': 'Hur mycket portföljen är värd nu jämfört med det du satt in, i kronor och procent. Sålda aktier och utdelningar räknas inte med.',
  'Väntad utdelning': 'Vad dina aktier väntas dela ut det kommande året om bolagen betalar samma som senast, omräknat till kronor med dagens växelkurs. Utländsk källskatt är inte avdragen.',
  'Dagar att täcka': 'Hur många dagars normal handel det skulle ta för alla som blankat att köpa tillbaka sina aktier. Ett högt tal betyder att kursen kan stiga snabbt om många vill täcka samtidigt.',
  'ISK-skatt': 'På investeringssparkonto och kapitalförsäkring betalar du en schablonskatt varje år i stället för skatt på vinst. Från 2026 är de första 300 000 kronorna, räknat på alla dina konton tillsammans, skattefria.',
  'Riskvakten': 'Säger till när något ändras i aktier du äger eller bevakar: riskkollen, insynsaffärer, blankning, rapporter och utdelningar. Den beskriver vad som hänt, aldrig vad du ska göra.',
  'Mot OMXS30': 'Hur din tidsviktade avkastning sedan första köpet står sig mot Stockholmsbörsens 30 största bolag (OMXS30) under samma tid, i procentenheter. I diagrammet ser du också vad pengarna hade varit värda i kronor om du satt in dem i OMXS30 samma dagar. Indexet räknas utan utdelningar.',
  'Tidsviktad avkastning': 'Avkastningen räknad dag för dag utan dina insättningar, så att nya köp inte ser ut som vinst. Det är samma sätt som fonder redovisar sin avkastning på. Per år visas när du har minst ett års historik.',
  'Volatilitet': 'Hur mycket kursen brukar svänga, räknat som ett årstal i procent. 20 % betyder att kursen under ett normalt år kan röra sig ungefär 20 % upp eller ner från snittet. Räknat från dagliga stängningskurser.',
  'Fall från toppen': 'Hur många procent kursen har legat under sin högsta nivå hittills. Visar hur djupa och hur långa nedgångarna har varit.',
  'Dålig dag': 'En av 20 börsdagar det senaste året föll kursen minst så här mycket. Kallas ofta VaR 95 %.',
  'Korrelation': 'Hur lika aktien och börsen rör sig från dag till dag, från −1 till 1. 1 betyder att de alltid rör sig åt samma håll, 0 att de inte hänger ihop.',
  'Stresstest': 'Vad som kan hända med aktien om hela börsen faller. Vi visar både en enkel räkning med beta och vad som faktiskt hände vid tidigare fall.',
  'Vad driver riskkollen': 'Riskkollen är ett snitt av flera delar. Här ser du hur stor del av poängen varje del står för. Delar med Hög väger tyngst.',
  'Försäljning': 'Bolagets intäkter under perioden, även kallat nettoomsättning.',
  'Bruttoresultat': 'Försäljningen minus vad varorna eller tjänsterna kostade att ta fram.',
  'Rörelseresultat': 'Vinsten från den vanliga verksamheten, före räntor och skatt. Kallas också EBIT.',
  'Resultat före skatt': 'Vinsten efter räntor men innan skatten är betald.',
  'Nettoresultat': 'Det som blir kvar till ägarna efter alla kostnader, räntor och skatt.',
  'Rörelsemarginal': 'Rörelseresultatet i procent av försäljningen. Visar hur mycket av varje intjänad krona som blir vinst i verksamheten.',
  'Vinstmarginal': 'Nettoresultatet i procent av försäljningen, efter alla kostnader, räntor och skatt.',
  'Vinst per aktie': 'Nettoresultatet delat på antalet aktier. Kallas också EPS.',
  'Fritt kassaflöde': 'Pengarna som verksamheten drar in minus investeringarna. Det är det bolaget kan använda till utdelning, lån eller nya köp.',
  'Utbetald utdelning': 'Hur mycket pengar bolaget betalade ut till ägarna under perioden.',
  'Kassaflöde från rörelsen': 'Pengarna som den vanliga verksamheten faktiskt drog in under perioden.',
  'Investeringar': 'Pengar som gått till maskiner, fabriker och annat som ska användas länge. Visas som minus eftersom pengarna går ut.',
  'Totala tillgångar': 'Allt bolaget äger: fabriker, lager, kundfordringar, kassa och annat.',
  'Eget kapital': 'Ägarnas pengar i bolaget: tillgångarna minus skulderna.',
  'Skulder (lån)': 'Bolagets lån, både korta och långa.',
  'Kassa': 'Pengar på banken och tillgångar som snabbt kan bli pengar.',
  'Soliditet': 'Eget kapital i procent av alla tillgångar. Högre betyder att bolaget har mindre lån i förhållande till vad det äger.',
  'Skuld / eget kapital': 'Lånen delat med ägarnas kapital. 1 betyder lika mycket lån som eget kapital.',
  'Nettoskuld / EBITDA': 'Lånen minus kassan, delat med rörelseresultatet före avskrivningar för ett år. Ungefär hur många års vinst som behövs för att betala tillbaka lånen.',
  'Räntetäckning': 'Rörelseresultatet delat med räntekostnaden. 10 ggr betyder att vinsten räcker till räntorna tio gånger om.',
  'Balanslikviditet': 'Tillgångar som snart blir pengar, delat med skulder som ska betalas inom ett år. Över 1 betyder att de korta skulderna täcks.',
  'Vinst mot utdelning': 'Nettoresultatet delat med utbetald utdelning. Under 1 betyder att bolaget delade ut mer än det tjänade.',
  'P/S': 'Priset jämfört med bolagets försäljning de senaste 12 månaderna. Används ofta för bolag som inte tjänar pengar än.',
  'Försäljningstillväxt': 'Hur mycket försäljningen ändrats jämfört med samma kvartal året innan.',
  'Avkastning på eget kapital': 'Vinsten i procent av det kapital ägarna har i bolaget. Kallas också ROE. Visar hur bra bolaget får pengarna att växa.',
  'Ägs av insiders': 'Andel av aktierna som ägs av personer i ledning och styrelse och av större ägare med insyn, enligt Yahoo Finance.',
  '5 år mot index': 'Hur mycket kursen har gått upp eller ner de senaste fem åren, jämfört med börsindex under samma tid. Utdelningar räknas inte med.',
  'Fakta': 'Grundfakta om bolaget från Yahoo Finance.',
  'Börs': 'Var aktien handlas.',
  'Land': 'Var bolaget har sitt huvudkontor.',
  'Anställda': 'Antal heltidsanställda enligt senaste uppgift.'
};
// En mening om vad varje begrepp betyder för dig som äger aktien. Inga råd, bara vad siffran kan innebära.
const FOR_DIG = {
  "Riskkoll": "Ett högt tal betyder att värdet på det du äger kan svänga mer, så du behöver tåla större upp- och nedgångar. Det säger inget om aktien blir en bra eller dålig affär.",
  "Beta": "Har aktien beta 1,5 och börsen faller 10 % har den brukat falla runt 15 %. Det är ett snitt bakåt i tiden, inget löfte.",
  "P/E": "Ett högt P/E betyder att du betalar mycket för dagens vinst. Då behöver vinsten växa, och en besvikelse kan slå hårt mot kursen.",
  "Kurssvängningar": "Mer svängningar betyder att värdet på ditt innehav kan gå upp och ner mer från dag till dag.",
  "Skulder": "Mycket lån gör bolaget känsligare för högre räntor och sämre tider, vilket kan pressa både kursen och utdelningen.",
  "Värdering": "Är aktien dyr i förhållande till vinsten kan kursen falla mycket om vinsten blir lägre än väntat.",
  "Lönsamhet": "Ett bolag med god marginal har mer utrymme att klara en dålig period utan att gå med förlust.",
  "Handel": "Handlas aktien lite kan det vara svårt att sälja snabbt till det pris du vill, särskilt när många vill sälja samtidigt.",
  "Storlek": "Små bolag kan röra sig mer åt båda hållen och det finns ofta mindre information om dem.",
  "Blankning": "Hög blankning betyder att flera professionella tror på ett fall. Det kan också ge snabba uppgångar om de måste köpa tillbaka aktierna.",
  "Insynshandel": "Ledningen vet mest om bolaget. Köp kan visa att de tror på det, men försäljningar kan ha många skäl, till exempel skatt eller ett husköp.",
  "Volatilitet": "Med 20 % volatilitet och 10 000 kr i aktien kan värdet under ett vanligt år hamna ungefär 2 000 kr över eller under snittet.",
  "Direktavkastning": "Utdelningen kan sänkas eller tas bort om bolaget går sämre. Den är inte garanterad.",
  "Utdelning": "Utdelningen kan sänkas eller tas bort om bolaget går sämre. Den är inte garanterad.",
  "Börsvärde": "Större bolag svänger oftast mindre och följs av fler analytiker och journalister.",
  "52 veckor": "Visar var dagens kurs ligger mellan årets botten och topp, så att du ser hur mycket den har rört sig på ett år.",
  "Fall från toppen": "Visar hur långt ner du kunde ha hamnat om du köpte på toppen, och hur länge det tog att komma tillbaka.",
  "Dålig dag": "Med 10 000 kr i aktien visar det ungefär vad du kunde förlora en dag av tjugo.",
  "Skuld / eget kapital": "Ju mer lån, desto mer av vinsten går till räntor när räntorna stiger.",
  "Vinst mot utdelning": "Under 1 betyder att utdelningen inte täcks av vinsten. Då kan den behöva sänkas om vinsten inte ökar.",
  "Ägs av insiders": "När ledningen äger mycket själv tjänar de på samma sätt som du när aktien går bra, och förlorar när den går dåligt.",
  "Försäljningstillväxt": "Växer försäljningen har bolaget lättare att öka vinsten. Krymper den kan vinsten pressas även om kostnaderna hålls nere.",
  "Fritt kassaflöde": "Det är pengarna som kan gå till utdelning. Är det lägre än utdelningen över tid måste bolaget låna eller sänka den."
};
// Förklaringar sitter på själva texten: håll musen över eller tryck på ordet. En osynlig markör talar om vilket ord det gäller.
const tipMark = (k, txt) => `<span class="tip" data-tip="${esc(k)}"${txt ? ` data-tiptext="${esc(txt)}"` : ''} tabindex="0" role="button" aria-label="Vad betyder ${esc(k)}?" aria-expanded="false"></span>`;
const tip = (k) => (ORD[k] ? tipMark(k) : '');
// En gemensam förklaringsruta för hela sidan
(() => {
  let box = null; let owner = null; let byHover = false; let hov = null;
  const hostOf = (el) => { try { return el?.closest?.(':has(> .tip)') || null; } catch { return null; } };
  const markOf = (host) => host?.querySelector(':scope > .tip');
  const close = () => { if (box) { box.remove(); box = null; } if (owner) { markOf(owner)?.setAttribute('aria-expanded', 'false'); owner.classList.remove('tip-on'); owner = null; } byHover = false; };
  const open = (host, hover) => {
    const m = markOf(host); if (!m) return;
    close(); owner = host; byHover = hover; m.setAttribute('aria-expanded', 'true'); host.classList.add('tip-on');
    box = document.createElement('div'); box.className = 'tip-box'; box.setAttribute('role', 'tooltip');
    const k = m.dataset.tip; const fd = FOR_DIG[k];
    // Förklaringen och regeln visas som egna stycken, så att båda kan översättas var för sig
    const def = ORD[k] || ''; let extra = m.dataset.tiptext || ''; if (def && extra.startsWith(def)) extra = extra.slice(def.length).trim(); if (!def && !extra) extra = '';
    box.innerHTML = `<b>${esc(k)}</b>${def ? `<span>${esc(def)}</span>` : ''}${extra ? `<span>${esc(extra)}</span>` : ''}${fd ? `<span class="tip-fd"><i>För dig:</i> ${esc(fd)}</span>` : ''}<a href="/ordlista" data-link>Fler förklaringar</a>`;
    document.body.append(box);
    const r = host.getBoundingClientRect(); const w = Math.min(320, innerWidth - 24);
    box.style.width = w + 'px';
    box.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + Math.min(r.width, 160) / 2 - w / 2)) + 'px';
    const below = r.bottom + 8 + box.offsetHeight < innerHeight;
    box.style.top = (below ? r.bottom + 8 + scrollY : r.top - 8 - box.offsetHeight + scrollY) + 'px';
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('.tip-box')) return;
    const host = hostOf(e.target);
    // Knappar och länkar inuti texten gör sitt vanliga jobb, till exempel sortering
    const inter = e.target.closest?.('a,button,input,select,label,[data-btab],[data-bgo]');
    if (!host || (inter && host.contains(inter) && inter !== host)) { if (box) close(); return; }
    e.preventDefault(); e.stopPropagation();
    if (owner === host && !byHover) { close(); return; }
    open(host, false);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('tip')) { e.preventDefault(); const h = e.target.parentElement; if (owner === h) close(); else open(h, false); }
  });
  // Med mus räcker det att hålla över texten
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const host = hostOf(e.target); if (!host || owner === host) return;
    clearTimeout(hov); hov = setTimeout(() => { if (owner !== host && host.matches(':hover')) open(host, true); }, 180);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const host = hostOf(e.target); clearTimeout(hov); if (!host || owner !== host || !byHover) return;
    const to = e.relatedTarget; if (to && (host.contains(to) || to.closest?.('.tip-box'))) return;
    close();
  });
  document.addEventListener('pointerleave', (e) => { if (byHover && e.target === box) close(); }, true);
  window.addEventListener('popstate', close);
  window.addEventListener('scroll', () => { if (byHover) close(); }, { passive: true });
  document.addEventListener('mk-navigate', close);
})();

function viewOrdlista() {
  return `${topbar([['Översikt', '/oversikt'], ['Ordlista', '/ordlista']], false)}
  <div class="stack" style="gap:6px"><span class="eyebrow">Börsens ord på enkel svenska</span><h1 class="title">Ordlista</h1></div>
  <section class="card" style="padding:8px 24px">
    <dl class="glossary">${Object.entries(ORD).sort((a, b) => a[0].localeCompare(b[0], 'sv')).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  </section>
  ${footer()}`;
}

/* ================= Så räknas riskkollen ================= */
// Öppen beskrivning av modellen. Allt här ska stämma med netlify/lib/risk.mjs och B_FIN.
const L2 = (sv, en) => (EN ? en : sv);
const M_SRC = { 'Kurssvängningar': 'Yahoo Finance', 'Skulder': 'Yahoo Finance', 'Värdering': 'Yahoo Finance', 'Lönsamhet': 'Yahoo Finance', 'Handel': 'Yahoo Finance', 'Storlek': 'Yahoo Finance', 'Blankning': L2('Finansinspektionen, bara svenska aktier', 'Finansinspektionen, Swedish stocks only') };
function viewMetod() {
  const parts = Object.keys(B_RULES);
  return `${topbar([['Översikt', '/oversikt'], [L2('Så räknas riskkollen', 'How the risk check works'), '/metod']], false)}
  <div class="stack" style="gap:6px"><span class="eyebrow">${L2('Öppen metod', 'Open method')}</span><h1 class="title">${L2('Så räknas riskkollen', 'How the risk check works')}</h1>
    <p class="muted" style="margin:0;max-width:760px">${L2('Riskkollen är vår egen förenkling av hur mycket en aktie kan svänga i värde, från 1 (låg) till 10 (hög). Den räknas med samma fasta regler för alla aktier. Ingen AI och ingen person bedömer bolagen för hand, och ingen kan betala för en bättre siffra.', 'The risk check is our own simplification of how much a stock can swing in value, from 1 (low) to 10 (high). It is calculated with the same fixed rules for every stock. No AI and no person rates the companies by hand, and nobody can pay for a better number.')}</p></div>
  <section class="card m-sec"><h2 class="m-h"><span>1</span>${L2('Sju delar, var och en Låg, Medel eller Hög', 'Seven parts, each Low, Medium or High')}</h2>
    <div class="table-wrap"><table class="m-tbl"><thead><tr><th>${L2('Del', 'Part')}</th><th>${L2('Vad den mäter', 'What it measures')}</th><th>${L2('Gränser', 'Limits')}</th><th>${L2('Källa', 'Source')}</th></tr></thead><tbody>
    ${parts.map((n) => `<tr><th scope="row">${esc(n)}</th><td>${esc(ORD[n] || '')}${FOR_DIG[n] ? `<span class="m-fd"><i>För dig:</i> ${esc(FOR_DIG[n])}</span>` : ''}</td><td>${esc(B_RULES[n])}</td><td class="small muted">${esc(M_SRC[n])}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="b-src">${L2('Saknas data för en del hoppas den över. Negativt eget kapital räknas som Hög skuld, och ett bolag utan vinst får Hög värdering.', 'If data is missing for a part it is skipped. Negative equity counts as High debt, and a company without profit gets High valuation.')}</p></section>
  <section class="card m-sec"><h2 class="m-h"><span>2</span>${L2('Från delar till en siffra', 'From parts to one number')}</h2>
    <ol class="m-ol">
      <li>${L2('Låg räknas som 1, Medel som 2 och Hög som 3.', 'Low counts as 1, Medium as 2 and High as 3.')}</li>
      <li>${L2('Vi tar snittet av alla delar som finns.', 'We take the average of all parts that exist.')}</li>
      <li>${L2('Snittet räknas om till skalan 1–10: (snitt − 1) ÷ 2 × 9 + 1, avrundat till heltal.', 'The average is converted to the 1–10 scale: (average − 1) ÷ 2 × 9 + 1, rounded to a whole number.')}</li>
      <li>${L2('Har någon del Hög blir riskkollen minst 4, så att en stor risk inte göms av många små.', 'If any part is High the risk check is at least 4, so one big risk is not hidden by many small ones.')}</li>
      <li>${L2('Det krävs minst tre delar. Annars visar vi För lite data i stället för en siffra.', 'At least three parts are needed. Otherwise we show Too little data instead of a number.')}</li>
    </ol>
    <div class="m-ex"><b>${L2('Exempel', 'Example')}</b><span>${L2('Två delar Medel och fem Låg ger snittet 9 ÷ 7 = 1,29. Omräknat blir det (1,29 − 1) ÷ 2 × 9 + 1 = 2,3, alltså riskkoll 2.', 'Two parts Medium and five Low give the average 9 ÷ 7 = 1.29. Converted that is (1.29 − 1) ÷ 2 × 9 + 1 = 2.3, so risk check 2.')}</span></div>
    <p class="b-src">${L2('1–3 visas som Låg, 4–6 som Medel och 7–10 som Hög.', '1–3 is shown as Low, 4–6 as Medium and 7–10 as High.')}</p></section>
  <section class="card m-sec"><h2 class="m-h"><span>3</span>${L2('Var siffrorna kommer ifrån', 'Where the numbers come from')}</h2>
    <ul class="m-ul">
      <li><b>Yahoo Finance</b> ${L2('ger kurser, beta, P/E, vinstmarginal, skulder, handel och börsvärde. Saknar Yahoo en aktie används Finnhub.', 'provides prices, beta, P/E, profit margin, debt, trading and market cap. If Yahoo lacks a stock, Finnhub is used.')}</li>
      <li><b>Finansinspektionen</b> ${L2('ger blankning och insynshandel för svenska aktier. Blankning anmäls från 0,5 % av aktierna, så mindre positioner syns inte.', 'provides short selling and insider trading for Swedish stocks. Short positions are reported from 0.5 % of the shares, so smaller positions are not visible.')}</li>
      <li>${L2('Riskkollen räknas om när någon öppnar aktien, högst var 15:e minut. Nyckeltal från rapporter ändras först när bolaget lämnar en ny rapport.', 'The risk check is recalculated when someone opens the stock, at most every 15 minutes. Key figures from reports only change when the company publishes a new report.')}</li>
      <li>${L2('Vid varje siffra på bolagssidan står källan. Ser något fel ut, jämför gärna med bolagets egen rapport.', 'The source is shown next to the numbers on the company page. If something looks wrong, compare with the company\'s own report.')}</li>
    </ul></section>
  <section class="card m-sec"><h2 class="m-h"><span>4</span>${L2('Finansiell styrka under Riskanalys', 'Financial strength under Risk analysis')}</h2>
    <p class="muted" style="margin:0">${L2('Under Riskanalys visar vi också sex mått på bolagets finanser. De ingår inte i riskkollen. Nivåerna är våra egna enkla gränser:', 'Under Risk analysis we also show six measures of the company\'s finances. They are not part of the risk check. The levels are our own simple limits:')}</p>
    <div class="table-wrap"><table class="m-tbl"><tbody>${Object.values(B_FIN).map((c) => `<tr><th scope="row">${esc(c.k)}</th><td>${esc(ORD[c.k] || '')}</td><td>${esc(c.rule)}</td></tr>`).join('')}</tbody></table></div>
    <p class="b-src">${L2('Banker och bolag med egen finansverksamhet har ofta högre skulder av naturliga skäl, så jämför hellre med liknande bolag.', 'Banks and companies with their own finance business often have higher debt for natural reasons, so compare with similar companies instead.')}</p></section>
  <section class="card m-sec" id="hz"><h2 class="m-h"><span>5</span>${L2('Tidshorisont, kursläge och börsen just nu', 'Time horizon, price position and the market right now')}</h2>
    <ul class="m-ul">
      <li>${L2('<b>Tidshorisont:</b> varje månad i aktiens kurshistorik räknas som en tänkt köpdag. Sedan räknar vi hur det hade gått efter 1, 3, 5 och 10 år. Gått back är andelen startmånader där kursen var lägre efteråt. Mitten är medianen. Vi använder månadskurser utan utdelningar, så utfallen blir lägre än vad en ägare faktiskt fått.', '<b>Time horizon:</b> every month in the price history counts as an imagined day of purchase. Then we calculate how it would have gone after 1, 3, 5 and 10 years. Lost money is the share of start months where the price was lower afterwards. Middle is the median. We use monthly prices without dividends, so the outcomes are lower than what an owner actually received.')}</li>
      <li>${L2('<b>Kursläge:</b> senaste stängningskursen jämfört med högsta och lägsta stängningskurs de senaste 52 veckorna, och med snittet av de senaste 50 och 200 börsdagarnas stängningskurser.', '<b>Price position:</b> the latest closing price compared with the highest and lowest closing price over the last 52 weeks, and with the average of the last 50 and 200 trading days\' closing prices.')}</li>
      <li>${L2('<b>Börsen just nu:</b> trenden är OMXS30 mot sitt snitt för 200 börsdagar. Svängningarna är de senaste 20 dagarnas svängningar i årstakt jämfört med alla 20-dagarsperioder de senaste fem åren: under den lägsta fjärdedelen är lugnare än vanligt, över den högsta är oroligare än vanligt. Bredden är hur många av de 30 mest omsatta aktierna på Stockholmsbörsen som ligger över sitt eget 200-dagarssnitt. Räknas om varje timme.', '<b>The market right now:</b> the trend is OMXS30 against its 200-day average. The swings are the last 20 days\' swings at a yearly rate compared with all 20-day periods over the last five years: below the lowest quarter is calmer than usual, above the highest is more turbulent than usual. The breadth is how many of the 30 most traded stocks on the Stockholm Stock Exchange are above their own 200-day average. Recalculated every hour.')}</li>
      <li>${L2('Inget av det här är signaler att köpa eller sälja. Det beskriver hur det har sett ut.', 'None of this is a signal to buy or sell. It describes how things have looked.')}</li>
    </ul></section>
  <section class="card m-sec"><h2 class="m-h"><span>6</span>${L2('Vad riskkollen inte säger', 'What the risk check does not say')}</h2>
    <ul class="m-ul">
      <li>${L2('Den säger inte om en aktie är ett bra eller dåligt köp. Låg risk kan också betyda låg tillväxt.', 'It does not say whether a stock is a good or bad buy. Low risk can also mean low growth.')}</li>
      <li>${L2('Den bygger på hur det har sett ut, inte på vad som kommer att hända.', 'It is based on how things have looked, not on what will happen.')}</li>
      <li>${L2('Den jämför inte med branschen. En bank och ett mjukvarubolag bedöms med samma gränser.', 'It does not compare with the industry. A bank and a software company are judged by the same limits.')}</li>
      <li>${L2('Fonder och ETF:er saknar ofta nyckeltal och får därför oftast För lite data.', 'Funds and ETFs often lack key figures and therefore usually get Too little data.')}</li>
      <li>${L2('Det är ingen investeringsrådgivning. Fatta egna beslut och sprid gärna riskerna.', 'It is not investment advice. Make your own decisions and spread your risks.')}</li>
    </ul>
    <p class="b-src">${L2('Ändrar vi reglerna skriver vi det här. Senast ändrad 18 november 2026.', 'If we change the rules we write it here. Last changed 18 November 2026.')}</p></section>
  ${footer()}`;
}

/* ================= Om oss ================= */
// Fylls i med Albins svar. Tomma fält visas inte.
const OM = {
  // Texten på sidan Om oss. Ändra fritt, men behåll citattecknen ' runt varje text.
  namn: 'Albin Karlsson',
  ansvarig: 'Albin Karlsson',
  roll: 'Grundare av Finanskollen',
  stad: '',
  bild: '/assets/albin-karlsson.jpg',
  mejl: 'kontakt.finanskollen@gmail.com',
  orgnr: '',
  ingress: 'Jag vill att alla ska kunna känna sig trygga när de sparar i aktier. Finanskollen visar risken i ett bolag på enkel svenska, med fakta från öppna källor, så att du kan förstå innan du sätter in pengar.',
  historia: [
    'Jag heter Albin Karlsson. Jag pluggar fortfarande och bygger Finanskollen på fritiden.',
    'Jag har sett hur otrygg finansvärlden kan kännas. Det som syns mest är folk som säljer tips, bedragare skriver i DM och köper annonser, och den som vill kolla själv får leta på fem olika ställen.',
    'Därför byggde jag Finanskollen. Här samlas det viktigaste på ett ställe: risken i varje bolag, vad ledningen själv köper och säljer, hur många som satsar på att kursen ska falla och hur kursen reagerat på bolagens rapporter. Allt med öppna regler, så att du kan se exakt varför en aktie får sin siffra.',
    'Jag lägger till det användarna ber om, så hör gärna av dig med feedback. Jag läser allt.'
  ],
  forVem: 'Finanskollen är till för alla, oavsett om du aldrig har ägt en aktie eller har handlat i många år.',
  loften: [
    'Jag ger aldrig köp- eller säljtips. Sidan visar fakta och förklarar risken, du bestämmer själv.',
    'Jag säljer aldrig dina uppgifter, och sidan visar ingen reklam som spårar dig.',
    'Sidan visar alltid varifrån informationen kommer och när den hämtades.',
    'Saknas det data står det det, i stället för en gissning.'
  ],
  vi: 'jag'
};

function viewOm() {
  const p = OM.vi === 'vi';
  return `${topbar([['Översikt', '/oversikt'], ['Om oss', '/om']], false)}
  <div class="stack" style="gap:6px"><span class="eyebrow">Vem står bakom Finanskollen?</span><h1 class="title">Om oss</h1></div>
  <div class="om-grid">
    <section class="card om-person">
      ${OM.bild ? `<img src="${esc(OM.bild)}" alt="${esc(OM.namn)}" class="om-photo" width="120" height="120">` : `<span class="avatar om-photo" aria-hidden="true">${esc(OM.namn.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>`}
      <div><b style="font-size:20px;font-weight:500">${esc(OM.namn)}</b><div class="muted">${esc([OM.roll, OM.stad].filter(Boolean).join(' · '))}</div></div>
      ${OM.mejl ? `<div class="om-contact"><a class="btn" href="mailto:${esc(OM.mejl)}">${svg('chat', 15, '#FFFFFF')} Mejla ${p ? 'oss' : 'mig'}</a><a class="small om-mail" href="mailto:${esc(OM.mejl)}">${esc(OM.mejl)}</a></div>` : ''}
      <p class="small muted" style="margin:0">${OM.orgnr ? `Organisationsnummer ${esc(OM.orgnr)}.` : `Finanskollen drivs just nu av ${esc(OM.namn)} som privatperson.`}</p>
    </section>
    <div class="stack" style="gap:20px">
      <section class="card co-section"><p class="lead" style="margin:0">${esc(OM.ingress)}</p>
        ${OM.historia.map((t) => `<p style="margin:0;font-size:16px;line-height:1.6">${esc(t)}</p>`).join('')}
        ${OM.forVem ? `<p style="margin:0;font-size:16px;line-height:1.6">${esc(OM.forVem)}</p>` : ''}
      </section>
      <section class="card co-section"><span class="label-up">${p ? 'Våra' : 'Mina'} löften till dig</span>
        <ul class="om-list">${OM.loften.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </section>
      <section class="card co-section"><span class="label-up">Varifrån kommer informationen?</span>
        <ul class="om-list">
          <li><b>Kurser, nyckeltal och nyheter:</b> Yahoo Finance, med Finnhub som reserv.</li>
          <li><b>Insynshandel och blankning:</b> Finansinspektionens öppna register.</li>
          <li><b>Bolagsmeddelanden:</b> Nasdaq Nordic.</li>
          <li><b>Bolagsbeskrivningar och historia:</b> Wikipedia och Wikidata.</li>
          <li><b>AI-sammanfattningar:</b> skrivs av Claude utifrån nyhetsrubrikerna och märks alltid som AI.</li>
          <li><b>Riskkollen:</b> räknas med fasta regler som förklaras på varje bolagssida. Den är en förenkling och inte ett råd.</li>
        </ul>
      </section>
      <section class="card co-section"><span class="label-up">Bra att veta</span>
        <p style="margin:0">Finanskollen ger ingen investeringsrådgivning. Allt du läser här är information, inte en rekommendation att köpa eller sälja. Har du frågor om ditt sparande, prata med din bank eller en rådgivare med tillstånd från Finansinspektionen.</p>
        <p style="margin:0">Har någon kontaktat dig om en placering som låter för bra för att vara sann? Kolla <a href="https://www.fi.se/sv/vara-register/varningslistan/" target="_blank" rel="noopener noreferrer">Finansinspektionens varningslista</a> innan du gör något.</p>
        <p style="margin:0">Finanskollen byggs av Albin Karlsson. Koden skrivs med hjälp av AI. Idéerna, reglerna bakom riskkollen och kontrollen av att siffrorna stämmer mot riktiga kurser gör Albin.</p>
        <p class="small" style="margin:0"><a href="/integritet" data-link>Så hanterar vi dina uppgifter</a> · <a href="/ordlista" data-link>Ordlista</a></p>
      </section>
    </div>
  </div>
  ${footer()}`;
}

/* ================= Integritet ================= */
const SUPA_REGION = 'Sverige, inom EU';
function viewIntegritet() {
  return `${topbar([['Översikt', '/oversikt'], ['Integritet', '/integritet']], false)}
  <div class="stack" style="gap:6px"><span class="eyebrow">Senast uppdaterad 9 november 2026</span><h1 class="title">Så hanterar vi dina uppgifter</h1></div>
  <section class="card co-section prose-sec">
    <h2 class="section">Kort sagt</h2>
    <ul class="om-list">
      <li>Vi sparar bara det som behövs för att ditt konto ska fungera: e-post, namn, din bevakning och dina prislarm.</li>
      <li>Vi säljer aldrig dina uppgifter, visar ingen reklam och använder inga spårningscookies.</li>
      <li>Du kan radera ditt konto och allt som hör till det när du vill, med en knapp under <a href="/konto" data-link>Mitt konto</a>.</li>
    </ul>

    <h2 class="section">Vilka uppgifter sparas?</h2>
    <ul class="om-list">
      <li><b>Konto:</b> din e-postadress, ditt namn och ett lösenord. Lösenordet sparas krypterat och kan inte läsas av någon, inte heller av oss.</li>
      <li><b>Inställningar:</b> vilka aktier du bevakar, dina prislarm, dina val för insyns- och blankningslarm, om du vill ha veckobrevet och om du har gått igenom startguiden.</li>
      <li><b>Besöksstatistik:</b> vi räknar hur många som besöker sidan, vilka sidor de läser, varifrån de kommer (till exempel google.com) och om de använder mobil eller dator. Inga cookies används och inget sparas i din webbläsare. För att räkna unika besökare används en förvrängd kod av IP-adress och webbläsare som raderas efter högst två dygn. IP-adressen sparas aldrig.</li>
      <li><b>Portföljer:</b> innehaven du själv skriver in eller importerar under Min portfölj. De syns bara för dig.</li>
      <li><b>Import från banken:</b> filen från Avanza eller Nordnet läses bara i din webbläsare. Själva filen skickas aldrig till oss, bara köpen du väljer att lägga in.</li>
      <li><b>I din webbläsare:</b> din inloggning, din bevakning och dina val sparas lokalt (localStorage) så att sidan går snabbt. Det är inte spårningscookies och försvinner om du rensar webbläsaren.</li>
      <li><b>Tekniska loggar:</b> när du besöker sidan sparar vår webbhotell en kort logg med bland annat din IP-adress, för att kunna hitta fel och stoppa attacker. Loggarna rensas automatiskt.</li>
    </ul>

    <h2 class="section">Var sparas de?</h2>
    <ul class="om-list">
      <li><b>Konton och dina sparade uppgifter</b> sparas hos Supabase${SUPA_REGION ? `, på servrar i ${esc(SUPA_REGION)}` : ''}. Varje användare kan bara läsa sin egen information.</li>
      <li><b>Sidan</b> körs hos Netlify. Deras servrar kan finnas utanför EU, och överföringen sker då med EU:s standardavtalsklausuler.</li>
    </ul>

    <h2 class="section">Delar vi något med andra?</h2>
    <ul class="om-list">
      <li>Kurser, nyheter och register hämtas av vår server från Yahoo Finance, Finnhub, Finansinspektionen och Wikipedia. Din IP-adress och dina uppgifter skickas inte till dem.</li>
      <li>AI-sammanfattningarna skapas av Anthropic (Claude). Bara nyhetsrubriker skickas dit, aldrig något om dig.</li>
      <li>Loggar du in med Google får vi ditt namn, din e-postadress och din profilbild från Google. Vi får aldrig ditt lösenord, och Google ser inte vad du gör på Finanskollen.</li>
      <li>Har du valt veckobrevet skickas det via Resend, en tjänst för e-post. De får din e-postadress och mejlets innehåll, inget annat.</li>
      <li>Typsnittet ligger på vår egen server, så inget skickas till Google.</li>
    </ul>

    <h2 class="section">Notiser</h2>
    <p style="margin:0">Prislarmen och larmen om insynshandel och blankning räknas ut i din webbläsare. Notiserna skickas inte via någon annan tjänst, och du kan stänga av dem i webbläsarens inställningar.</p>

    <h2 class="section">Dina rättigheter</h2>
    <p style="margin:0">Enligt dataskyddsförordningen (GDPR) har du rätt att få veta vilka uppgifter vi har om dig, få fel rättade och få allt raderat. Det mesta ser du själv under Mitt konto, där du också kan radera kontot. ${OM.mejl ? `Har du frågor, mejla <a href="mailto:${esc(OM.mejl)}">${esc(OM.mejl)}</a>.` : ''} Tycker du att vi hanterar dina uppgifter fel kan du klaga hos <a href="https://www.imy.se" target="_blank" rel="noopener noreferrer">Integritetsskyddsmyndigheten (IMY)</a>.</p>

    <h2 class="section">Vem ansvarar?</h2>
    <p style="margin:0">${esc(OM.ansvarig || OM.namn)}${OM.orgnr ? `, organisationsnummer ${esc(OM.orgnr)}` : ', som driver Finanskollen som privatperson,'} ansvarar för behandlingen av dina personuppgifter. Kontakt: <a href="mailto:${esc(OM.mejl)}">${esc(OM.mejl)}</a>. Läs mer <a href="/om" data-link>om oss</a>.</p>
  </section>
  ${footer()}`;
}

/* ================= Radera konto ================= */
// Använder databasfunktionen delete_my_account i Supabase. Den raderar bara den inloggade användaren.
async function deleteAccount() {
  const c = await accCfg(); const t = await token();
  if (!c || !t) throw new Error('Inte inloggad');
  const res = await fetch(c.url + '/rest/v1/rpc/delete_my_account', { method: 'POST', headers: { apikey: c.anon, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: '{}' });
  if (res.status === 404) throw Object.assign(new Error('saknas'), { code: 'missing' });
  if (!res.ok) throw new Error('Radering misslyckades (' + res.status + ')');
  for (const k of ['mk-session', 'mk-sync-user', WKEY, LKEY, 'mk-larm-skickat', 'mk-onboarded', NKEY, 'mk-portfolj', 'mk-ova', KKEY, PRKEY, 'mk-kalender', 'mk-anteckningar', 'mk-ritningar']) { try { localStorage.removeItem(k); } catch { /* privat läge */ } }
  ACC.session = null; ACC.user = null; writeLS('mk-user', null);
}
/* ================= Delbild per bolag ================= */
// Bilden ritas i webbläsaren, 1200 × 630 som X och LinkedIn visar. Inget skickas till någon server.
async function shareImage(s) {
  try { await document.fonts?.load?.('500 40px Onest'); } catch { /* reservtypsnitt */ }
  const W = 1200; const H = 630; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = (w, px) => `${w} ${px}px Onest, system-ui, sans-serif`;
  const col = { bg: '#0E1013', card: '#171A1F', line: '#2A2E35', ink: '#F2F3F5', ink2: '#C4C7CC', mute: '#8A8F98', up: '#4CC38A', warn: '#E7B547', down: '#F07167' };
  const lc = (l) => [null, col.up, col.warn, col.down][l] || col.mute;
  g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
  const grd = g.createRadialGradient(W * 0.85, -80, 40, W * 0.85, -80, 700); grd.addColorStop(0, 'rgba(91,140,255,0.18)'); grd.addColorStop(1, 'rgba(91,140,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = col.ink; g.font = F(500, 26); g.fillText('Finanskollen', 64, 76);
  g.fillStyle = col.mute; g.font = F(400, 20); g.fillText(EN ? 'Risk check' : 'Riskkoll', 64, 106);
  // Namn och ticker
  const name = ovName(s.sym) || s.namn; g.fillStyle = col.ink; let fs = 60; g.font = F(500, fs); while (g.measureText(name).width > 640 && fs > 34) { fs -= 2; g.font = F(500, fs); }
  g.fillText(name, 64, 220); g.fillStyle = col.mute; g.font = F(400, 24); g.fillText(`${s.sym}${s.typ && s.typ !== 'Aktie' ? ' · ' + s.typ : ''}`, 64, 262);
  // Mätare
  const p = s.poang; const lvl = p != null ? lvlOf(p) : null; const cx = 960; const cy = 300; const r = 150;
  for (let i = 0; i < 10; i++) { const a0 = Math.PI + i * Math.PI / 10 + 0.03; const a1 = Math.PI + (i + 1) * Math.PI / 10 - 0.03; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.lineWidth = 26; g.lineCap = 'butt'; g.strokeStyle = p != null && i < p ? (i < 3 ? col.up : i < 6 ? col.warn : col.down) : col.line; g.stroke(); }
  g.textAlign = 'center'; g.fillStyle = col.ink; g.font = F(500, 96); g.fillText(p != null ? String(p) : '–', cx, cy - 10);
  g.fillStyle = col.mute; g.font = F(400, 22); g.fillText(EN ? 'of 10' : 'av 10', cx, cy + 24);
  if (lvl) { const t = EN ? ['', 'Low', 'Medium', 'High'][lvl] : LV[lvl].t; g.font = F(500, 24); const tw = g.measureText(t).width + 36; g.fillStyle = lc(lvl) + '2E'; g.beginPath(); g.roundRect(cx - tw / 2, cy + 50, tw, 40, 20); g.fill(); g.fillStyle = lc(lvl); g.fillText(t, cx, cy + 78); }
  g.textAlign = 'left';
  // Tre delar: de med högst nivå först
  const parts = (s.faktorer || []).map(([n, l, v]) => ({ n, l, v: String(v).split(' · ')[0] })).sort((a, b) => b.l - a.l).slice(0, 3);
  let y = 340;
  for (const x of parts) {
    g.fillStyle = col.card; g.beginPath(); g.roundRect(64, y - 34, 640, 56, 12); g.fill();
    g.fillStyle = lc(x.l); g.beginPath(); g.arc(92, y - 6, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = col.ink; g.font = F(500, 22); g.fillText(trS(x.n), 114, y);
    g.fillStyle = col.ink2; g.font = F(400, 20); const vv = trS(x.v); g.textAlign = 'right'; g.fillText(vv.length > 34 ? vv.slice(0, 33) + '…' : vv, 684, y); g.textAlign = 'left';
    y += 68;
  }
  if (!parts.length) { g.fillStyle = col.mute; g.font = F(400, 22); g.fillText(EN ? 'Too little data for a risk check' : 'För lite data för en riskkoll', 64, 360); }
  g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath(); g.moveTo(64, 560); g.lineTo(W - 64, 560); g.stroke();
  g.fillStyle = col.ink2; g.font = F(400, 20); g.fillText(`finanskollen.live/bolag/${s.sym}`, 64, 596);
  g.textAlign = 'right'; g.fillStyle = col.mute; g.fillText(`${EN ? 'Fixed rules · Not investment advice' : 'Fasta regler · Inget köpråd'} · ${dayKey(new Date())}`, W - 64, 596); g.textAlign = 'left';
  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
async function shareStock(s) {
  const url = location.origin + '/bolag/' + encodeURIComponent(s.sym); const title = `${s.namn} · Finanskollen`;
  const text = s.poang != null ? (EN ? `Risk check for ${ovName(s.sym)}: ${s.poang} of 10.` : `Riskkollen för ${ovName(s.sym)}: ${s.poang} av 10.`) : title;
  let blob = null; try { blob = await shareImage(s); } catch { /* bilden är ett tillägg, länken fungerar ändå */ }
  const file = blob ? new File([blob], `finanskollen-${s.sym}.png`, { type: 'image/png' }) : null;
  // I mobilen: dela bild och länk direkt med telefonens delningsmeny
  if (file && navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [file], title, text: `${text} ${url}` }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
  const img = blob ? URL.createObjectURL(blob) : null;
  const d = document.createElement('div'); d.className = 'modal-back';
  const q = encodeURIComponent;
  d.innerHTML = `<div class="modal card share-m" role="dialog" aria-modal="true" aria-labelledby="sh-h">
    <h2 class="section" id="sh-h" style="font-size:20px">${EN ? 'Share' : 'Dela'} ${esc(ovName(s.sym))}</h2>
    ${img ? `<img src="${img}" alt="${esc(text)}" class="share-img">` : ''}
    <div class="chips share-acts">
      ${img ? `<a class="btn small" href="${img}" download="finanskollen-${esc(s.sym)}.png">${EN ? 'Download image' : 'Ladda ner bilden'}</a>` : ''}
      <button type="button" class="btn small ghost" data-copy>${EN ? 'Copy link' : 'Kopiera länken'}</button>
      <a class="btn small ghost" href="https://x.com/intent/post?text=${q(text)}&url=${q(url)}" target="_blank" rel="noopener noreferrer">X</a>
      <a class="btn small ghost" href="https://www.linkedin.com/sharing/share-offsite/?url=${q(url)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
    </div>
    <p class="small faint" style="margin:0">${EN ? 'Download the image and attach it to your post. The link shows the full analysis.' : 'Ladda ner bilden och lägg den i ditt inlägg. Länken visar hela analysen.'}</p>
    <div class="chips" style="justify-content:flex-end"><button class="btn ghost small" type="button" data-no>${EN ? 'Close' : 'Stäng'}</button></div></div>`;
  document.body.append(d);
  const close = () => { d.remove(); if (img) setTimeout(() => URL.revokeObjectURL(img), 1000); };
  d.addEventListener('click', async (e) => {
    if (e.target === d || e.target.closest('[data-no]')) { close(); return; }
    if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(url); toast(EN ? 'The link is copied' : 'Länken är kopierad', ''); } catch { toast(EN ? 'Could not copy' : 'Kunde inte kopiera', url); } }
  });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  d.querySelector('[data-copy]')?.focus();
}
function confirmDelete(onYes) {
  const d = document.createElement('div'); d.className = 'modal-back';
  d.innerHTML = `<div class="modal card" role="dialog" aria-modal="true" aria-labelledby="del-h">
    <h2 class="section" id="del-h" style="font-size:22px">Radera ditt konto?</h2>
    <p style="margin:0">Ditt konto, ditt namn, din bevakning, dina prislarm och dina portföljer raderas för alltid. Det går inte att ångra.</p>
    <label class="field"><span>Skriv RADERA för att bekräfta</span><input type="text" autocomplete="off" data-confirm></label>
    <p class="small" role="status" data-msg style="margin:0;min-height:1em"></p>
    <div class="chips" style="justify-content:flex-end"><button class="btn ghost" type="button" data-no>Avbryt</button><button class="btn danger" type="button" data-yes disabled>Radera kontot</button></div></div>`;
  document.body.append(d);
  const inp = d.querySelector('[data-confirm]'); const yes = d.querySelector('[data-yes]');
  inp.focus();
  inp.addEventListener('input', () => { yes.disabled = inp.value.trim().toUpperCase() !== 'RADERA'; });
  const close = () => d.remove();
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-no]')) close(); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  yes.addEventListener('click', async () => {
    yes.disabled = true; d.querySelector('[data-msg]').textContent = 'Raderar …';
    try { await onYes(); close(); }
    catch (err) { yes.disabled = false; d.querySelector('[data-msg]').textContent = err.code === 'missing' ? `Radering är inte påslagen än. ${OM.mejl ? 'Mejla ' + OM.mejl + ' så raderar vi kontot åt dig.' : 'Kontakta oss så raderar vi kontot åt dig.'}` : 'Det gick inte att radera just nu. Prova igen om en stund.'; }
  });
}

/* ================= Kom igång: välj aktier ================= */
const START_VAL = [
  ['VOLV-B.ST', 'Volvo B', 'Lastbilar och bussar'], ['INVE-B.ST', 'Investor B', 'Investmentbolag'], ['ERIC-B.ST', 'Ericsson B', 'Telekom'],
  ['HM-B.ST', 'H&M B', 'Kläder'], ['ATCO-A.ST', 'Atlas Copco A', 'Industri'], ['SEB-A.ST', 'SEB A', 'Bank'],
  ['AZN.ST', 'AstraZeneca', 'Läkemedel'], ['SAAB-B.ST', 'Saab B', 'Försvar'], ['EVO.ST', 'Evolution', 'Onlinespel'],
  ['AAPL', 'Apple', 'Teknik, USA'], ['NVDA', 'Nvidia', 'Halvledare, USA'], ['MSFT', 'Microsoft', 'Mjukvara, USA'],
  ['TSLA', 'Tesla', 'Elbilar, USA'], ['AMZN', 'Amazon', 'E-handel, USA'], ['SPY', 'S&P 500', 'Fond (ETF), USA'], ['EWD', 'Sverige', 'Fond (ETF)']
];
const onboarded = () => !!(ACC.user?.user_metadata?.onboarded || readLS('mk-onboarded', null) === ACC.user?.id);
const needsOnboarding = () => !!ACC.user && !onboarded();

function viewValkommen() {
  return `<div class="stack" style="gap:6px;max-width:760px">
    <span class="eyebrow">Steg 1 av 1 · tar 20 sekunder</span>
    <h1 class="title">Välkommen${firstName() ? ', ' + esc(firstName()) : ''}! Vilka aktier vill du följa?</h1>
    <p class="muted" style="margin:0;font-size:16px">Välj minst tre. De hamnar under Bevakning och på din startsida, och du kan ändra när du vill.</p>
  </div>
  <form class="searchbar" role="search" style="max-width:520px;flex:none;width:100%" data-onsearch>${svg('search', 18, '#6B6F76')}<label class="sr-only" for="on-q">Sök fler bolag</label><input id="on-q" type="search" placeholder="Sök fler bolag, till exempel Spotify" autocomplete="off"></form>
  <div id="on-results"></div>
  <div class="on-grid" id="on-grid"></div>
  <div class="on-bar"><span id="on-count" class="muted">0 valda</span><button class="linkbtn small" type="button" data-skip>Hoppa över</button><button class="btn" type="button" data-done disabled>Klar, visa min startsida</button></div>`;
}
function mountValkommen() {
  const picked = new Map(getWatch().filter(() => readLS(WKEY, null) !== null).map((s) => [s, nameOf(s)]));
  const extra = [];
  const card = ([sym, namn, sub], q) => `<button type="button" class="on-card" data-pick="${esc(sym)}" data-namn="${esc(namn)}" aria-pressed="${picked.has(sym)}">
      ${av(sym)}<span class="grow" style="text-align:left;min-width:0"><b>${esc(namn)}</b><span class="small muted">${esc(sub)}</span></span>
      <span class="on-check" aria-hidden="true">${svg('check', 14)}</span>
      ${q?.d1 != null ? `<span class="on-d1" style="color:var(--${tone(q.d1)})">${pct(q.d1, 1)}</span>` : ''}</button>`;
  let quotes = {};
  const draw = () => {
    $('#on-grid').innerHTML = [...extra, ...START_VAL].map((x) => card(x, quotes[x[0]])).join('');
    $('#on-count').textContent = `${picked.size} ${picked.size === 1 ? 'vald' : 'valda'}`;
    $('[data-done]').disabled = picked.size < 1;
    $('[data-done]').textContent = picked.size < 3 ? `Välj ${3 - picked.size} till` : 'Klar, visa min startsida';
    if (picked.size >= 1) $('[data-done]').disabled = false;
  };
  draw();
  getQuotes(START_VAL.map((x) => x[0])).then((q) => { quotes = q; if ($('#on-grid')) draw(); });
  const finish = async (save) => {
    if (save) {
      SYNCING = true;
      try { for (const [s, n] of picked) rememberName(s, n); writeLS(WKEY, [...picked.keys()]); } finally { SYNCING = false; }
    }
    writeLS('mk-onboarded', ACC.user.id);
    try { const t = await token(); if (t) ACC.user = await auth('/user', { data: { onboarded: true, ...(save ? { bevakning: [...picked.keys()], namn: Object.fromEntries([...picked].map(([s, n]) => [s, n])) } : {}) } }, 'PUT', t); } catch { /* sparas lokalt ändå */ }
    if (save) toast(`Klart! Du bevakar ${picked.size} ${picked.size === 1 ? 'aktie' : 'aktier'}.`, 'Välj ett prislarm under Bevakning om du vill få en notis när de rör sig mycket.');
    goAfterLogin();
  };
  $('.main').addEventListener('click', (e) => {
    const c = e.target.closest('[data-pick]');
    if (c) { const s = c.dataset.pick; if (picked.has(s)) picked.delete(s); else picked.set(s, c.dataset.namn); c.setAttribute('aria-pressed', String(picked.has(s))); draw(); return; }
    const r = e.target.closest('[data-addpick]');
    if (r) { const s = r.dataset.addpick; if (!START_VAL.some((x) => x[0] === s) && !extra.some((x) => x[0] === s)) extra.unshift([s, r.dataset.namn, r.dataset.sub]); picked.set(s, r.dataset.namn); $('#on-q').value = ''; $('#on-results').innerHTML = ''; draw(); return; }
    if (e.target.closest('[data-done]')) finish(true);
    if (e.target.closest('[data-skip]')) finish(false);
  });
  let timer;
  $('#on-q').addEventListener('input', (e) => {
    clearTimeout(timer); const term = e.target.value.trim();
    if (term.length < 2) { $('#on-results').innerHTML = ''; return; }
    timer = setTimeout(async () => {
      const r = await api('/api/search?q=' + encodeURIComponent(term), 60 * 60e3);
      if (!$('#on-results') || term !== $('#on-q').value.trim()) return;
      $('#on-results').innerHTML = `<div class="pick-results card" style="padding:6px 10px">${(r?.results || []).slice(0, 5).map((x) => `<button type="button" class="pick" data-addpick="${esc(x.sym)}" data-namn="${esc(x.klass ? `${x.namn}, ${x.typ}` : x.namn)}" data-sub="${esc([x.typ, x.sym].filter(Boolean).join(' · '))}">${av(x.sym, null, x.namn)}<span class="grow" style="text-align:left"><span style="display:block;font-weight:500">${esc(x.namn)}</span><span class="small muted">${esc([x.typ, x.sym].filter(Boolean).join(' · '))}</span></span>${svg('plus', 16)}</button>`).join('') || '<p class="small muted">Inga träffar.</p>'}</div>`;
    }, 300);
  });
  $('[data-onsearch]').addEventListener('submit', (e) => { e.preventDefault(); $('#on-results .pick')?.click(); });
}

/* ================= Lägg till på hemskärmen ================= */
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; document.querySelectorAll('[data-install],[data-installapp]').forEach((b) => { b.hidden = false; }); });
window.addEventListener('appinstalled', () => { installEvt = null; document.querySelectorAll('[data-installapp],.inst-banner').forEach((b) => { b.hidden = true; }); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = () => /android/i.test(navigator.userAgent);
// Kan visas som app: Chrome och Edge ger en egen fråga, på iPhone och Android visar vi hur man gör
const canInstall = () => !isStandalone() && (!!installEvt || isIOS() || isAndroid());
function installSheet() {
  const ios = isIOS(); const d = document.createElement('div'); d.className = 'modal-back';
  const step = (n, t, s) => `<div class="inst-step"><span class="inst-n">${n}</span><span><b>${t}</b><span class="small muted">${s}</span></span></div>`;
  d.innerHTML = `<div class="modal card inst-m" role="dialog" aria-modal="true" aria-labelledby="inst-h">
    <div class="inst-top"><span class="inst-ic"><img src="/icons/icon-192.png" alt="" width="56" height="56"></span><div><h2 class="section" id="inst-h" style="font-size:21px;margin:0">${EN ? 'Finanskollen as an app' : 'Finanskollen som app'}</h2><span class="small muted">${EN ? 'Opens in its own window, without the browser bar' : 'Öppnas i ett eget fönster, utan webbläsarens fält'}</span></div></div>
    ${ios ? step(1, EN ? 'Tap Share' : 'Tryck på Dela', EN ? 'The square with an arrow, at the bottom or top of Safari' : 'Fyrkanten med en pil, längst ner eller uppe i Safari') + step(2, EN ? 'Choose Add to Home Screen' : 'Välj Lägg till på hemskärmen', EN ? 'Scroll down in the list if you do not see it' : 'Scrolla ner i listan om du inte ser det') + step(3, EN ? 'Tap Add' : 'Tryck på Lägg till', EN ? 'Finanskollen now sits among your apps' : 'Nu ligger Finanskollen bland dina appar')
      : step(1, EN ? 'Open the browser menu' : 'Öppna webbläsarens meny', EN ? 'The three dots in the corner' : 'De tre prickarna i hörnet') + step(2, EN ? 'Choose Install app or Add to Home screen' : 'Välj Installera app eller Lägg till på startskärmen', '') + step(3, EN ? 'Confirm' : 'Bekräfta', EN ? 'Finanskollen now sits among your apps' : 'Nu ligger Finanskollen bland dina appar')}
    <ul class="inst-why small"><li>${EN ? 'Starts straight on your overview' : 'Startar direkt på din översikt'}</li><li>${EN ? 'Notifications for reports, dividends and your week' : 'Notiser om rapporter, utdelningar och din vecka'}${ios ? (EN ? ' (iPhone needs the app on the home screen)' : ' (på iPhone krävs att appen ligger på hemskärmen)') : ''}</li><li>${EN ? 'Nothing to download from an app store' : 'Inget att ladda ner från en appbutik'}</li></ul>
    <div class="chips" style="justify-content:flex-end"><button class="btn" type="button" data-close>${EN ? 'Got it' : 'Jag förstår'}</button></div></div>`;
  document.body.append(d);
  const close = () => d.remove(); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
  d.querySelector('[data-close]').focus();
}
async function installApp() {
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r?.outcome === 'accepted') toast(EN ? 'Finanskollen is installed' : 'Finanskollen är installerad', EN ? 'You find it among your apps.' : 'Du hittar den bland dina appar.'); installEvt = null; document.querySelectorAll('[data-installapp]').forEach((b) => { b.hidden = !canInstall(); }); return; }
  installSheet();
}
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-installapp]')) { e.preventDefault(); installApp(); } const x = e.target.closest?.('[data-instclose]'); if (x) { writeLS('mk-inst-dold', Date.now()); x.closest('.inst-banner')?.remove(); } });
// Liten ruta på mobilen: lägg appen på hemskärmen. Visas igen tidigast efter 30 dagar om man stänger den.
const installBanner = () => (canInstall() && matchMedia('(max-width: 900px)').matches && Date.now() - (readLS('mk-inst-dold', 0) || 0) > 30 * 864e5
  ? `<div class="inst-banner"><img src="/icons/icon-192.png" alt="" width="40" height="40"><span><b>${EN ? 'Put Finanskollen on your home screen' : 'Lägg Finanskollen på hemskärmen'}</b><span class="small muted">${EN ? 'Opens like an app, with notifications' : 'Öppnas som en app, med notiser'}</span></span><button type="button" class="btn small" data-installapp>${EN ? 'Show how' : 'Visa hur'}</button><button type="button" class="inst-x" data-instclose aria-label="${EN ? 'Close' : 'Stäng'}">×</button></div>` : '');
function installHTML() {
  if (isStandalone()) return '';
  if (isIOS()) return `<div class="install-tip">${svg('plus', 16)}<span class="small">Lägg Finanskollen på hemskärmen: tryck på <b>Dela</b> och välj <b>Lägg till på hemskärmen</b>. Då fungerar prislarmen som notiser.</span></div>`;
  return `<button class="btn ghost small" type="button" data-installapp ${canInstall() ? '' : 'hidden'}>${svg('plus', 14)} ${EN ? 'Install the app' : 'Installera appen'}</button>`;
}
document.addEventListener('click', async (e) => {
  if (!e.target.closest?.('[data-install]') || !installEvt) return;
  installEvt.prompt();
  const r = await installEvt.userChoice.catch(() => null);
  if (r?.outcome === 'accepted') toast('Finanskollen är installerad', 'Du hittar den bland dina appar.');
  installEvt = null; document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = true; });
});

/* ================= Valutor till kronor ================= */
// Yahoo har växelkurser som "USDSEK=X". Kurser i pence (GBp) räknas om till pund.
async function fxToSek(currencies) {
  const out = { SEK: 1 };
  const need = [...new Set(currencies.filter(Boolean).map((c) => (c === 'GBp' || c === 'GBX' ? 'GBP' : c)).filter((c) => c !== 'SEK'))];
  if (!need.length) return out;
  const q = await getQuotes(need.map((c) => `${c}SEK=X`));
  for (const c of need) if (q[`${c}SEK=X`]?.kurs) out[c] = q[`${c}SEK=X`].kurs;
  if (out.GBP) { out.GBp = out.GBP / 100; out.GBX = out.GBP / 100; }
  return out;
}
const sek = (n) => (n == null ? '–' : `${nf(n, Math.abs(n) >= 1000 ? 0 : 2)} ${cur('SEK')}`);
const sekBig = (n) => (n == null ? '–' : Math.abs(n) >= 1e6 ? `${nf(n / 1e6, 2)} ${EN ? 'm' : 'mn'} ${cur('SEK')}` : `${nf(n, 0)} ${cur('SEK')}`);

// Gemensam sökruta för att välja ett värdepapper
function pickerHTML(id, placeholder) {
  return `<div class="picker-wrap"><form class="searchbar" role="search" style="flex:none;max-width:none" data-pform="${id}">${svg('search', 18, '#6B6F76')}<label class="sr-only" for="${id}">${esc(placeholder)}</label><input id="${id}" type="search" placeholder="${esc(placeholder)}" autocomplete="off"></form><div class="pick-results" data-presults="${id}"></div></div>`;
}
function bindPicker(id, onPick) {
  const input = $('#' + id); const list = $(`[data-presults="${id}"]`); let timer;
  if (!input) return;
  const search = async () => {
    const term = input.value.trim(); if (term.length < 2) { list.innerHTML = ''; return; }
    const r = await api('/api/search?q=' + encodeURIComponent(term), 60 * 60e3);
    if (term !== input.value.trim()) return;
    list.innerHTML = (r?.results || []).slice(0, 6).map((x) => `<button type="button" class="pick" data-sym="${esc(x.sym)}" data-namn="${esc(x.klass ? `${x.namn}, ${x.typ}` : x.namn)}">${av(x.sym, null, x.namn)}<span class="grow" style="text-align:left"><span style="display:block;font-weight:500">${esc(x.namn)}</span><span class="small muted">${esc([x.typ, x.sym].filter(Boolean).join(' · '))}</span></span></button>`).join('') || '<p class="small muted" style="padding:6px">Inga träffar.</p>';
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 300); });
  $(`[data-pform="${id}"]`).addEventListener('submit', (e) => { e.preventDefault(); const f = list.querySelector('.pick'); if (f) f.click(); else search(); });
  list.addEventListener('click', (e) => { const p = e.target.closest('.pick'); if (!p) return; rememberName(p.dataset.sym, p.dataset.namn); input.value = ''; list.innerHTML = ''; onPick(p.dataset.sym, p.dataset.namn); });
}
const bar = (pct, cls = '') => `<span class="mini-bar" aria-hidden="true"><span class="${cls}" style="width:${Math.max(2, Math.min(100, pct))}%"></span></span>`;

/* ================= Min portfölj ================= */
// Varje köp sparas med aktie, belopp, valuta och tidpunkt. Antal aktier räknas ut från den riktiga kursen vid köpet.
const PKEY = 'mk-portfolj';
const PF_VALUTOR = ['SEK', 'USD', 'EUR'];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const getPort = () => {
  const v = readLS(PKEY, []);
  if (!Array.isArray(v)) return [];
  // Äldre innehav (bara antal) behålls men saknar köpdatum
  return v.filter((x) => x && x.sym && x.antal > 0).map((x) => (x.id ? x : { id: uid(), sym: x.sym, antal: x.antal, tid: null, belopp: null, valuta: null, kurs: x.gav ?? null, kursValuta: null, insattSek: null, gammal: true }));
};
const fmtTid = (iso) => new Date(iso).toLocaleString(L, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' });
const fmtDag = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' });
const nfAntal = (n) => (Number.isInteger(n) ? nf(n, 0) : nf(n, n >= 100 ? 1 : n >= 1 ? 2 : 4));

// Kurs och växelkurs vid en tidpunkt. Valuta X till kronor via "XSEK=X".
async function priceAt(sym, t) { return api(`/api/chart?s=${encodeURIComponent(sym)}&t=${t}`, 24 * 60 * 60e3); }
// Exempelportfölj för besökare: 10 000 kr i fyra välkända aktier för ett halvår sedan, med de riktiga kurserna den dagen
const DEMO_SYMS = ['VOLV-B.ST', 'INVE-B.ST', 'ERIC-B.ST', 'AAPL'];
const isDemo = () => getPort().some((b) => b.demo);
async function loadDemo() {
  let d = new Date(Date.now() - 182 * 864e5); while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() - 864e5);
  const t = Math.floor(new Date(d.toISOString().slice(0, 10) + 'T15:00:00Z').getTime() / 1000);
  const buys = (await Promise.all(DEMO_SYMS.map(async (sym) => {
    const p = await priceAt(sym, t).catch(() => null); if (!p?.kurs) return null;
    const r = await fxAt(p.valuta, t).catch(() => null); if (!r) return null;
    const insattSek = 10000;
    return { id: 'demo-' + uid(), demo: true, sym, belopp: 10000, valuta: 'SEK', kurs: p.kurs, kursValuta: p.valuta || 'SEK', kursTid: p.kursTid, antal: insattSek / r / p.kurs, insattSek, tid: new Date(t * 1000).toISOString() };
  }))).filter(Boolean);
  if (!buys.length) throw new Error('demo');
  writeLS(PKEY, buys);
}
function clearDemo() { writeLS(PKEY, getPort().filter((b) => !b.demo)); }
// Visas på portföljsidorna för den som inte har konto
const guestBar = () => {
  if (!locked()) return '';
  if (isDemo()) return `<div class="guest-bar"><div><b>${EN ? 'This is an example portfolio.' : 'Det här är en exempelportfölj.'}</b> <span>${EN ? 'Made-up purchases of 10,000 SEK each, six months ago, with the real prices. Not buy tips.' : 'Påhittade köp för 10 000 kr styck för ett halvår sedan, med de riktiga kurserna. Inga köptips.'}</span></div><span class="chips" style="flex:none"><button type="button" class="btn small" data-demo-clear>${EN ? 'Clear and add my own' : 'Töm och lägg in mina egna'}</button><a class="btn ghost small" href="/konto?ny=1" data-link>${EN ? 'Create free account' : 'Skapa gratis konto'}</a></span></div>`;
  return `<div class="guest-bar"><div><b>${EN ? "You're trying it without an account." : 'Du testar utan konto.'}</b> <span>${EN ? 'Your stocks are only saved in this browser. With a free account they are saved, show up on all your devices and you can get alerts.' : 'Dina aktier sparas bara i den här webbläsaren. Med ett gratis konto sparas de, syns på alla dina enheter och du kan få larm.'}</span></div><a class="btn small" href="/konto?ny=1" data-link>${EN ? 'Create free account' : 'Skapa gratis konto'}</a></div>`;
};
const demoBtn = (label) => (locked() && !getPort().length ? `<button type="button" class="btn ghost small" data-demo-load>${label || (EN ? 'Show an example portfolio' : 'Visa en exempelportfölj')}</button>` : '');
document.addEventListener('click', async (e) => {
  const load = e.target.closest('[data-demo-load]'); const clear = e.target.closest('[data-demo-clear]');
  if (load) { e.preventDefault(); load.disabled = true; load.textContent = EN ? 'Fetching prices …' : 'Hämtar kurser …';
    try { await loadDemo(); const to = load.dataset.demoLoad || location.pathname; if (to !== location.pathname) history.pushState(null, '', to); render(); }
    catch { load.disabled = false; load.textContent = EN ? 'Could not fetch prices right now. Try again' : 'Kurserna kunde inte hämtas just nu. Försök igen'; } }
  if (clear) { e.preventDefault(); clearDemo(); history.pushState(null, '', '/portfolj'); render(); }
});
async function fxAt(c, t) {
  if (!c || c === 'SEK') return 1;
  const base = c === 'GBp' || c === 'GBX' ? 'GBP' : c;
  const r = await priceAt(`${base}SEK=X`, t);
  return r?.kurs ? r.kurs / (base !== c ? 100 : 1) : null;
}


/* ================= Import från Avanza och Nordnet ================= */
// Läser bankens exportfil med transaktioner. Köp och försäljningar räknas ihop per värdepapper
// med genomsnittsmetoden: en försäljning minskar alla köp lika mycket. Det som finns kvar blir köp i Min portfölj.
function decodeFile(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  // UTF-16 utan BOM: varannan byte är noll
  if (b.length > 4 && b[1] === 0 && b[3] === 0) return new TextDecoder('utf-16le').decode(buf);
  const t = new TextDecoder('utf-8').decode(buf);
  return t.includes('�') ? new TextDecoder('windows-1252').decode(buf) : t;
}
function splitRow(line, d) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === d && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur); return out.map((x) => x.trim());
}
function parseNum(v) {
  let s = String(v ?? '').replace(/[\s  ]/g, '').replace('−', '-');
  if (!s || s === '-') return null;
  const lc = s.lastIndexOf(','); const ld = s.lastIndexOf('.');
  if (lc > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = Number(s); return Number.isFinite(n) ? n : null;
}
function parseDay(v) {
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
const norm = (h) => h.toLowerCase().replace(/[^a-zåäöæøé]/g, '');
// Hittar köp och försäljningar i filen. Returnerar { bank, affarer: [{ dag, typ, namn, isin, antal, kurs, belopp, valuta, kursValuta }] }
function parseBankFile(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('Filen är tom.');
  const head = lines[0];
  const d = ['\t', ';', ','].map((c) => [c, head.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const H = splitRow(head, d).map(norm);
  const find = (...names) => { for (const n of names) { const i = H.indexOf(norm(n)); if (i >= 0) return i; } return -1; };
  const c = {
    dag: find('Affärsdag', 'Handelsdag', 'Datum', 'Bokföringsdag', 'Handelsdato', 'Bogføringsdag'),
    typ: find('Transaktionstyp', 'Typ av transaktion', 'Transaksjonstype', 'Typ'),
    namn: find('Värdepapper', 'Värdepapper/beskrivning', 'Verdipapir', 'Værdipapirer', 'Instrument'),
    isin: find('ISIN'), antal: find('Antal', 'Antall'), kurs: find('Kurs'), belopp: find('Belopp', 'Beløp', 'Beløb'),
    instr: find('Instrumentvaluta')
  };
  if (c.dag < 0 || c.typ < 0 || c.antal < 0 || (c.namn < 0 && c.isin < 0)) throw new Error('Vi känner inte igen filen. Välj exportfilen med transaktioner från Avanza eller Nordnet.');
  // Valutan för beloppet: Avanzas "Transaktionsvaluta", annars kolumnen "Valuta" direkt efter "Belopp"
  let cv = find('Transaktionsvaluta');
  if (cv < 0 && c.belopp >= 0 && H[c.belopp + 1] === 'valuta') cv = c.belopp + 1;
  if (cv < 0) cv = find('Valuta');
  const bank = H.includes('typavtransaktion') || H.includes('värdepapperbeskrivning') ? 'Avanza' : H.includes('affärsdag') || H.includes('likviddag') ? 'Nordnet' : 'banken';
  const affarer = [];
  for (const line of lines.slice(1)) {
    const r = splitRow(line, d);
    const t = (r[c.typ] || '').toLowerCase();
    const typ = /^(köp|köpt|kjøpt|køb|købt|buy|bought)/.test(t) ? 'kop' : /^(sälj|sålt|salg|solgt|sell|sold)/.test(t) ? 'salj' : null;
    if (!typ) continue;
    const dag = parseDay(r[c.dag]); const antal = Math.abs(parseNum(r[c.antal]) || 0);
    if (!dag || !antal) continue;
    affarer.push({ dag, typ, namn: c.namn >= 0 ? r[c.namn] : '', isin: c.isin >= 0 ? (r[c.isin] || '').toUpperCase() : '', antal, kurs: c.kurs >= 0 ? Math.abs(parseNum(r[c.kurs]) || 0) : null, belopp: c.belopp >= 0 ? Math.abs(parseNum(r[c.belopp]) || 0) : null, valuta: (cv >= 0 && r[cv]) || 'SEK', kursValuta: c.instr >= 0 ? r[c.instr] || null : null });
  }
  if (!affarer.length) throw new Error('Filen innehåller inga köp eller försäljningar av aktier eller fonder.');
  return { bank, affarer: affarer.sort((a, b) => a.dag.localeCompare(b.dag)) };
}
// Kvar efter försäljningar, per värdepapper, med genomsnittsmetoden
function netLots(affarer) {
  const by = new Map();
  for (const a of affarer) {
    const k = a.isin || a.namn.toLowerCase(); if (!by.has(k)) by.set(k, { isin: a.isin, namn: a.namn, lots: [], kursValuta: a.kursValuta });
    const g = by.get(k);
    if (a.typ === 'kop') g.lots.push({ dag: a.dag, antal: a.antal, kurs: a.kurs, belopp: a.belopp ?? (a.kurs ? a.kurs * a.antal : null), valuta: a.valuta });
    else { const tot = g.lots.reduce((s, l) => s + l.antal, 0); if (tot <= 0) continue; const f = Math.max(0, 1 - a.antal / tot); for (const l of g.lots) { l.antal *= f; if (l.belopp != null) l.belopp *= f; } g.lots = g.lots.filter((l) => l.antal > 1e-6); }
  }
  return [...by.values()].filter((g) => g.lots.length);
}
async function findSym(g) {
  const search = async (q) => {
    const r = await api('/api/search?q=' + encodeURIComponent(q.slice(0, 40)), 24 * 60 * 60e3);
    const list = r?.results || []; if (!list.length) return null;
    // Svenska ISIN-nummer handlas oftast i Stockholm
    const pick = (g.isin.startsWith('SE') && list.find((x) => x.sym.endsWith('.ST'))) || list[0];
    return { sym: pick.sym, namn: pick.namn };
  };
  // 1. ISIN-numret är säkrast
  if (g.isin.length >= 12) { const hit = await search(g.isin); if (hit) return hit; }
  // 2. Nordnet skriver ofta tickern, t.ex. "INVE B". Svenska ISIN betyder Stockholmsbörsen.
  const tick = String(g.namn || '').trim().toUpperCase();
  if ((g.isin.startsWith('SE') || !g.isin) && /^[A-Z0-9&]{2,6}( [A-Z])?$/.test(tick)) {
    const sym = tick.replace(' ', '-').replace('&', '') + '.ST';
    const q = await getQuotes([sym]);
    if (q[sym]?.kurs) return { sym, namn: q[sym].namn || tick };
  }
  // 3. Namnet
  return g.namn && g.namn.length >= 2 ? search(g.namn) : null;
}

// Beta vägt efter värde. Saknas beta räknas aktien som börsen (1,0).
const pfBetaOf = (S, sym) => { const b = S[sym]?.beta; return b != null && Number.isFinite(b) ? b : null; };
function pfBeta(hv, S, tot) { const missing = hv.filter((h) => pfBetaOf(S, h.sym) == null); return { beta: tot ? hv.reduce((a, h) => a + h.varde * (pfBetaOf(S, h.sym) ?? 1), 0) / tot : null, missing }; }
function pfStress(hv, S, fall) { const rows = hv.map((h) => { const b = pfBetaOf(S, h.sym); return { h, beta: b, pct: fall * (b ?? 1), loss: h.varde * (fall / 100) * (b ?? 1) }; }).sort((a, b) => a.loss - b.loss); return { rows, sum: rows.reduce((a, r) => a + r.loss, 0) }; }
/* ================= Min portfölj: flikar som på bolagssidan =================
   Översikt, Dagen, Innehav, Risk och analys, Nyheter, Kalender och utdelning, Köp och sälj.
   Alla flikar finns i sidan hela tiden, så att formulär och import fungerar som förut. */
const PF_TABS = [['oversikt', 'Översikt'], ['dagen', 'Dagen'], ['innehav', 'Innehav'], ['risk', 'Risk och analys'], ['nyheter', 'Nyheter'], ['kalender', 'Kalender och utdelning'], ['kop', 'Köp och sälj']];
const PF_TAB_IC = { oversikt: 'home', dagen: 'sun', innehav: 'pie', risk: 'bars', nyheter: 'news', kalender: 'calendar', kop: 'list' };
const pfTab = () => { const f = new URLSearchParams(location.search).get('flik'); return PF_TABS.some((t) => t[0] === f) ? f : 'oversikt'; };
const PF_PAL = ['var(--ink)', '#3A8FD6', '#8FB3E3', '#E7B547', '#B48EE6', '#5B626D']; // samma färger som fördelningen
function ddPanelHTML() {
  const today = sthlmDay(Date.now()); const dag = new URLSearchParams(location.search).get('dag');
  return `<div class="b-card p-dayhead"><div><h2 class="b-lbl" id="dd-title">${EN ? 'Pick a day' : 'Välj dag'}</h2><p class="small muted" style="margin:2px 0 0" id="dd-sub">${EN ? 'How the portfolio moved and which stocks mattered most.' : 'Hur portföljen har rört sig och vilka aktier som påverkade mest.'}</p></div>
    <div class="dd-pick"><button type="button" class="dd-step" data-step="-1" aria-label="Föregående börsdag">‹</button>
      <label class="dd-date"><span class="sr-only">Välj dag</span><input type="date" id="dd-date" max="${today}" value="${esc(dag && dag < today ? dag : today)}"></label>
      <button type="button" class="dd-step" data-step="1" aria-label="Nästa börsdag">›</button>
      <button type="button" class="dd-todaybtn" id="dd-today" ${!dag || dag >= today ? 'hidden' : ''}>I dag</button></div>
    <div class="chips p-bors" id="dd-bors"></div></div>
  <div id="dd-body">${loading('Räknar på din dag …')}</div>`;
}
/* ================= ISK-skattekollen =================
   Schablonskatt på ISK och kapitalförsäkring. Skattefri nivå och schablonränta per inkomstår (statslåneräntan 30 nov året innan + 1 procentenhet).
   Källor: Skatteverket, Riksgälden. Uppdateras när statslåneräntan för nästa år är fastställd. */
const ISK_REG = { 2025: { fri: 150000, ranta: 2.96 }, 2026: { fri: 300000, ranta: 3.55 } };
const iskYear = () => { const y = new Date().getFullYear(); const yr = ISK_REG[y] ? y : Math.max(...Object.keys(ISK_REG).map(Number)); return { y, yr, ...ISK_REG[yr] }; };
function iskCalc(belopp) { const R = iskYear(); const skattas = Math.max(0, belopp - R.fri); const intakt = skattas * R.ranta / 100; return { ...R, belopp, skattas, intakt, skatt: intakt * 0.3 }; }
function drawIsk(pd) {
  const el = $('#pf-isk'); if (!el) return;
  const egen = Number(getProfil().isk); const harEgen = Number.isFinite(egen) && egen >= 0 && getProfil().isk != null;
  const fran = pd?.tot ? Math.round(pd.tot) : null;
  const bel = harEgen ? egen : fran;
  if (bel == null) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing, write the amount yourself below.' : 'Kurserna saknas. Skriv beloppet själv nedan.'}</p>${iskForm(null, false)}`; return; }
  const r = iskCalc(bel); const k = (v) => `${nf(Math.round(v), 0)} kr`;
  const friDel = Math.min(bel, r.fri); const w = bel > 0 ? (friDel / bel) * 100 : 100;
  el.innerHTML = `<div class="isk">
    <div class="isk-l">
      <div class="isk-big"><b class="num">${k(r.skatt)}</b><span class="small muted">${r.skatt >= 1 ? `${EN ? 'about' : 'ungefär'} ${k(r.skatt / 12)} ${EN ? 'per month' : 'i månaden'}` : (EN ? `No tax: under ${k(r.fri)}` : `Ingen skatt: under ${k(r.fri)}`)}</span></div>
      <div class="isk-bar" aria-hidden="true"><i style="width:${w.toFixed(1)}%"></i><i class="t" style="width:${(100 - w).toFixed(1)}%"></i></div>
      <div class="isk-bl small"><span><i class="d up-bg"></i>${EN ? 'Tax free' : 'Skattefritt'} ${k(friDel)}</span>${r.skattas > 0 ? `<span><i class="d acc-bg"></i>${EN ? 'Taxed' : 'Beskattas'} ${k(r.skattas)}</span>` : ''}</div>
      <div class="b-kv"><span>${EN ? 'Total on ISK and endowment insurance' : 'Totalt på ISK och kapitalförsäkring'}</span><b class="num">${k(bel)}</b></div>
      <div class="b-kv"><span>${EN ? 'Tax free amount' : 'Skattefri nivå'} ${r.yr}</span><b class="num">${k(r.fri)}</b></div>
      <div class="b-kv"><span>${EN ? 'Standard income' : 'Schablonintäkt'} (${nf(r.ranta, 2)} % ${EN ? 'of' : 'av'} ${k(r.skattas)})</span><b class="num">${k(r.intakt)}</b></div>
      <div class="b-kv"><span>${EN ? 'Tax, 30 % of the standard income' : 'Skatt, 30 % av schablonintäkten'}</span><b class="num">${k(r.skatt)}</b></div>
    </div>
    <div class="isk-r">${iskForm(bel, harEgen, fran)}
      <p class="b-src">${r.yr !== r.y ? (EN ? `The rate for ${r.y} is not set yet, the figures use ${r.yr}. ` : `Skatten för ${r.y} är inte fastställd än, siffrorna gäller ${r.yr}. `) : ''}${EN ? 'The Swedish Tax Agency uses the average of the value at the start of each quarter plus deposits during the year, so the final tax can differ. The tax free amount applies to all your ISK and endowment insurance together. Not tax advice.' : 'Skatteverket räknar på ett snitt av värdet vid varje kvartals början plus det du sätter in under året, så den slutliga skatten kan bli en annan. Den skattefria nivån gäller alla dina ISK och kapitalförsäkringar tillsammans. Ingen skatterådgivning.'}</p></div>
  </div>`;
}
const iskForm = (bel, harEgen, fran) => `<label class="field isk-in"><span>${EN ? 'Total on ISK and endowment insurance, all banks' : 'Totalt på ISK och kapitalförsäkring, alla banker'}</span><span class="isk-inp"><input type="text" inputmode="numeric" data-isk value="${bel != null ? nf(Math.round(bel), 0) : ''}" aria-label="${EN ? 'Amount in SEK' : 'Belopp i kronor'}"><span class="muted">kr</span></span></label>
  <div class="chips isk-ch"><button type="button" class="chip-btn" data-iskfran aria-pressed="${!harEgen}" ${fran == null ? 'disabled' : ''}>${EN ? 'Use my portfolio' : 'Ta från min portfölj'}${fran != null ? ` · ${nf(fran, 0)} kr` : ''}</button></div>
  <p class="small muted" style="margin:0">${harEgen ? (ACC.user ? (EN ? 'You have written your own amount. It is saved on your account.' : 'Du har skrivit ett eget belopp. Det sparas på ditt konto.') : (EN ? 'You have written your own amount. It is saved in this browser.' : 'Du har skrivit ett eget belopp. Det sparas i den här webbläsaren.')) : (EN ? 'Taken from your portfolio here. Have ISK at other banks or holdings outside ISK? Write the right amount.' : 'Hämtat från portföljen här. Har du ISK hos andra banker, eller innehav som inte ligger på ISK? Skriv rätt belopp.')}</p>`;
document.addEventListener('change', (e) => { const i = e.target.closest?.('[data-isk]'); if (!i) return; const v = Number(String(i.value).replace(/[^\d]/g, '')); if (!String(i.value).trim()) setProfil({ isk: null }); else if (Number.isFinite(v)) setProfil({ isk: v }); drawIsk(PF_LAST.pd); });
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-iskfran]')) return; setProfil({ isk: null }); drawIsk(PF_LAST.pd); });
const PF_LAST = { pd: null };

function viewPortfolj() {
  const tab = pfTab();
  const P = (k, inner) => `<div class="p-panel" data-ppanel="${k}" ${k === tab ? '' : 'hidden'}>${inner}</div>`;
  const C = (cls, inner, id) => `<section class="b-card ${cls}"${id ? ` id="${id}"` : ''}>${inner}</section>`;
  const H = (t, sub) => `<div class="b-ch"><h2 class="b-lbl">${esc(t)}</h2>${sub || ''}</div>`;
  const S = (t) => `<span class="small faint">${t}</span>`;
  return `${topbar([['Översikt', '/oversikt'], ['Min portfölj', '/portfolj']])}
  ${guestBar()}
  <section class="b-card b-top p-top pa-top" id="pa-head">
    <div class="pa-row">
      <div class="b-id"><span class="b-av p-av">${svg('pie', 20)}</span><div><h1 class="b-name">Min portfölj</h1><span class="small muted" id="pf-sub">${EN ? 'Loading …' : 'Hämtar …'}</span></div></div>
      <div class="pa-spark" id="pf-hspark" aria-hidden="true"></div>
      <div class="pa-px"><div class="pa-pv"><span class="num b-px-v" id="pf-tot">–</span></div><div class="pa-pd"><button type="button" class="num c2-badge p-daybtn" id="pf-day" data-pfgo="dagen"></button><span class="b-px-t"><i class="b-live" aria-hidden="true"></i><span id="pf-live">Live</span></span></div></div>
      <div class="b-acts"><button type="button" class="btn small ghost" data-pfgo="kop" data-pffocus="pf-import">${svg('share', 13)} ${EN ? 'Import' : 'Importera'}</button><button type="button" class="btn small pa-add" data-pfgo="kop" data-pffocus="pf-q">${svg('plus', 13)} ${EN ? 'Add purchase' : 'Lägg till köp'}</button></div>
    </div>
    <div class="b-stats p-stats pa-stats" id="pf-sum">${['Insatt', 'Sedan köp', 'Per år', 'Mot OMXS30', 'Riskkoll', 'Volatilitet', 'Utdelning'].map((k) => `<div><span class="b-stat-k">${esc(k)}</span><b class="num">–</b></div>`).join('')}</div>
    <div class="b-tabs pa-tabs" role="tablist" aria-label="Delar av portföljen">${PF_TABS.map(([k, t]) => `<button role="tab" type="button" data-ptab="${k}" aria-selected="${k === tab}">${svg(PF_TAB_IC[k], 15)}${esc(t)}${k === 'risk' ? '<span class="pa-tbadge num" id="pf-tabrisk"></span>' : ''}</button>`).join('')}</div>
  </section>
  <div class="b2-sticky pa-sticky" id="pa-sticky" aria-hidden="true">
    <span class="pa-sic">${svg('pie', 17)}</span><b class="pa-sn">Min portfölj</b><b class="num" id="pa-sv">–</b><span class="num small" id="pa-sd"></span><span class="small pa-sr" id="pa-sr"></span>
    <span class="pa-stabs">${PF_TABS.map(([k, t]) => `<button type="button" data-ptab="${k}" aria-selected="${k === tab}" tabindex="-1">${esc(t)}</button>`).join('')}</span>
    <button type="button" class="pa-splus" data-pfgo="kop" data-pffocus="pf-q" aria-label="${EN ? 'Add purchase' : 'Lägg till köp'}" tabindex="-1">${svg('plus', 16)}</button>
  </div>
  ${P('oversikt', `<div class="b-grid">
    ${C('c8', `<div class="b-ch"><div class="b-chl"><h2 class="b-lbl">${EN ? 'Value over time' : 'Värde över tid'}</h2><span class="small" id="pf-tlchg"></span></div><div class="b-ctrl"><div class="b-segc" role="tablist" aria-label="Period" id="pf-range">${[['1m', '1M'], ['6m', '6M'], ['1y', '1Å'], ['all', 'Allt']].map(([k, t]) => `<button role="tab" type="button" data-pfrange="${k}" aria-selected="${k === 'all'}">${t}</button>`).join('')}</div><button type="button" class="b-tog ma200" data-pfidx aria-pressed="true">${EN ? 'Compare with OMXS30' : 'Jämför med OMXS30'}</button></div></div>
      <div id="pf-tl" class="chart p-tl">${loading('Räknar fram tidslinjen …')}</div>`)}
    ${C('c4', `${H(EN ? 'In plain words' : 'I klartext')}<div id="pf-ins">${loading()}</div>`)}
    ${C('c5', `${H(EN ? 'Return per period' : 'Avkastning per period', S(EN ? 'time-weighted, without deposits' : 'tidsviktad, utan insättningar'))}<div id="pf-perf">${loading()}</div>`)}
    ${C('c4', `${H(EN ? 'What made the profit' : 'Vad har gett vinsten', S(EN ? 'since purchase, SEK' : 'sedan köp, kr'))}<div id="pf-contr">${loading()}</div>`)}
    ${C('c3', `${H(EN ? 'Allocation' : 'Fördelning')}<div class="b-segc" role="tablist" aria-label="Fördelning" id="pf-aseg">${[['bransch', 'Bransch'], ['land', 'Land'], ['valuta', 'Valuta'], ['innehav', 'Innehav']].map(([k, t]) => `<button role="tab" type="button" data-pfalloc="${k}" aria-selected="${k === 'bransch'}">${t}</button>`).join('')}</div><div id="pf-alloc">${loading()}</div>`)}
    ${C('c12', `<div class="b-ch"><h2 class="b-lbl">${EN ? 'ISK tax' : 'ISK-skatt'} ${iskYear().yr}${tip('ISK-skatt')}</h2><span class="small faint">${EN ? 'estimate' : 'uppskattning'}</span></div><div id="pf-isk">${loading()}</div>`)}
    ${C('c12', `${H(EN ? 'Holdings' : 'Innehav', S(EN ? 'Sorted by value · tap to open the company' : 'Sorterat efter värde · tryck för att öppna bolaget'))}<div id="pf-ovtable">${loading('Hämtar kurser …')}</div>`)}
  </div>`)}
  ${P('dagen', ddPanelHTML())}
  ${P('innehav', `<div class="b-grid">
    ${C('c12', `${H(EN ? 'All holdings' : 'Alla innehav', `<span class="small muted" id="pf-count"></span>`)}<div id="pf-htable">${loading('Hämtar kurser …')}</div>`)}
    ${C('c12', `${H(EN ? 'Your purchases per stock' : 'Dina köp per aktie')}<div id="pf-list">${loading('Hämtar kurser …')}</div>`)}
  </div>`)}
  ${P('risk', `<div id="pf-risk">${loading('Räknar på risken …')}</div><div class="p-side" id="pf-side"></div>`)}
  ${P('nyheter', `<div class="b-grid">
    ${C('c8', `<div class="b-ch"><h2 class="b-lbl">${EN ? 'News about your stocks' : 'Nyheter om dina aktier'}</h2><div class="b-segc" role="tablist" aria-label="Sortering"><button type="button" role="tab" data-pfnsort="vikt" aria-selected="true">Viktigast</button><button type="button" role="tab" data-pfnsort="tid" aria-selected="false">Senaste</button></div></div><div class="p-nchips" id="pf-nchips"></div><div id="pf-news">${loading('Hämtar nyheter …')}</div>`)}
    <div class="c4 p-col">
      ${C('', `<div class="b-ch"><h2 class="b-lbl p-ai"><span aria-hidden="true">✦</span>${EN ? 'The week in your stocks' : 'Veckan i dina aktier'}</h2></div><div id="pf-week">${loading()}</div>`)}
      ${C('', `${H(EN ? 'News per holding, 14 days' : 'Nyheter per innehav, 14 dagar')}<div id="pf-ncount">${loading()}</div>`)}
      ${C('', `${H(EN ? 'Important ahead' : 'Viktigt framåt', `<button type="button" class="b-more linkbtn" data-pfgo="kalender">${EN ? 'Calendar →' : 'Kalender →'}</button>`)}<div id="pf-ahead">${loading()}</div>`)}
    </div>
  </div>`)}
  ${P('kalender', `<div class="b-grid">
    ${C('c7', `${H(EN ? 'Dividends per month, next 12 months' : 'Utdelningar per månad, kommande 12 mån', `<span class="small up" id="pf-utdtot"></span>`)}<div id="pf-utdm">${loading()}</div>`)}
    ${C('c5', `${H(EN ? 'Expected dividend' : 'Väntad utdelning')}<div id="pf-utd">${loading()}</div>`)}
    ${C('c12', `${H(EN ? 'Coming up for your stocks' : 'Kommande för dina aktier', S(EN ? 'Next 4 months' : 'De närmaste fyra månaderna'))}<div id="pf-kal">${loading()}</div>`)}
    ${C('c12', `${H(EN ? 'Per holding' : 'Per innehav')}<div id="pf-kalh">${loading()}</div><span class="b-src">${EN ? 'Dates and dividends come from Yahoo Finance and can change. The dividend per year is based on the latest known dividend and is no guarantee. The months are estimated from when the company paid in the last 12 months. The ex-date is the first day the stock trades without the right to the dividend.' : 'Datum och utdelningar kommer från Yahoo Finance och kan ändras. Utdelningen per år bygger på den senast kända utdelningen och är ingen garanti. Månaderna är uppskattade från när bolaget delade ut de senaste 12 månaderna. X-dagen är första dagen aktien handlas utan rätt till utdelning.'}</span>`)}
  </div>`)}
  ${P('kop', `<div class="b-grid">
    ${C('c12', `${H(EN ? 'All purchases' : 'Alla köp', `<span class="b-ctrl"><span class="small faint" id="pf-txn-s"></span><button type="button" class="b-more linkbtn" data-pfcsv>${EN ? 'Export to CSV' : 'Exportera till CSV'}</button></span>`)}<div id="pf-txn">${loading()}</div>`)}
    ${C('c7', `<h2 class="b-lbl">${EN ? 'Add a purchase' : 'Lägg till ett köp'}</h2>${pickerHTML('pf-q', 'Vilken aktie eller fond köpte du? Till exempel Volvo')}<div id="pf-form"></div>`, 'pf-add-card')}
    ${C('c5', `<div class="b-ch"><h2 class="b-lbl">${EN ? 'Import from Avanza or Nordnet' : 'Importera från Avanza eller Nordnet'}</h2><span class="pill outline">CSV</span></div>
      <details class="imp-help"><summary>Så hämtar du filen</summary><ol class="om-list">
        <li><b>Avanza:</b> logga in på avanza.se, gå till <b>Transaktioner</b>, välj hela perioden och tryck på <b>Exportera</b>.</li>
        <li><b>Nordnet:</b> logga in på nordnet.se, gå till <b>Transaktioner och notor</b>, välj hela perioden och tryck på <b>Exportera</b>.</li>
        <li>Välj filen här nedanför. Filen läses bara i din webbläsare och skickas aldrig till oss.</li></ol></details>
      <label class="btn ghost imp-file">${svg('plus', 14)} Välj fil<input type="file" accept=".csv,.txt,text/csv,text/plain" data-impfile hidden></label>
      <div id="pf-imp"></div>`, 'pf-import')}
  </div>`)}
  <p class="small faint" style="margin:0">Köpen sparas på ditt konto och syns bara för dig. Vi räknar med kursen vid den tid du anger (timkurser för de senaste två åren, annars dagens stängningskurs) och med växelkursen samma dag. Avgifter som courtage räknas inte med. Portföljkollen är en förenkling och inget råd.</p>
  ${footer()}`;
}

/* ---- Historik: tidsviktad avkastning, OMXS30 och riskmått ---- */
// Index med samma insättningar: varje köp köper OMXS30 för samma summa samma dag
async function pfIndexSeries(buys, ser) {
  const bs = buys.filter((b) => b.tid && b.insattSek != null);
  if (!bs.length || !ser?.value?.length) return null;
  const from = new Date(Math.min(...bs.map((b) => new Date(b.tid).getTime())) - 5 * 864e5).toISOString().slice(0, 10);
  const c = await api(`/api/chart?s=${encodeURIComponent('^OMX')}&from=${from}`, 30 * 60e3).catch(() => null);
  const pts = c?.punkter || []; if (pts.length < 2) return null;
  const at = (t) => { let v = null; for (const p of pts) { if (p[0] <= t) v = p[1]; else break; } return v ?? pts[0][1]; };
  const lots = bs.map((b) => { const t = new Date(b.tid).getTime() / 1000; return { t, units: b.insattSek / at(t) }; });
  return ser.value.map(([t]) => [t, Math.round(lots.filter((l) => l.t <= t).reduce((a, l) => a + l.units, 0) * at(t))]);
}
// Tidsviktad avkastning dag för dag: insättningar räknas bort så att nya köp inte ser ut som vinst
function pfTwr(ser) {
  const V = ser.value, I = ser.invested; const r = [];
  const daily = V.length > 1 && V[1][0] - V[0][0] <= 86400 * 1.5;
  for (let i = 1; i < V.length; i++) { const flow = I[i][1] - I[i - 1][1]; if (V[i - 1][1] > 0) r.push({ t: V[i][0], day: new Date(V[i][0] * 1000).toISOString().slice(0, 10), r: (V[i][1] - flow) / V[i - 1][1] - 1 }); }
  // Lördag och söndag har ingen handel: deras avkastning är noll och räknas bort, måndagen får rörelsen sedan fredagen
  return daily ? r.filter((x) => { const d = new Date(x.t * 1000).getUTCDay(); return d !== 0 && d !== 6; }) : r;
}
// Skillnad i procentenheter med en decimal, utan tecken när den avrundas till noll
const ppDiff = (d) => { const r = Math.abs(d).toFixed(1); return (Number(r) === 0 ? '' : d > 0 ? '+' : '−') + r.replace('.', EN ? '.' : ','); };
const pfSd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const pfCorrOf = (a, b) => { const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length; let c = 0, va = 0, vb = 0; for (let i = 0; i < a.length; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
// Allt som räknas fram ur tidslinjen. omx = OMXS30:s stängningskurser per dag.
function pfStats(ser, omx, day) {
  const out = { ok: false };
  if (!ser || ser.error) return out;
  const r = pfTwr(ser); if (!r.length) return out;
  out.ok = true; out.n = r.length; out.daily = ser.value[1][0] - ser.value[0][0] <= 86400 * 1.5;
  // Tidslinjens punkter ligger på slutet av dygnet i UTC, så datumet tas i UTC
  const firstDay = new Date(ser.value[0][0] * 1000).toISOString().slice(0, 10); out.firstDay = firstDay;
  const lastDay = r[r.length - 1].day;
  const omxMap = new Map(omx || []); const omxDays = (omx || []).map((x) => x[0]);
  const omxAt = (d) => { let v = null; for (const [k, c] of omx || []) { if (k <= d) v = c; else break; } return v; };
  const twrFrom = (d) => r.filter((x) => x.day > d).reduce((a, x) => a * (1 + x.r), 1) - 1;
  // Avkastning per period
  const today = sthlmDay(Date.now()); const back = (n) => sthlmDay(Date.now() - n * 864e5);
  const P = [[EN ? 'Today' : 'I dag', 'idag'], [EN ? '1 week' : '1 vecka', back(7)], [EN ? '1 month' : '1 månad', back(30)], [EN ? '3 months' : '3 månader', back(91)], [EN ? 'This year' : 'I år', `${today.slice(0, 4) - 1}-12-31`], [EN ? '1 year' : '1 år', back(365)], [EN ? 'Since start' : 'Sedan start', firstDay]];
  const omxLast = omx?.length ? omx[omx.length - 1][1] : null;
  out.perf = P.map(([n, d]) => {
    if (d === 'idag') { const prevO = omx?.length > 1 ? omx[omx.length - 2][1] : null; return { n, u: day?.pct ?? null, i: omxLast && prevO && omx[omx.length - 1][0] === today ? (omxLast / prevO - 1) * 100 : null }; }
    const u = d >= firstDay ? twrFrom(d) * 100 : null;
    const o = omxAt(d); return { n, u, i: omxLast && o ? (omxLast / o - 1) * 100 : null };
  });
  out.twrStart = twrFrom(firstDay) * 100; out.omxStart = out.perf[out.perf.length - 1].i;
  out.days = (Date.parse(lastDay) - Date.parse(firstDay)) / 864e5;
  out.perYear = out.days >= 365 ? ((1 + out.twrStart / 100) ** (365 / out.days) - 1) * 100 : null;
  // Svängningar, senaste året
  const last = r.slice(-252).map((x) => x.r);
  if (last.length >= 40) {
    out.vol = pfSd(last) * Math.sqrt(out.daily ? 252 : 52) * 100;
    const s = [...last].sort((a, b) => a - b); out.var95 = s[Math.floor(s.length * 0.05)] * 100; out.best = s[s.length - 1] * 100; out.worst = s[0] * 100;
    out.upDays = last.filter((x) => x > 0).length / last.length * 100;
    if (r.length >= 22) out.vol30 = pfSd(r.slice(-21).map((x) => x.r)) * Math.sqrt(252) * 100;
  }
  // OMXS30: svängningar och samvariation med portföljen
  const oret = []; for (let i = 1; i < omxDays.length; i++) oret.push([omxDays[i], omxMap.get(omxDays[i]) / omxMap.get(omxDays[i - 1]) - 1]);
  const o1y = oret.slice(-252).map((x) => x[1]); if (o1y.length >= 40) out.omxVol = pfSd(o1y) * Math.sqrt(252) * 100;
  const om = new Map(oret); const pair = r.slice(-252).filter((x) => om.has(x.day)).map((x) => [x.r, om.get(x.day)]);
  if (pair.length >= 40) out.corrOmx = pfCorrOf(pair.map((x) => x[0]), pair.map((x) => x[1]));
  if (out.perYear != null && out.vol) out.retRisk = out.perYear / out.vol;
  // Fall från toppen, och hur lång tid det tog att komma tillbaka
  let idx = 1, peak = 1, peakT = r[0].t, maxDd = 0, ddT = null, ddPeakT = null; const dd = [];
  for (const x of r) { idx *= 1 + x.r; if (idx >= peak) { peak = idx; peakT = x.t; } const d = (idx / peak - 1) * 100; dd.push([x.t, d]); if (d < maxDd) { maxDd = d; ddT = x.t; ddPeakT = peakT; } }
  out.dd = dd; out.maxDd = maxDd; out.ddT = ddT; out.nowDd = dd[dd.length - 1][1];
  if (ddT) { const after = dd.find(([t, d]) => t > ddT && d >= -0.0001); out.recovery = after ? { days: (after[0] - ddPeakT) / 86400, done: true } : { days: (r[r.length - 1].t - ddPeakT) / 86400, done: false }; }
  return out;
}
// Samvariation och riskbidrag ur de senaste årets dagliga kurser, i varje akties egen valuta
async function pfCov(hold) {
  const top = hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde).slice(0, 12);
  if (top.length < 2) return null;
  const cs = await Promise.all(top.map((h) => api(`/api/chart?s=${encodeURIComponent(h.sym)}&r=1y`, 60 * 60e3).catch(() => null)));
  const ok = top.map((h, i) => [h, new Map(closesByDay(cs[i]?.punkter))]).filter(([, m]) => m.size > 60);
  if (ok.length < 2) return null;
  const days = [...ok[0][1].keys()].filter((d) => ok.every(([, m]) => m.has(d))).sort();
  if (days.length < 60) return null;
  const R = ok.map(([, m]) => days.slice(1).map((d, i) => m.get(d) / m.get(days[i]) - 1));
  const mean = R.map((a) => a.reduce((x, y) => x + y, 0) / a.length);
  const cov = R.map((a, i) => R.map((b, j) => a.reduce((s, x, k) => s + (x - mean[i]) * (b[k] - mean[j]), 0) / (a.length - 1)));
  const tw = ok.reduce((a, [h]) => a + h.varde, 0); const w = ok.map(([h]) => h.varde / tw);
  const Sw = cov.map((row) => row.reduce((s, c, j) => s + c * w[j], 0)); const varP = w.reduce((s, x, i) => s + x * Sw[i], 0);
  const syms = ok.map(([h]) => h.sym);
  return { syms, w, contr: w.map((x, i) => (x * Sw[i]) / varP * 100), corr: cov.map((row, i) => row.map((c, j) => c / Math.sqrt(cov[i][i] * cov[j][j]))), days: days.length, covered: tw };
}

function pfRiskHTML(pd, st, cov, plan) {
  const { hold, tot, risk, S, valOf } = pd;
  const hv = hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde);
  if (!hv.length || !tot) return `<p class="b-note">${EN ? 'Prices are missing, so the risk cannot be calculated right now.' : 'Kurserna saknas, så risken kan inte räknas just nu.'}</p>`;
  const share = (x) => (x / tot) * 100; const miss = `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`;
  const grp = (f) => { const m = {}; for (const h of hv) { const k = f(h); m[k] = (m[k] || 0) + h.varde; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const br = grp((h) => h.bransch); const la = grp((h) => h.land); const va = grp((h) => valOf(h.sym));
  const foreign = va.filter(([k]) => k !== 'SEK').reduce((a, x) => a + x[1], 0);
  const usd = va.find(([k]) => k === 'USD')?.[1] || 0;
  const pb = pfBeta(hv, S, tot); const betaW = pb.beta; const noBeta = pb.missing;
  const s20 = pfStress(hv, S, -20).sum;
  const badMonth = st?.vol != null ? -1.2816 * (st.vol / Math.sqrt(12)) / 100 * tot : null;
  const brS = share(br[0][1]);
  const cardsP = [
    [EN ? 'A normal bad month' : 'En vanlig dålig månad', badMonth != null ? krDiff(badMonth) : null, EN ? 'about one month in ten falls this much, estimated from the swings' : 'ungefär var tionde månad faller portföljen så här mycket, räknat från svängningarna', 'down'],
    [EN ? 'If the market falls 20 %' : 'Om börsen faller 20 %', krDiff(s20), `${EN ? 'the portfolio falls about' : 'portföljen faller ca'} ${nf(Math.abs(s20) / tot * 100, 1)} %, ${betaW > 1.02 ? (EN ? 'more than the market' : 'mer än börsen') : betaW < 0.98 ? (EN ? 'less than the market' : 'mindre än börsen') : (EN ? 'about as much as the market' : 'ungefär som börsen')}${noBeta.length ? (EN ? ` (beta missing for ${noBeta.length}, counted as the market)` : ` (beta saknas för ${noBeta.length}, räknas som börsen)`) : ''}`, 'down'],
    [EN ? 'If the dollar falls 10 %' : 'Om dollarn faller 10 %', usd ? krDiff(-0.1 * usd) : '0 kr', usd ? `${nf(share(usd), 0)} % ${EN ? 'of the money is in USD' : 'av pengarna ligger i USD'}` : (EN ? 'none of your holdings are in USD' : 'inga av dina innehav är i USD'), usd ? 'warn' : 'up'],
    [EN ? 'Biggest concentration' : 'Största koncentrationen', br[0][0], `${nf(brS, 0)} % ${EN ? 'of the money' : 'av pengarna'}${cov ? '' : ''}`, brS > 50 ? 'down' : 'warn']
  ];
  const L = (l) => ({ 1: ['Låg', 'up'], 2: ['Medel', 'warn'], 3: ['Hög', 'down'] }[l]);
  const topShare = share(hv[0].varde); const fShare = share(foreign);
  const effN = 1 / hv.reduce((a, h) => a + (h.varde / tot) ** 2, 0);
  const pairs = []; if (cov) for (let i = 0; i < cov.syms.length; i++) for (let j = i + 1; j < cov.syms.length; j++) pairs.push([cov.syms[i], cov.syms[j], cov.corr[i][j]]);
  pairs.sort((a, b) => b[2] - a[2]); const tight = pairs.filter((p) => p[2] >= 0.6);
  const parts = [
    ['Spridning', `${EN ? 'Largest holding' : 'Största innehav'} ${nf(topShare, 0)} %`, hv.length < 5 || topShare > 30 ? 3 : topShare > 20 || effN < 5 ? 2 : 1, `${hv.length} ${EN ? 'holdings' : 'innehav'}, ${EN ? 'which works like' : 'vilket motsvarar ungefär'} ${nf(effN, 1)} ${EN ? 'equally large ones' : 'lika stora'}.${tight.length ? ` ${ovName(tight[0][0])} ${EN ? 'and' : 'och'} ${ovName(tight[0][1])} ${EN ? 'move almost alike.' : 'rör sig nästan likadant.'}` : ''}${hv.length < 5 ? (EN ? ' With fewer than five, one fall can hit hard.' : ' Med färre än fem kan ett enskilt fall slå hårt.') : ''}`],
    ['Bransch', `${br[0][0]} ${nf(brS, 0)} %`, brS > 50 ? 3 : brS > 35 ? 2 : 1, brS > 35 ? (EN ? 'A bad year for the sector hits a large part of the portfolio at the same time.' : 'Ett dåligt år för branschen slår mot en stor del av portföljen samtidigt.') : (EN ? 'Spread over several sectors.' : 'Spritt över flera branscher.')],
    ['Valuta', `${EN ? 'Foreign' : 'Utländsk'} ${nf(fShare, 0)} %`, fShare > 60 ? 3 : fShare > 25 ? 2 : 1, fShare > 25 ? (EN ? 'The value in kronor moves with the exchange rate, both ways.' : 'Värdet i kronor påverkas av växelkursen, åt båda hållen.') : (EN ? 'Mostly in Swedish kronor.' : 'Mest i svenska kronor.')],
    ['Svängningar', st?.vol != null ? `${EN ? 'Volatility' : 'Volatilitet'} ${nf(st.vol, 1)} %` : (EN ? 'Too short history' : 'För kort historik'), st?.vol == null ? null : st.vol > 30 ? 3 : st.vol > (st.omxVol || 18) * 1.1 ? 2 : 1, st?.vol == null ? (EN ? 'Shown when there are at least two months of prices since your first purchase.' : 'Visas när det finns minst två månaders kurser sedan ditt första köp.') : st.omxVol ? `${EN ? 'OMXS30 swung' : 'OMXS30 svängde'} ${nf(st.omxVol, 1)} % ${EN ? 'the same year.' : 'samma år.'} ${st.vol > st.omxVol * 1.1 ? (EN ? 'Larger ups and downs than the market.' : 'Större upp- och nedgångar än börsen.') : st.vol < st.omxVol * 0.9 ? (EN ? 'Calmer than the market.' : 'Lugnare än börsen.') : (EN ? 'About like the market.' : 'Ungefär som börsen.')}` : ''],
    ['Enskilda bolag', risk != null ? `${EN ? 'Risk check' : 'Riskkoll'} ${nf(risk, 1)}` : '–', risk == null ? null : lvlOf(Math.round(risk)), (() => { const hi = hv.filter((h) => h.poang != null && h.poang >= 7); const mid = hv.filter((h) => h.poang != null && h.poang >= 4 && h.poang < 7); return hi.length ? `${hi.map((h) => ovName(h.sym)).join(', ')} ${EN ? 'has a high risk check.' : 'har hög riskkoll.'}` : mid.length ? `${EN ? 'No holding has a high risk check.' : 'Inget innehav har hög riskkoll.'} ${mid.slice(0, 2).map((h) => ovName(h.sym)).join(EN ? ' and ' : ' och ')} ${EN ? 'are medium.' : 'ligger på medel.'}` : (EN ? 'None of your holdings has a high risk check.' : 'Inget av dina innehav har hög riskkoll.'); })()]
  ];
  // Vem står för risken: andel av portföljens svängningar. Saknas kurser används värde × riskkoll.
  const rc = cov ? cov.syms.map((s, i) => ({ s, p: cov.contr[i], m: share(hold.find((h) => h.sym === s).varde) })) : hv.filter((h) => h.poang != null).map((h) => ({ s: h.sym, x: h.varde * h.poang, m: share(h.varde) }));
  if (!cov) { const sum = rc.reduce((a, x) => a + x.x, 0); rc.forEach((x) => { x.p = x.x / sum * 100; }); }
  rc.sort((a, b) => b.p - a.p); const rcMax = Math.max(1, ...rc.map((x) => x.p));
  const expo = (title, list) => `<div class="p-expo"><span class="n-k">${esc(title)}</span><span class="p-expo-bar">${list.slice(0, 6).map(([k, v], i) => `<i style="width:${share(v).toFixed(1)}%;background:${PF_PAL[i]}" title="${esc(k)}"></i>`).join('')}</span><span class="p-expo-leg">${list.slice(0, 6).map(([k, v], i) => `<span><i style="background:${PF_PAL[i]}"></i>${esc(k)} ${nf(share(v), 0)} %</span>`).join('')}</span></div>`;
  const cbg = (x) => (x >= 0.999 ? 'var(--line)' : x >= 0 ? `rgba(240,113,103,${(x * 0.8).toFixed(2)})` : `rgba(90,169,230,${(-x * 0.8).toFixed(2)})`);
  const n6 = cov ? Math.min(6, cov.syms.length) : 0;
  const lv = risk != null ? lvlOf(Math.round(risk)) : null; const C = 2 * Math.PI * 46;
  const falls = [-10, -20, -30];
  const kv = (k, v, s, t) => `<div class="b-kv"><span>${esc(k)}${t ? tip(t) : ''}${s ? `<span class="faint b-kv-s">${esc(s)}</span>` : ''}</span><b class="num">${v ?? miss}</b></div>`;
  const mon = (d) => (d < 45 ? `${Math.max(1, Math.round(d))} ${EN ? 'days' : 'dagar'}` : `${Math.round(d / 30.4)} ${EN ? 'months' : 'månader'}`);
  return `
  <nav class="b-jump" aria-label="Delar av riskanalysen"><a href="#pr1">01 I klartext</a><a href="#pr2">02 Riskens delar</a><a href="#pr3">03 Var risken sitter</a><a href="#pr4">04 Om det går dåligt</a><a href="#pr5">05 Riskmått</a></nav>
  ${bH('01', EN ? 'Your risk in plain words' : 'Din risk i klartext', EN ? 'What the risks mean in kronor for you' : 'Vad riskerna betyder i kronor för just dig', 'pr1')}
  <div class="p-plain">${cardsP.map(([q, v, s, t]) => `<div class="p-pc ${t}"><span>${esc(q)}</span><b class="num">${v == null ? miss : esc(v)}</b><span class="small">${esc(s)}</span></div>`).join('')}</div>
  ${bH('02', EN ? 'The parts of the risk' : 'Riskens delar', EN ? 'Five things that decide how risky your portfolio is' : 'Fem saker som avgör hur riskabel din portfölj är', 'pr2')}
  <div class="b-grid">
    <section class="b-card c4"><div class="b-ch"><h3 class="b-lbl">${EN ? 'Risk check for the portfolio' : 'Riskkoll för portföljen'}${tip('Riskkoll')}</h3><span class="small faint">${EN ? 'weighted by value' : 'vägt efter värde'}</span></div>
      <div class="n-rk"><svg viewBox="0 0 110 110" class="n-ring" role="img" aria-label="Riskkoll"><circle cx="55" cy="55" r="46" fill="none" stroke="var(--line-soft)" stroke-width="9"/><circle class="n-ringv" cx="55" cy="55" r="46" fill="none" stroke="var(--${lv ? LV[lv].c : 'line'})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${((risk || 0) / 10 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 55 55)"/><text x="55" y="59" text-anchor="middle" font-size="24" font-weight="500" fill="var(--ink)">${risk != null ? nf(risk, 1) : '–'}</text><text x="55" y="75" text-anchor="middle" font-size="9" fill="var(--muted)">${EN ? 'of 10' : 'av 10'}</text></svg>
      <div class="stack" style="gap:6px">${lv ? `<span class="pill ${LV[lv].c}" style="align-self:flex-start">${LV[lv].t} risk</span>` : ''}<span class="small" style="color:var(--ink-2)">${st?.vol != null && st.omxVol ? `${EN ? 'Your portfolio has swung' : 'Din portfölj har svängt'} <b>${nf(st.vol, 1)} %</b> ${EN ? 'the last year, OMXS30' : 'senaste året, OMXS30'} <b>${nf(st.omxVol, 1)} %</b>. ` : ''}${brS > 35 || fShare > 25 ? `${EN ? 'Most of the risk comes from' : 'Mest risk kommer från'} ${[brS > 35 ? `${br[0][0].toLowerCase()} (${nf(brS, 0)} %)` : '', fShare > 25 ? `${EN ? 'foreign currency' : 'utländsk valuta'} (${nf(fShare, 0)} %)` : ''].filter(Boolean).join(EN ? ' and ' : ' och ')}.` : (EN ? 'The average of the risk check for your stocks, weighted by how much money you have in each.' : 'Snittet av riskkollen för dina aktier, vägt efter hur mycket pengar du har i varje.')}</span></div></div></section>
    <section class="b-card c8"><div class="p-parts">${parts.map(([n, k, l, t]) => `<div class="p-part"><span class="b-fn" style="flex-direction:column;align-items:flex-start"><b>${esc(n)}</b><span class="small faint">${esc(k)}</span></span><span class="b-fl">${l ? `${bSeg(l)}<span class="pill ${L(l)[1]}">${L(l)[0]}</span>` : '<span class="faint small">–</span>'}</span><span class="small" style="color:var(--ink-2)">${esc(t)}</span></div>`).join('')}</div></section>
  </div>
  ${bH('03', EN ? 'Where the risk sits' : 'Var risken sitter', EN ? 'Which stocks, sectors and currencies matter most' : 'Vilka aktier, branscher och valutor som påverkar mest', 'pr3')}
  <div class="b-grid">
    <section class="b-card c4"><h3 class="b-lbl">${EN ? 'Who carries the risk' : 'Vem står för risken'}</h3><span class="small faint">${cov ? (EN ? 'Share of the portfolio\'s swings, not of the money' : 'Andel av portföljens svängningar, inte av pengarna') : (EN ? 'Share of value × risk check' : 'Andel av värde × riskkoll')}</span>
      ${rc.slice(0, 8).map((x) => `<div class="p-rc"><span>${esc(ovName(x.s))}</span><span class="n-cb"><i style="width:${(Math.max(0, x.p) / rcMax * 100).toFixed(0)}%;background:var(--${x.p > x.m * 1.15 ? 'warn' : 'info'})"></i></span><b class="num">${nf(x.p, 0)} %</b><span class="num faint">${nf(x.m, 0)} %</span></div>`).join('')}
      <span class="b-src">${EN ? 'Left: share of the risk · right: share of the money. Yellow = more risk than money.' : 'Vänster: andel av risken · höger: andel av pengarna. Gult = mer risk än pengar.'}${cov ? ` ${EN ? 'Based on' : 'Räknat på'} ${cov.days} ${EN ? 'trading days, each stock in its own currency.' : 'börsdagar, varje aktie i sin egen valuta.'}` : ''}</span></section>
    <section class="b-card c4"><h3 class="b-lbl">${EN ? 'Exposure' : 'Exponering'}</h3>${expo(EN ? 'Sector' : 'Bransch', br)}${expo(EN ? 'Country' : 'Land', la)}${expo(EN ? 'Currency' : 'Valuta', va)}</section>
    <section class="b-card c4"><h3 class="b-lbl">${EN ? 'How your stocks move together' : 'Samvariation mellan dina aktier'}${tip('Korrelation')}</h3><span class="small faint">${EN ? 'Stocks that move alike often fall at the same time' : 'Rör sig aktierna likadant faller de ofta samtidigt'}</span>
      ${cov ? `<div class="p-cm" style="--n:${n6}"><span></span>${cov.syms.slice(0, n6).map((s) => `<span class="p-cmh">${esc(short(s))}</span>`).join('')}${cov.syms.slice(0, n6).map((s, i) => `<span class="p-cmh l">${esc(short(s))}</span>${cov.corr[i].slice(0, n6).map((x, j) => `<span class="p-cmc" style="background:${cbg(i === j ? 1 : x)}" title="${esc(ovName(s))} ${EN ? 'and' : 'och'} ${esc(ovName(cov.syms[j]))}: ${nf(x, 2)}">${i === j ? '' : nf(x, 1)}</span>`).join('')}`).join('')}</div>
      <p class="small" style="margin:0;color:var(--ink-2)">${tight.length ? `${[...new Set(tight.slice(0, 3).flatMap((p) => [p[0], p[1]]))].map(ovName).join(', ').replace(/, ([^,]*)$/, EN ? ' and $1' : ' och $1')} ${EN ? 'often move together' : 'följs ofta åt'} (${tight.length > 1 ? `${nf(tight[Math.min(2, tight.length - 1)][2], 2)}–` : ''}${nf(tight[0][2], 2)}). ${EN ? 'They work more like one large position than separate ones.' : 'De fungerar mer som en stor post än som separata innehav.'}` : (EN ? 'Your largest stocks do not move very alike, which spreads the risk.' : 'Dina största aktier rör sig inte särskilt likadant, det sprider risken.')}</p>
      <span class="b-src">${EN ? '1 = always move the same way · 0 = no link · based on' : '1 = rör sig alltid lika · 0 = ingen koppling · räknat på'} ${cov.days} ${EN ? 'trading days' : 'börsdagar'}</span>` : `<p class="b-note">${EN ? 'Needs at least two holdings with a year of prices.' : 'Kräver minst två innehav med ett års kurser.'}</p>`}</section>
  </div>
  ${bH('04', EN ? 'If things go badly' : 'Om det går dåligt', EN ? 'Earlier falls and what a market fall could mean' : 'Tidigare fall och vad ett börsfall kan betyda', 'pr4')}
  <div class="b-grid">
    <section class="b-card c6"><div class="b-ch"><h3 class="b-lbl">${EN ? 'Fall from peak, whole portfolio' : 'Fall från toppen, hela portföljen'}${tip('Fall från toppen')}</h3>${st?.maxDd ? `<span class="small down">${EN ? 'largest' : 'största'} ${bSign(st.maxDd)}${st.ddT ? ` (${esc(bMon(new Date(st.ddT * 1000).getMonth()))} ${new Date(st.ddT * 1000).getFullYear()})` : ''}</span>` : ''}</div>
      <div id="pf-dd">${st?.dd ? '' : `<p class="b-note">${EN ? 'Shown when there are at least two days of prices since your first purchase.' : 'Visas när det finns minst två dagars kurser sedan ditt första köp.'}</p>`}</div>
      ${st?.recovery && st.maxDd < -1 ? `<span class="small" style="color:var(--ink-2)">${st.recovery.done ? `${EN ? 'It took' : 'Det tog'} <b>${mon(st.recovery.days)}</b> ${EN ? 'to get back to the peak after the largest fall.' : 'att komma tillbaka till toppen efter det största fallet.'}` : `${EN ? 'The portfolio has not yet recovered from the largest fall' : 'Portföljen har inte kommit tillbaka till toppen än efter det största fallet'} (${mon(st.recovery.days)}). ${EN ? 'Now' : 'Nu'} ${bSign(st.nowDd)} ${EN ? 'from the peak.' : 'från toppen.'}`}</span>` : ''}
      ${st?.dd ? `<span class="b-src">${EN ? 'Calculated on the portfolio\'s return, without your deposits.' : 'Räknat på portföljens avkastning, utan dina insättningar.'}</span>` : ''}</section>
    <section class="b-card c6"><div class="b-ch"><h3 class="b-lbl">Stresstest${tip('Stresstest')}</h3><div class="b-segc" role="tablist" aria-label="Börsfall">${falls.map((f, i) => `<button type="button" role="tab" data-pfsp="${f}" aria-selected="${i === 1}">${i === 0 ? (EN ? 'Market ' : 'Börsen ') : ''}−${Math.abs(f)} %</button>`).join('')}</div></div><div id="pf-stress"></div></section>
  </div>
  ${bH('05', EN ? 'Risk measures for those who want to go deeper' : 'Riskmått för den som vill fördjupa sig', EN ? 'Hover over a word to see what it means' : 'Håll över ordet så förklaras måttet', 'pr5')}
  <section class="b-card"><div class="p-rm">${[
    kv(EN ? 'Volatility, 1 year' : 'Volatilitet, 1 år', st?.vol != null ? bPct(st.vol) : null, st?.omxVol ? `OMXS30: ${bPct(st.omxVol)}` : '', 'Volatilitet'),
    kv(EN ? 'Volatility, 30 days' : 'Volatilitet, 30 dagar', st?.vol30 != null ? bPct(st.vol30) : null, EN ? 'the last month' : 'senaste månaden', 'Volatilitet'),
    kv(EN ? 'Beta vs the market' : 'Beta mot börsen', bn(betaW, 2), betaW != null ? (EN ? `swings ${nf(Math.abs(betaW - 1) * 100, 0)} % ${betaW >= 1 ? 'more' : 'less'} than the market` : `svänger ${nf(Math.abs(betaW - 1) * 100, 0)} % ${betaW >= 1 ? 'mer' : 'mindre'} än börsen`) : '', 'Beta'),
    kv(EN ? 'Correlation with OMXS30' : 'Samvariation med OMXS30', st?.corrOmx != null ? bn(st.corrOmx, 2) : null, EN ? '1 = follows the market completely' : '1 = följer börsen helt', 'Korrelation'),
    kv(EN ? 'Bad day, 1 in 20' : 'Dålig dag, 1 av 20', st?.var95 != null && st.daily ? bSign(st.var95) : null, st?.var95 != null && st.daily ? `≈ ${krDiff(st.var95 / 100 * tot)}` : '', 'Dålig dag'),
    kv(EN ? 'Worst day, 1 year' : 'Sämsta dagen, 1 år', st?.worst != null && st.daily ? bSign(st.worst) : null, st?.best != null && st.daily ? `${EN ? 'best' : 'bästa'} ${bSign(st.best)}` : '', null),
    kv(EN ? 'Largest fall' : 'Största fall', st?.maxDd != null ? bSign(st.maxDd) : null, st?.ddT ? bDate(bKey(st.ddT)) : '', 'Fall från toppen'),
    kv(EN ? 'Days up' : 'Dagar upp', st?.upDays != null ? bPct(st.upDays, 0) : null, EN ? 'share of trading days, 1 year' : 'andel av börsdagarna, 1 år', null),
    kv(EN ? 'Return per risk' : 'Avkastning per risk', st?.retRisk != null ? bn(st.retRisk, 2) : null, st?.retRisk != null ? (EN ? 'return per year ÷ volatility' : 'avkastning per år ÷ volatilitet') : (EN ? 'needs a year of history' : 'kräver ett års historik'), null),
    kv(EN ? 'Effective number of stocks' : 'Effektivt antal aktier', nf(effN, 1), `${EN ? 'of' : 'av'} ${hv.length}, ${EN ? 'higher = better spread' : 'högre = bättre spridning'}`, null),
    kv(EN ? 'In foreign currency' : 'I utländsk valuta', nf(fShare, 0) + ' %', va.filter(([k]) => k !== 'SEK').map(([k]) => k).join(', '), null),
    kv(EN ? 'Expected dividend' : 'Väntad utdelning', plan?.rows?.length ? sekBig(plan.total) : null, plan?.rows?.length && tot ? `${nf(plan.total / tot * 100, 1)} % ${EN ? 'per year' : 'per år'}` : '', null)
  ].join('')}</div></section>`;
}

// Portföljens siffror, gemensamt för Min portfölj och översikten
/* ---- Exakt dagsresultat i kronor ----
   Början av dagen = antal × föregående stängningskurs × växelkursen då.
   Slutet = antal × kursen nu (eller dagens stängning) × växelkursen nu.
   Köp under dagen räknas som insatta pengar, inte som vinst. Aktiernas rörelse + valutans rörelse = slut − början − insatt, exakt. */
const fxPair = (c) => (c === 'GBp' || c === 'GBX' ? 'GBP' : c) + 'SEK=X';
const fxScale = (c) => (c === 'GBp' || c === 'GBX' ? 0.01 : 1);
async function fxDay(currencies, dag) {
  const out = { SEK: { F0: 1, F1: 1 } }; const need = [...new Set(currencies.filter((c) => c && c !== 'SEK'))]; if (!need.length) return out;
  const q = await getQuotes(need.map(fxPair));
  for (const c of need) { const x = q[fxPair(c)]; if (!x?.kurs) continue; const k = fxScale(c);
    const same = !!x.tid && sthlmDay(x.tid) === dag; const prev = same ? (x.prev ?? (x.d1 != null ? x.kurs / (1 + x.d1 / 100) : x.kurs)) : x.kurs;
    out[c] = { F0: prev * k, F1: x.kurs * k, pair: fxPair(c), scale: k }; }
  return out;
}
function dayMath(items, fx, dag) {
  let start = 0, added = 0, end = 0; const fxEff = {};
  for (const it of items) {
    const f = fx[it.valuta] || (it.valuta === 'SEK' ? { F0: 1, F1: 1 } : null);
    it.nya = it.buys.filter((b) => b.tid && sthlmDay(b.tid) === dag && b.insattSek != null);
    it.qOld = it.buys.filter((b) => !it.nya.includes(b)).reduce((a, b) => a + b.antal, 0);
    if (it.P1 == null || it.P0 == null || !f) { it.missing = true; it.missWhy = it.P1 == null || it.P0 == null ? 'kurs' : 'fx'; it.idag = null; it.d1Dag = null; continue; }
    const qNew = it.nya.reduce((a, b) => a + b.antal, 0), cost = it.nya.reduce((a, b) => a + b.insattSek, 0);
    it.F0 = f.F0; it.F1 = f.F1;
    it.start = it.qOld * it.P0 * f.F0; it.added = cost; it.end = (it.qOld + qNew) * it.P1 * f.F1;
    const stock = it.qOld * (it.P1 - it.P0) * f.F1 + (qNew * it.P1 * f.F1 - cost);
    it.fxEff = it.qOld * it.P0 * (f.F1 - f.F0);
    it.idag = it.traded || it.nya.length ? stock : null;
    it.d1Dag = it.traded && it.P0 ? (it.P1 / it.P0 - 1) * 100 : null;
    start += it.start; added += cost; end += it.end;
    if (it.valuta !== 'SEK' && Math.abs(it.fxEff) > 0.005) fxEff[it.valuta] = (fxEff[it.valuta] || 0) + it.fxEff;
  }
  const change = end - start - added;
  return { start, added, end, change, pct: start + added > 0 ? (change / (start + added)) * 100 : null, fxEff };
}
// Kurvan för dagen var femte minut. Börjar på 0 vid föregående stängning och slutar exakt på dagens resultat.
async function dayCurve(m) {
  const { items, fx, dag, live } = m;
  const url = (sym) => (live ? `/api/chart?s=${encodeURIComponent(sym)}&r=1d` : `/api/chart?s=${encodeURIComponent(sym)}&dag=${dag}`);
  const ttl = live ? 5 * 60e3 : 6 * 3600e3;
  const traded = items.filter((it) => it.traded && !it.missing);
  const curs = Object.keys(fx).filter((c) => c !== 'SEK' && items.some((it) => it.valuta === c && !it.missing));
  const [S, F] = await Promise.all([Promise.all(traded.map((it) => api(url(it.sym), ttl).catch(() => null))), Promise.all(curs.map((c) => api(url(fx[c].pair), ttl).catch(() => null)))]);
  const onDay = (c) => (c?.punkter || []).filter(([t]) => sthlmDay(t * 1000) === dag);
  const P = new Map(traded.map((it, i) => [it.sym, onDay(S[i])]));
  if (!traded.length) return { error: 'none' };
  if ([...P.values()].some((p) => !p.length)) {
    const failed = traded.some((it, i) => !S[i] || S[i].error);
    const old = !live && Date.now() - new Date(dag + 'T12:00:00Z').getTime() > 57 * 864e5;
    return { error: old ? 'old' : failed ? 'fetch' : live ? 'live' : 'partial' };
  }
  const FX = Object.fromEntries(curs.map((c, i) => [c, onDay(F[i]).map(([t, v]) => [t, v * fx[c].scale])]));
  const at = (pts, t, fb) => { let v = fb; for (const [pt, pv] of pts) { if (pt <= t) v = pv; else break; } return v; };
  const times = [...new Set([...P.values()].flatMap((p) => p.map((x) => x[0])))].sort((a, b) => a - b);
  const val = (t) => { let v = 0;
    for (const it of items) { if (it.missing) continue; const Ft = it.valuta === 'SEK' ? 1 : at(FX[it.valuta] || [], t, it.F0); const Pt = it.traded ? at(P.get(it.sym), t, it.P0) : it.P0;
      v += it.qOld * (Pt * Ft - it.P0 * it.F0);
      for (const n of it.nya) if (new Date(n.tid).getTime() / 1000 <= t + 300) v += n.antal * Pt * Ft - n.insattSek; }
    return v; };
  const pts = [[times[0], 0], ...times.map((t) => [t + 300, val(t)])];
  const tEnd = live ? Math.max(Math.floor(Date.now() / 1000), pts[pts.length - 1][0]) : pts[pts.length - 1][0];
  if (live) pts.push([tEnd, m.change]); else pts[pts.length - 1] = [tEnd, m.change];
  return { pts };
}
function drawDayCurve(el, pts, past) {
  const W = 900, H = 200; const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const vals = pts.map((p) => p[1]); const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); const pad = (hi - lo) * 0.12 || 10;
  const X = (t) => ((t - t0) / ((t1 - t0) || 1)) * W, Y = (v) => H - ((v - (lo - pad)) / ((hi + pad) - (lo - pad))) * H;
  const line = pts.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1][1]; const col = last < 0 ? '#FFB4AC' : '#9BE3B8';
  const hm = (t) => HMF.format(new Date(t * 1000));
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="dd-svg" role="img" aria-label="${EN ? 'Portfolio change during the day' : 'Portföljens förändring under dagen'}">
    <line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="rgba(var(--wt),.25)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
    <path d="${line} L${X(t1).toFixed(1)} ${Y(0).toFixed(1)} L${X(t0).toFixed(1)} ${Y(0).toFixed(1)} Z" fill="${col}" opacity=".12"/>
    <path d="${line}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
    <div class="dd-axis small num"><span>${hm(t0)}</span><span></span><span>${hm(t1)}</span></div>`;
}
// Dagliga stängningskurser, en per dag (den senaste om en dag förekommer två gånger)
const closesByDay = (pts) => { const m = new Map(); for (const [t, v] of pts || []) m.set(sthlmDay(t * 1000), v); return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])); };

async function pfData(port) {
  const syms = [...new Set(port.map((x) => x.sym))];
  const [quotes, stocks] = await Promise.all([getQuotes(syms), Promise.all(syms.map((s) => getStock(s)))]);
  const S = Object.fromEntries(syms.map((s, i) => [s, stocks[i]?.error ? null : stocks[i]]));
  const valOf = (s) => quotes[s]?.valuta || S[s]?.valuta || port.find((x) => x.sym === s)?.kursValuta || 'SEK';
  const fxNow = await fxToSek(syms.map(valOf));
  const kursNu = (s) => quotes[s]?.kurs ?? S[s]?.kurs ?? null;
  // Per köp och per aktie
  const buys = port.map((b) => {
    const k = kursNu(b.sym); const r = fxNow[valOf(b.sym)] ?? null;
    const varde = k != null && r != null ? b.antal * k * r : null;
    return { ...b, varde, vinst: varde != null && b.insattSek != null ? varde - b.insattSek : null };
  });
  const hold = syms.map((s) => {
    const bs = buys.filter((b) => b.sym === s); const st = S[s];
    const antal = bs.reduce((a, b) => a + b.antal, 0);
    const varde = bs.every((b) => b.varde != null) ? bs.reduce((a, b) => a + b.varde, 0) : null;
    const kand = bs.filter((b) => b.insattSek != null);
    const insatt = kand.length === bs.length ? kand.reduce((a, b) => a + b.insattSek, 0) : null;
    const d1 = quotes[s]?.d1 ?? st?.d1 ?? null; const tid = quotes[s]?.tid ?? st?.kursTid ?? null;
    return {
      sym: s, namn: nameOf(s), bs, antal, varde, insatt, vinst: varde != null && insatt != null ? varde - insatt : null,
      snitt: kand.length && kand.every((b) => b.kurs) ? kand.reduce((a, b) => a + b.kurs * b.antal, 0) / kand.reduce((a, b) => a + b.antal, 0) : null,
      kurs: kursNu(s), valuta: valOf(s), d1, tid, dag: tid ? sthlmDay(tid) : null,
      ...holdMeta(s, st)
    };
  });
  // Dagens förändring: bara aktier som handlats i dag. Har ingen handlats än i dag (helg, före 09.00) visas senaste börsdagen.
  const dagar = hold.map((h) => h.dag).filter(Boolean).sort();
  const refDag = dagar.includes(sthlmDay(Date.now())) ? sthlmDay(Date.now()) : dagar[dagar.length - 1] || null;
  const fxD = await fxDay(syms.map(valOf), refDag);
  const items = hold.map((h) => { h.raknas = h.dag === refDag; const q = quotes[h.sym];
    const P0 = h.kurs == null ? null : h.raknas ? (q?.prev ?? (h.d1 != null ? h.kurs / (1 + h.d1 / 100) : null)) : h.kurs;
    return Object.assign(h, { valuta: h.valuta, P1: h.kurs, P0, traded: h.raknas, buys: h.bs }); });
  const day = dayMath(items, fxD, refDag);
  const dagIdag = refDag === sthlmDay(Date.now());
  const tot = hold.reduce((a, h) => a + (h.varde || 0), 0);
  // Vinst räknas på de köp där vi vet vad du betalade
  const kanda = buys.filter((b) => b.insattSek != null && b.varde != null);
  const insatt = kanda.reduce((a, b) => a + b.insattSek, 0);
  const kandaInsatt = kanda.length > 0;
  const okanda = buys.length - kanda.length;
  const vinst = kandaInsatt ? kanda.reduce((a, b) => a + b.varde, 0) - insatt : null;
  const idag = day.change; const idagPct = day.pct;
  const scored = hold.filter((h) => h.poang != null && h.varde);
  const risk = scored.length ? scored.reduce((a, h) => a + h.poang * h.varde, 0) / scored.reduce((a, h) => a + h.varde, 0) : null;

  return { syms, quotes, S, valOf, fxNow, buys, hold, tot, insatt, kandaInsatt, okanda, vinst, idag, idagPct, day, fxD, risk, refDag, dagIdag };
}

// Värdet dag för dag jämfört med insatta pengar, för tidslinjen
async function pfSeries(c) {
  const buys = c.buys.filter((b) => b.tid && b.insattSek != null);
  if (!buys.length) return { error: 'nobuys' };
  const syms = [...new Set(buys.map((b) => b.sym))];
  const firstDay = (s) => new Date(Math.min(...buys.filter((b) => b.sym === s).map((b) => new Date(b.tid).getTime()))).toISOString().slice(0, 10);
  const curs = [...new Set(syms.map(c.valOf).filter((x) => x && x !== 'SEK'))];
  const start = new Date(Math.min(...buys.map((b) => new Date(b.tid).getTime()))).toISOString().slice(0, 10);
  const [hist, fxh] = await Promise.all([
    Promise.all(syms.map((s) => api(`/api/chart?s=${encodeURIComponent(s)}&from=${firstDay(s)}`, 30 * 60e3))),
    Promise.all(curs.map((x) => api(`/api/chart?s=${encodeURIComponent((x === 'GBp' || x === 'GBX' ? 'GBP' : x) + 'SEK=X')}&from=${start}`, 30 * 60e3)))
  ]);
  if ([...hist, ...fxh].some((x) => !x || x.error)) return { error: 'fetch' };
  const H = Object.fromEntries(syms.map((s, i) => [s, hist[i]?.punkter || []]));
  const F = Object.fromEntries(curs.map((x, i) => [x, (fxh[i]?.punkter || []).map(([t, v]) => [t, x === 'GBp' || x === 'GBX' ? v / 100 : v])]));
  const at = (pts, t) => { let v = null; for (const p of pts) { if (p[0] <= t) v = p[1]; else break; } return v ?? pts[0]?.[1] ?? null; };
  const DAY = 86400; const t0 = Math.floor(new Date(start + 'T00:00:00Z').getTime() / 1000); const tNow = Math.floor(Date.now() / 1000);
  const step = tNow - t0 > 3 * 365 * DAY ? 7 * DAY : DAY;
  const value = []; const invested = [];
  for (let t = t0 + DAY - 1; t < tNow + step; t += step) {
    const tt = Math.min(t, tNow);
    let v = 0; let inv = 0; let ok = true;
    for (const b of buys) {
      if (new Date(b.tid).getTime() / 1000 > tt) continue;
      const cu = c.valOf(b.sym);
      const k = tt >= tNow - 60 ? (c.quotes[b.sym]?.kurs ?? at(H[b.sym], tt)) : at(H[b.sym], tt);
      const r = !cu || cu === 'SEK' ? 1 : tt >= tNow - 60 ? (c.fxNow[cu] ?? at(F[cu], tt)) : at(F[cu], tt);
      if (k == null || r == null) { ok = false; continue; }
      v += b.antal * k * r; inv += b.insattSek;
    }
    if (ok && inv > 0) { value.push([tt, Math.round(v)]); invested.push([tt, Math.round(inv)]); }
    if (tt === tNow) break;
  }
  if (value.length < 2) return { error: 'short' };
  return { value, invested, tNow };
}
const rangeCut = (pts, range, tNow) => { const from = range === 'all' ? 0 : tNow - ({ '1w': 7, '1m': 31, '6m': 183, '1y': 366 }[range]) * 86400; const v = pts.filter((p) => p[0] >= from); return v.length > 1 ? v : pts.slice(-2); };

function mountPortfolj() {
  let port = getPort();
  let range = 'all';
  let open = null; // aktie vars köp visas
  const save = () => writeLS(PKEY, port);

  /* ---- Formulär för nytt köp ---- */
  const now = new Date();
  const todayIso = now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });
  const formFor = (sym, namn) => {
    $('#pf-form').innerHTML = `<form class="pf-form" data-pfbuy="${esc(sym)}" novalidate>
      <div class="picked">${av(sym)}<span class="grow"><b style="display:block;font-weight:500">${esc(namn || nameOf(sym))}</b><span class="small muted">${esc(sym)}</span></span></div>
      <div class="pf-fields">
        <label class="field"><span>Belopp</span><input name="belopp" type="number" min="1" step="any" inputmode="decimal" placeholder="T.ex. 5 000" required></label>
        <label class="field"><span>Valuta</span><select class="select field-select" name="valuta">${PF_VALUTOR.map((v) => `<option value="${v}" ${v === 'SEK' ? 'selected' : ''}>${v === 'SEK' ? 'SEK, kronor' : v === 'USD' ? 'USD, dollar' : 'EUR, euro'}</option>`).join('')}</select></label>
        <label class="field"><span>Datum för köpet</span><input name="datum" type="date" max="${todayIso}" value="${todayIso}" required></label>
        <label class="field"><span>Klockslag</span><input name="tid" type="text" inputmode="numeric" value="12:00" placeholder="12:00" pattern="([01][0-9]|2[0-3])[:.][0-5][0-9]" maxlength="5" autocomplete="off" title="Timmar och minuter, till exempel 09:30" required></label>
      </div>
      <div class="pf-preview" data-preview><span class="small muted">Fyll i belopp, datum och tid så hämtar vi kursen vid köpet.</span></div>
      <div class="chips"><button class="btn" type="submit" disabled>Lägg till köpet</button><button class="btn ghost" type="button" data-pfcancel>Avbryt</button></div>
    </form>`;
    const f = $('[data-pfbuy]'); let calc = null; let seq = 0;
    const preview = async () => {
      const id = ++seq; calc = null; f.querySelector('[type=submit]').disabled = true;
      const belopp = Number(String(f.belopp.value).replace(',', '.'));
      const when = new Date(`${f.datum.value}T${(f.tid.value || '12:00').replace('.', ':').padStart(5, '0')}:00`);
      const box = f.querySelector('[data-preview]');
      if (!(belopp > 0) || Number.isNaN(when.getTime())) { box.innerHTML = '<span class="small muted">Fyll i belopp, datum och tid så hämtar vi kursen vid köpet.</span>'; return; }
      if (when.getTime() > Date.now() + 60e3) { box.innerHTML = '<span class="small" style="color:var(--down)">Tiden ligger i framtiden.</span>'; return; }
      box.innerHTML = '<span class="small muted">Hämtar kursen vid köpet …</span>';
      const t = Math.floor(when.getTime() / 1000);
      const p = await priceAt(sym, t);
      if (id !== seq) return;
      if (!p?.kurs) { box.innerHTML = `<span class="small" style="color:var(--down)">Vi hittade ingen kurs för ${esc(nameOf(sym))} vid den tiden. Fanns aktien på börsen då?</span>`; return; }
      const [rIn, rStock] = await Promise.all([fxAt(f.valuta.value, t), fxAt(p.valuta, t)]);
      if (id !== seq) return;
      if (!rIn || !rStock) { box.innerHTML = '<span class="small" style="color:var(--down)">Växelkursen för den dagen saknas just nu. Prova igen om en stund.</span>'; return; }
      const insattSek = belopp * rIn; const antal = insattSek / rStock / p.kurs;
      calc = { t, belopp, valuta: f.valuta.value, kurs: p.kurs, kursValuta: p.valuta || 'SEK', kursTid: p.kursTid, antal, insattSek };
      box.innerHTML = `<div class="pf-calc">
        <div><span class="small muted">Kurs vid köpet</span><b class="num">${esc(kr(p.kurs))} ${esc(cur(p.valuta))}</b><span class="small faint">${esc(fmtTid(p.kursTid))}${p.upplosning === 'dag' ? ', dagens stängning' : ''}</span></div>
        <div><span class="small muted">Du fick</span><b class="num">${esc(nfAntal(antal))} st</b><span class="small faint">aktier, räknat på hela beloppet</span></div>
        <div><span class="small muted">I kronor</span><b class="num">${esc(sek(insattSek))}</b><span class="small faint">${f.valuta.value !== 'SEK' ? `1 ${esc(f.valuta.value)} = ${nf(rIn, 2)} kr den dagen` : 'insatt belopp'}</span></div>
      </div>`;
      f.querySelector('[type=submit]').disabled = false;
    };
    let timer; f.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(preview, 450); });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!calc) return;
      port.push({ id: uid(), sym, ...calc, tid: new Date(calc.t * 1000).toISOString(), t: undefined });
      save(); rememberName(sym, namn || nameOf(sym));
      $('#pf-form').innerHTML = ''; open = sym;
      toast(`Köpet av ${nameOf(sym)} är sparat`, `${nfAntal(calc.antal)} st för ${sek(calc.insattSek)}.`);
      draw();
    });
    f.belopp.focus();
  };  // Från bolagssidans knapp Lägg till köp: öppna formuläret för aktien direkt
  { const lg = new URLSearchParams(location.search).get('lagg'); if (lg && /^[\w.^=-]{1,25}$/.test(lg)) setTimeout(() => { if ($('#pf-form')) { formFor(lg.toUpperCase(), nameOf(lg.toUpperCase())); $('#pf-form').scrollIntoView({ block: 'center' }); } }, 120); }

  bindPicker('pf-q', (sym, namn) => formFor(sym, namn));

  /* ---- Import ---- */
  let imp = null; // { bank, rader: [{ g, sym, namn, valt }] }
  const impBox = () => $('#pf-imp');
  const drawImp = () => {
    if (!imp) { impBox().innerHTML = ''; return; }
    const ok = imp.rader.filter((x) => x.sym && x.valt);
    impBox().innerHTML = `<div class="imp-list">
      <p class="small muted" style="margin:0">Hittade ${imp.rader.length} värdepapper som du fortfarande äger enligt filen från ${esc(imp.bank)}. Kontrollera att rätt aktie är vald.</p>
      ${imp.rader.map((x, i) => {
        const antal = x.g.lots.reduce((a, l) => a + l.antal, 0);
        return `<div class="imp-row ${x.valt ? '' : 'off'}">
          <input type="checkbox" data-impval="${i}" ${x.valt && x.sym ? 'checked' : ''} ${x.sym ? '' : 'disabled'} aria-label="Ta med ${esc(x.g.namn)}">
          <span class="grow" style="min-width:0"><b>${esc(x.g.namn || x.g.isin)}</b><span class="small muted">${esc(nfAntal(antal))} st · ${x.g.lots.length} köp${x.g.isin ? ' · ' + esc(x.g.isin) : ''}</span></span>
          <span class="imp-match">${x.sym ? `${symFlag(x.sym)}<span><b>${esc(x.namn || nameOf(x.sym))}</b><span class="small muted">${esc(x.sym)}</span></span>` : '<span class="small" style="color:var(--down)">Hittades inte</span>'}<button type="button" class="linkbtn small" data-impchange="${i}">Byt</button></span>
        </div>${imp.byt === i ? `<div class="imp-pick">${pickerHTML('imp-q', 'Sök rätt aktie eller fond')}</div>` : ''}`;
      }).join('')}
      <label class="imp-opt"><input type="checkbox" data-impreplace ${imp.replace ? 'checked' : ''}> Ersätt köp som jag har importerat tidigare</label>
      <div class="chips"><button class="btn" type="button" data-impgo ${ok.length ? '' : 'disabled'}>Importera ${ok.length} värdepapper</button><button class="btn ghost" type="button" data-impcancel>Avbryt</button></div>
      <p class="small faint" style="margin:0">Köpen läggs in med dagen för affären och beloppet du betalade, avgifter inräknade. Har du sålt en del räknas det bort med genomsnittsmetoden, samma som Skatteverket använder.</p>
    </div>`;
    if (imp.byt != null) bindPicker('imp-q', (sym, namn) => { const x = imp.rader[imp.byt]; x.sym = sym; x.namn = namn; x.valt = true; imp.byt = null; drawImp(); });
  };
  $('#pf-import').addEventListener('change', async (e) => {
    const inp = e.target.closest('[data-impfile]');
    if (inp?.files?.[0]) {
      const file = inp.files[0]; inp.value = '';
      if (file.size > 5e6) { impBox().innerHTML = '<p class="small" style="color:var(--down);margin:0">Filen är för stor. Välj exportfilen med transaktioner.</p>'; return; }
      impBox().innerHTML = loading('Läser filen …');
      try {
        const { bank, affarer } = parseBankFile(decodeFile(await file.arrayBuffer()));
        const groups = netLots(affarer);
        if (!groups.length) { impBox().innerHTML = '<p class="small muted" style="margin:0">Enligt filen har du sålt allt du köpt. Det finns inget att importera.</p>'; return; }
        impBox().innerHTML = loading(`Letar upp ${groups.length} värdepapper …`);
        const found = await Promise.all(groups.map((g) => findSym(g).catch(() => null)));
        imp = { bank, replace: true, byt: null, rader: groups.map((g, i) => ({ g, sym: found[i]?.sym || null, namn: found[i]?.namn || null, valt: !!found[i] })) };
        drawImp();
      } catch (err) { impBox().innerHTML = `<p class="small" style="color:var(--down);margin:0">${esc(err.message || 'Filen kunde inte läsas.')}</p>`; }
      return;
    }
    const v = e.target.closest('[data-impval]'); if (v) { imp.rader[Number(v.dataset.impval)].valt = v.checked; drawImp(); return; }
    if (e.target.closest('[data-impreplace]')) imp.replace = e.target.checked;
  });
  $('#pf-import').addEventListener('click', async (e) => {
    const ch = e.target.closest('[data-impchange]'); if (ch) { imp.byt = imp.byt === Number(ch.dataset.impchange) ? null : Number(ch.dataset.impchange); drawImp(); if (imp.byt != null) $('#imp-q')?.focus(); return; }
    if (e.target.closest('[data-impcancel]')) { imp = null; drawImp(); return; }
    if (!e.target.closest('[data-impgo]')) return;
    const valda = imp.rader.filter((x) => x.sym && x.valt);
    impBox().innerHTML = loading('Räknar om till kronor …');
    const nya = [];
    for (const x of valda) {
      for (const l of x.g.lots) {
        const tid = new Date(l.dag + 'T12:00:00').toISOString(); const t = Math.floor(new Date(tid).getTime() / 1000);
        let sekBelopp = l.belopp;
        if (sekBelopp != null && l.valuta && l.valuta !== 'SEK') { const rr = await fxAt(l.valuta, t).catch(() => null); sekBelopp = rr ? sekBelopp * rr : null; }
        nya.push({ id: uid(), sym: x.sym, belopp: l.belopp != null ? Math.round(l.belopp * 100) / 100 : null, valuta: l.valuta || 'SEK', tid, kurs: l.kurs || (l.belopp && l.antal ? l.belopp / l.antal : null), kursValuta: x.g.kursValuta || null, antal: l.antal, insattSek: sekBelopp != null ? Math.round(sekBelopp * 100) / 100 : null, imp: imp.bank });
      }
      rememberName(x.sym, x.namn || x.g.namn);
    }
    port = [...(imp.replace ? port.filter((p) => !p.imp) : port), ...nya];
    save(); imp = null; drawImp();
    toast(`${valda.length} värdepapper importerade`, `${nya.length} köp lades in i Min portfölj.`);
    draw();
  });

  /* ---- Flikar ---- */
  const loaded = {};
  const showTab = (k) => {
    document.querySelectorAll('[data-ptab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ptab === k)));
    document.querySelectorAll('[data-ppanel]').forEach((p) => { p.hidden = p.dataset.ppanel !== k; });
    const u = new URLSearchParams(location.search);
    if (k === 'oversikt') u.delete('flik'); else u.set('flik', k);
    if (k !== 'dagen') u.delete('dag');
    const qs = u.toString(); history.replaceState(null, '', '/portfolj' + (qs ? '?' + qs : ''));
    lazy(k);
  };
  const lazy = (k) => {
    if (k === 'dagen' && !loaded.dagen) { loaded.dagen = true; mountDinDag(); }
    if (k === 'nyheter' && !loaded.news) { loaded.news = true; loadNews(); }
    if (k === 'risk') drawRisk();
  };

  /* ---- Beräkningar ---- */
  let cache = null; let pd = null; let serP = null; let planP = null; let kalP = null; let omxP = null; let statsP = null; let hyP = null;
  let alloc = 'bransch'; let cmpOn = true; let idxP = null; let stressF = -20;
  const panelOpen = (k) => !$(`[data-ppanel="${k}"]`)?.hidden;
  // Hela kronor som summerar exakt till dagens resultat (största rest får avrundningen), samma som fliken Dagen
  const wholeKr = (rows, change) => { const target = Math.round(change); const fl = rows.map((x) => Math.floor(x.idag)); let left = target - fl.reduce((a, v) => a + v, 0);
    const order = rows.map((x, i) => [x.idag - Math.floor(x.idag), i]).sort((a, b) => b[0] - a[0]);
    rows.forEach((x, i) => { x.kr = fl[i]; }); for (const [, i] of order) { if (left <= 0) break; rows[i].kr += 1; left -= 1; } };
  const miss = () => `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`;
  const statsHTML = (o) => o.map(([k, v, s, t, cls, act, vis]) => `<div${act ? ` class="p-stat-btn" role="button" tabindex="0" data-pfgo="${act}"` : ''}><span class="b-stat-k">${esc(k)}${t ? tip(t) : ''}</span><b class="num ${cls || ''}">${v ?? miss()}</b>${s ? `<span class="p-stat-s">${s}</span>` : ''}${vis ? `<span class="pa-vis">${vis}</span>` : ''}</div>`).join('');
  const share = (v) => (pd?.tot ? (v / pd.tot) * 100 : 0);

  const draw = async () => {
    $('#pf-count').textContent = port.length ? `${new Set(port.map((x) => x.sym)).size} ${EN ? 'holdings' : 'innehav'}` : '';
    loaded.dagen = false; loaded.news = false;
    if (!port.length) {
      $('#pf-tot').textContent = '0 kr'; $('#pf-day').textContent = ''; $('#pf-sub').textContent = EN ? 'No purchases yet' : 'Inga köp än';
      $('#pf-sum').innerHTML = statsHTML([['Insatt', '0 kr'], ['Sedan köp', '–'], ['Per år', '–'], ['Riskkoll', '–']]);
      const empty = `<div class="empty">Du har inga köp inlagda än. Gå till <button type="button" class="linkbtn" data-pfgo="kop" data-pffocus="pf-q">Köp och sälj</button> och sök fram aktien du köpte, eller importera en fil från Avanza eller Nordnet.${locked() ? `<div class="chips" style="justify-content:center;margin-top:12px">${demoBtn(EN ? 'Or show an example portfolio' : 'Eller visa en exempelportfölj')}</div>` : ''}</div>`;
      for (const id of ['#pf-isk', '#pf-tl', '#pf-ins', '#pf-perf', '#pf-contr', '#pf-alloc', '#pf-ovtable', '#pf-htable', '#pf-list', '#pf-risk', '#pf-news', '#pf-week', '#pf-ncount', '#pf-ahead', '#pf-kal', '#pf-utd', '#pf-utdm', '#pf-kalh', '#pf-txn']) { const el = $(id); if (el) el.innerHTML = id === '#pf-ovtable' || id === '#pf-txn' ? empty : `<p class="b-note">${EN ? 'Shown when you have added your first purchase.' : 'Visas när du har lagt in ditt första köp.'}</p>`; }
      $('#pf-side').innerHTML = ''; $('#pf-nchips').innerHTML = ''; $('#pf-txn-s').textContent = ''; $('#pf-utdtot').textContent = '';
      if (panelOpen('dagen')) { loaded.dagen = true; mountDinDag(); }
      return;
    }
    pd = await pfData(port);
    if (!$('#pf-list')) return;
    const { syms, buys, hold, tot, insatt, kandaInsatt, okanda, vinst, risk, day } = pd;
    const lv = risk != null ? LV[lvlOf(Math.round(risk))] : null;
    const first = buys.filter((b) => b.tid).map((b) => new Date(b.tid).getTime()).sort((a, b) => a - b)[0];
    const idag = day.change;
    const lands = new Set(hold.filter((h) => h.varde).map((h) => h.land)).size;

    /* Toppkortet */
    $('#pf-tot').textContent = sekBig(tot);
    $('#pa-sv').textContent = sekBig(tot); $('#pa-sd').innerHTML = `<span class="${tone(idag)}">${krDiff(idag)}</span> ${pd.dagIdag ? (EN ? 'today' : 'i dag') : ''}`;
    if (risk != null) { $('#pa-sr').innerHTML = `${EN ? 'Risk' : 'Risk'} <b class="num ${lv.c}">${nf(risk, 1)}</b>`; const tb = $('#pf-tabrisk'); if (tb) { tb.textContent = nf(risk, 1); tb.className = 'pa-tbadge num ' + lv.c; } }
    paSticky();
    $('#pf-day').className = 'num c2-badge p-daybtn ' + tone(idag); $('#pf-day').innerHTML = `${krDiff(idag)}${day.pct != null ? ` · ${pctDiff(day.pct)}` : ''} ${pd.dagIdag ? (EN ? 'today' : 'i dag') : (EN ? 'latest trading day' : 'senaste börsdagen')} ›`;
    $('#pf-sub').textContent = `${hold.length} ${EN ? (hold.length === 1 ? 'holding' : 'holdings') : 'innehav'} · ${lands} ${EN ? (lands === 1 ? 'country' : 'countries') : (lands === 1 ? 'land' : 'länder')}${first ? ` · ${EN ? 'since' : 'sedan'} ${new Date(first).toLocaleDateString(L, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`;
    $('#pf-live').textContent = `Live · ${clock(new Date().toISOString())}`;
    const extra = {};
    const sumStats = () => statsHTML([
      ['Insatt', kandaInsatt ? sekBig(insatt) : null, first ? `${EN ? 'since' : 'sedan'} ${new Date(first).toLocaleDateString(L, { month: 'short', year: 'numeric' })}${okanda ? ` · ${okanda} ${EN ? 'without amount' : 'utan belopp'}` : ''}` : '', 'Insatt'],
      ['Sedan köp', vinst != null ? krDiff(vinst) : null, vinst != null && insatt ? `<span class="${tone(vinst)}">${pctDiff((vinst / insatt) * 100)}</span>` : '', 'Sedan köp', tone(vinst)],
      [extra.py?.k || 'Per år', extra.py?.v ?? null, extra.py?.s ?? (EN ? 'Calculating …' : 'Räknar …'), 'Tidsviktad avkastning', extra.py?.c || ''],
      ['Mot OMXS30', extra.cmp ?? null, extra.cmpS ?? (EN ? 'Calculating …' : 'Räknar …'), 'Mot OMXS30', extra.cmpTone || '', null, extra.cmpVis || ''],
      ['Riskkoll', risk != null ? `${nf(risk, 1)} / 10` : null, lv ? `<span class="${lv.c}">${lv.t}</span>` : '', 'Riskkoll', lv ? lv.c : '', 'risk', risk != null ? c2Meter(risk) : ''],
      ['Volatilitet', extra.vol ?? null, extra.volS ?? (EN ? 'Calculating …' : 'Räknar …'), 'Volatilitet', '', 'risk'],
      ['Utdelning', extra.utd ?? null, extra.utdS ?? (EN ? 'Calculating …' : 'Räknar …'), 'Väntad utdelning', '', 'kalender']
    ]);
    const paintStats = () => { if ($('#pf-sum')) $('#pf-sum').innerHTML = sumStats(); };
    paintStats();

    /* Innehavstabellen, samma avrundning som fliken Dagen */
    const sorted = hold.slice().sort((a, b) => (b.varde || 0) - (a.varde || 0));
    const stocks = hold.filter((h) => h.idag != null && !h.missing);
    const fxRows = Object.entries(day.fxEff || {}).map(([c, v]) => ({ fx: c, idag: v, pct: pd.fxD[c] ? (pd.fxD[c].F1 / pd.fxD[c].F0 - 1) * 100 : null }));
    wholeKr([...stocks, ...fxRows], idag);
    const maxShare = Math.max(1, ...sorted.map((h) => share(h.varde || 0)));
    $('#pf-ovtable').innerHTML = `<div class="p-tbl" role="table">
      <div class="p-tr p-th" role="row"><span>${EN ? 'Holding' : 'Innehav'}</span><span>${EN ? 'Share' : 'Andel'}</span><span class="r">${EN ? 'Today' : 'I dag'}</span><span class="r">${EN ? 'Today, SEK' : 'I dag, kr'}</span><span class="r">${EN ? 'Value' : 'Värde'}</span><span class="r">${EN ? 'Since purchase' : 'Sedan köp'}</span><span class="r p-hide">Riskkoll</span><span class="p-hide">30 ${EN ? 'days' : 'dagar'}</span></div>
      ${sorted.map((h) => { const sh = h.varde && tot ? share(h.varde) : null; return `<a class="p-tr" role="row" href="/bolag/${encodeURIComponent(h.sym)}" data-link>
        <span class="p-tn">${symFlag(h.sym)}<span><b>${esc(ovName(h.sym))}</b><span class="small faint">${esc(h.bransch)} · ${esc(h.land)}</span></span></span>
        <span class="p-sh">${sh != null ? `<span class="n-cb"><i style="width:${(sh / maxShare * 100).toFixed(0)}%;background:var(--info)"></i></span><span class="num small">${nf(sh, 1)} %</span>` : '–'}</span>
        <span class="r num ${tone(h.d1Dag)}">${h.d1Dag != null ? pct(h.d1Dag, 1) : `<span class="faint small">${h.missing ? (EN ? 'missing' : 'saknas') : (EN ? 'no trading' : 'ingen handel')}</span>`}</span>
        <span class="r num ${tone(h.idag)}">${h.idag != null ? krDiff(h.kr ?? h.idag) : '–'}</span>
        <span class="r num">${h.varde != null ? sekBig(h.varde) : '–'}</span>
        <span class="r num ${tone(h.vinst)}">${h.vinst != null ? `${krDiff(h.vinst)}<span class="small" style="display:block">${h.insatt ? pctDiff((h.vinst / h.insatt) * 100) : ''}</span>` : '<span class="faint small">–</span>'}</span>
        <span class="r p-hide">${h.poang != null ? `<span class="pill ${LV[lvlOf(h.poang)].c}">${h.poang} / 10</span>` : '<span class="faint small">–</span>'}</span>
        <span class="p-hide p-sp" data-spark="${esc(h.sym)}"></span></a>`; }).join('')}
      ${fxRows.map((f) => `<div class="p-tr p-fx" role="row"><span class="p-tn"><span class="dd-fx">${esc(f.fx)}</span><span><b>${EN ? `Currency ${esc(f.fx)}/SEK` : `Valutan ${esc(f.fx)}/SEK`}</b><span class="small faint">${EN ? 'effect on your foreign stocks' : 'påverkan på dina utländska aktier'}</span></span></span><span></span><span class="r num ${tone(f.pct)}">${f.pct != null ? pct(f.pct, 2) : ''}</span><span class="r num ${tone(f.idag)}">${krDiff(f.kr ?? f.idag)}</span><span></span><span></span><span class="p-hide"></span><span class="p-hide"></span></div>`).join('')}
      <div class="p-tr p-tot" role="row"><span><b>${EN ? 'Total' : 'Summa'}</b></span><span class="num small">100 %</span><span class="r num ${tone(day.pct)}">${day.pct != null ? pctDiff(day.pct) : ''}</span><span class="r num ${tone(idag)}"><b>${krDiff(idag)}</b></span><span class="r num"><b>${sekBig(tot)}</b></span><span class="r num ${tone(vinst)}"><b>${vinst != null ? krDiff(vinst) : '–'}</b></span><span class="r p-hide num">${risk != null ? nf(risk, 1) : ''}</span><span class="p-hide"></span></div>
    </div>`;
    Promise.all(sorted.map((h) => api(`/api/chart?s=${encodeURIComponent(h.sym)}&r=1m`, 30 * 60e3).catch(() => null))).then((cs) => {
      sorted.forEach((h, i) => { h.m1 = closesByDay(cs[i]?.punkter); const el = document.querySelector(`[data-spark="${CSS.escape(h.sym)}"]`); const p = h.m1; if (!el || p.length < 2) return;
        const pts = p.map(([d, v]) => [new Date(d + 'T12:00:00').getTime() / 1000, v]); const ch = pts[pts.length - 1][1] / pts[0][1] - 1;
        el.innerHTML = bSpark(pts, pts[0][1], ch >= 0 ? 'var(--up)' : 'var(--down)'); el.title = `${EN ? '30 days' : '30 dagar'}: ${pct(ch * 100, 1)}`; });
      if (news) drawNews();
    });

    /* Vad har gett vinsten */
    const cv = sorted.filter((h) => h.vinst != null).map((h) => ({ n: ovName(h.sym), v: h.vinst })).sort((a, b) => b.v - a.v);
    const mP = Math.max(0, ...cv.map((x) => x.v)), mN = Math.max(0, ...cv.map((x) => -x.v)); const span = mP + mN || 1; const z = (mN / span) * 100;
    $('#pf-contr').innerHTML = cv.length ? cv.map((x) => { const w = (Math.abs(x.v) / span) * 100; return `<div class="p-ct"><span>${esc(x.n)}</span><span class="p-ctb">${mN ? `<i class="z" style="left:${z.toFixed(1)}%"></i>` : ''}<i class="${x.v >= 0 ? 'up' : 'down'}" style="left:${(x.v >= 0 ? z : z - w).toFixed(1)}%;width:${Math.max(0.5, w).toFixed(1)}%"></i></span><b class="num ${tone(x.v)}">${krDiff(x.v)}</b></div>`; }).join('') + `<div class="b-kv"><span>${EN ? 'Total since purchase' : 'Totalt sedan köp'}</span><b class="num ${tone(vinst)}">${vinst != null ? krDiff(vinst) : '–'}</b></div>`
      : `<p class="b-note">${EN ? 'Shown for purchases with an amount.' : 'Visas för köp med belopp.'}</p>`;
    drawAlloc();

    /* Innehav: utförlig tabell och köpen per aktie */
    $('#pf-htable').innerHTML = `<div class="p-tbl p-hold" role="table"><div class="p-tr p-th" role="row"><span>${EN ? 'Holding' : 'Innehav'}</span><span class="r">${EN ? 'Shares' : 'Antal'}</span><span class="r p-hide">${EN ? 'Avg. price' : 'Snittkurs'}</span><span class="r">${EN ? 'Price' : 'Kurs'}</span><span class="r p-hide">${EN ? 'Invested' : 'Insatt'}</span><span class="r">${EN ? 'Value' : 'Värde'}</span><span class="r">${EN ? 'Since purchase' : 'Sedan köp'}</span><span class="r p-hide">${EN ? 'Share' : 'Andel'}</span><span class="r p-hide">Riskkoll</span><span class="r p-hide">Beta</span></div>
      ${sorted.map((h) => `<a class="p-tr" role="row" href="/bolag/${encodeURIComponent(h.sym)}" data-link><span class="p-tn">${symFlag(h.sym)}<span><b>${esc(ovName(h.sym))}</b><span class="small faint">${esc(h.sym)} · ${esc(h.bransch)}</span></span></span><span class="r num">${esc(nfAntal(h.antal))}</span><span class="r num p-hide">${h.snitt ? `${esc(kr(h.snitt))} ${esc(cur(h.valuta))}` : '–'}</span><span class="r num">${h.kurs != null ? `${esc(kr(h.kurs))} ${esc(cur(h.valuta))}` : '–'}${h.d1Dag != null ? `<span class="small ${tone(h.d1Dag)}" style="display:block">${pct(h.d1Dag, 1)}</span>` : ''}</span><span class="r num p-hide">${h.insatt != null ? sekBig(h.insatt) : '–'}</span><span class="r num">${h.varde != null ? sekBig(h.varde) : '–'}</span><span class="r num ${tone(h.vinst)}">${h.vinst != null ? `${krDiff(h.vinst)}<span class="small" style="display:block">${h.insatt ? pctDiff((h.vinst / h.insatt) * 100) : ''}</span>` : '–'}</span><span class="r num p-hide">${h.varde ? nf(share(h.varde), 1) + ' %' : '–'}</span><span class="r p-hide">${h.poang != null ? `<span class="pill ${LV[lvlOf(h.poang)].c}">${h.poang}</span>` : '–'}</span><span class="r num p-hide">${pfBetaOf(pd.S, h.sym) != null ? bn(pfBetaOf(pd.S, h.sym), 2) : '–'}</span></a>`).join('')}
      <div class="p-tr p-tot" role="row"><span><b>${EN ? 'Total' : 'Summa'}</b></span><span></span><span class="p-hide"></span><span></span><span class="r num p-hide"><b>${kandaInsatt ? sekBig(insatt) : '–'}</b></span><span class="r num"><b>${sekBig(tot)}</b></span><span class="r num ${tone(vinst)}"><b>${vinst != null ? krDiff(vinst) : '–'}</b></span><span class="r num p-hide">100 %</span><span class="r p-hide num">${risk != null ? nf(risk, 1) : ''}</span><span class="r p-hide num">${bn(pfBeta(sorted.filter((h) => h.varde), pd.S, tot).beta, 2) ?? ''}</span></div></div>`;
    $('#pf-list').innerHTML = `<div class="pf-holdings">${sorted.map((h) => `
      <div class="pf-hold ${open === h.sym ? 'open' : ''}">
        <button type="button" class="pf-row" data-pfopen="${esc(h.sym)}" aria-expanded="${open === h.sym}">
          ${av(h.sym, null, h.namn)}
          <span class="grow pf-name"><b>${symFlag(h.sym, 'mob-pf')}${esc(h.namn)}</b><span class="small muted">${esc(nfAntal(h.antal))} st · ${h.kurs != null ? esc(kr(h.kurs)) + ' ' + esc(cur(h.valuta)) : 'kurs saknas'}${h.bs.length > 1 ? ` · ${h.bs.length} köp` : ''}</span></span>
          <span class="pf-val"><b class="num">${h.varde != null ? sek(h.varde) : '–'}</b><span class="small num" style="color:var(--${tone(h.vinst)})">${h.vinst != null ? `${krDiff(h.vinst)} (${pct((h.vinst / h.insatt) * 100, 1)})` : h.bs.some((b) => b.gammal) ? 'köpdatum saknas' : ''}</span></span>
          <span class="pf-chev" aria-hidden="true">${svg('arrow', 14)}</span>
        </button>
        ${open === h.sym ? `<div class="pf-detail">
          <div class="pf-buys">${h.bs.slice().sort((a, b) => String(b.tid).localeCompare(String(a.tid))).map((b) => `
            <div class="pf-buy">
              <span class="grow"><b>${b.tid ? esc(fmtTid(b.tid)) : 'Köpdatum saknas'}</b><span class="small muted">${b.belopp ? `${esc(nf(b.belopp, 0))} ${esc(b.valuta)} · ` : ''}${esc(nfAntal(b.antal))} st${b.kurs ? ` à ${esc(kr(b.kurs))} ${esc(cur(b.kursValuta || h.valuta))}` : ''}</span></span>
              <span class="pf-val"><b class="num small">${b.varde != null ? sek(b.varde) : '–'}</b><span class="small num" style="color:var(--${tone(b.vinst)})">${b.vinst != null ? krDiff(b.vinst) : ''}</span></span>
              <button type="button" class="linkbtn small danger-link" data-pfdel="${esc(b.id)}" aria-label="Ta bort köpet">Ta bort</button>
            </div>`).join('')}
            ${h.bs.some((b) => b.gammal) ? '<p class="small muted" style="margin:0">Det här innehavet lades in innan vi frågade efter datum. Ta bort det och lägg in köpet igen med belopp, datum och tid för rätt siffror och tidslinje.</p>' : ''}
          </div>
          <div class="chips"><button type="button" class="btn ghost small" data-pfmore="${esc(h.sym)}">${svg('plus', 13)} Lägg till ett köp till</button><a class="btn ghost small" href="/bolag/${encodeURIComponent(h.sym)}" data-link>Bolagssida och riskkoll</a></div>
        </div>` : ''}
      </div>`).join('')}</div>`;

    /* Köp och sälj: alla köp */
    const bl = buys.slice().sort((a, b) => String(b.tid || '').localeCompare(String(a.tid || '')));
    $('#pf-txn-s').textContent = `${bl.length} ${EN ? 'purchases' : 'köp'}`;
    $('#pf-txn').innerHTML = `<div class="p-tbl p-txn" role="table"><div class="p-tr p-th" role="row"><span>${EN ? 'Date' : 'Datum'}</span><span>${EN ? 'Stock' : 'Aktie'}</span><span class="r">${EN ? 'Amount' : 'Belopp'}</span><span class="r p-hide">${EN ? 'Shares' : 'Antal'}</span><span class="r p-hide">${EN ? 'Price' : 'Kurs'}</span><span class="r">${EN ? 'Value now' : 'Värde nu'}</span><span class="r">${EN ? 'Result' : 'Resultat'}</span><span></span></div>
      ${bl.map((b) => `<div class="p-tr" role="row"><span class="num small">${b.tid ? esc(fmtTid(b.tid)) : `<span class="faint">${EN ? 'Date missing' : 'Datum saknas'}</span>`}</span><span class="p-tn">${symFlag(b.sym)}<span><b>${esc(ovName(b.sym))}</b><span class="small faint">${EN ? 'Buy' : 'Köp'}${b.imp ? ` · ${esc(b.imp)}` : ''}</span></span></span><span class="r num">${b.insattSek != null ? sekBig(b.insattSek) : '–'}${b.valuta && b.valuta !== 'SEK' && b.belopp ? `<span class="small faint" style="display:block">${esc(nf(b.belopp, 0))} ${esc(b.valuta)}</span>` : ''}</span><span class="r num p-hide">${esc(nfAntal(b.antal))}</span><span class="r num p-hide">${b.kurs ? `${esc(kr(b.kurs))} ${esc(cur(b.kursValuta || pd.valOf(b.sym)))}` : '–'}</span><span class="r num">${b.varde != null ? sekBig(b.varde) : '–'}</span><span class="r num ${tone(b.vinst)}">${b.vinst != null ? krDiff(b.vinst) : '–'}${b.vinst != null && b.insattSek ? `<span class="small" style="display:block">${pctDiff((b.vinst / b.insattSek) * 100)}</span>` : ''}</span><span class="r"><button type="button" class="linkbtn small danger-link" data-pfdel="${esc(b.id)}">${EN ? 'Remove' : 'Ta bort'}</button></span></div>`).join('')}</div>`;

    /* Risk: flaggor och riskens delar från bolagens riskkoll */
    pfInsight(hold, tot, '#pf-side', true, true);
    cache = { buys, valOf: pd.valOf, quotes: pd.quotes, fxNow: pd.fxNow, tot, insatt };
    serP = pfSeries(cache).catch(() => ({ error: 'fetch' }));
    idxP = null; riskFor = null;
    const firstIso = first ? sthlmDay(first) : sthlmDay(Date.now());
    const omxFrom = [firstIso, sthlmDay(Date.now() - 400 * 864e5), `${new Date().getFullYear() - 1}-12-20`].sort()[0];
    omxP = api(`/api/chart?s=${encodeURIComponent('^OMX')}&from=${omxFrom}`, 30 * 60e3).then((c) => closesByDay(c?.punkter)).catch(() => []);
    statsP = Promise.all([serP, omxP]).then(([ser, omx]) => pfStats(ser, omx, day));
    hyP = pfHypo(hold).catch(() => null);
    kalP = getKalender([...new Set([...syms, ...mySyms().all])]).catch(() => []);
    planP = kalP.then(dividendPlan).catch(() => ({ rows: [], total: 0, utan: syms }));

    // Siffror som kräver tidslinjen eller kalendern fylls i när de är klara
    Promise.all([statsP, serP, hyP]).then(async ([st, ser, hy]) => {
      if (st.ok) {
        if (st.perYear != null) extra.py = { k: 'Per år', v: pctDiff(st.perYear), s: EN ? 'time-weighted return' : 'tidsviktad avkastning', c: tone(st.perYear) };
        else extra.py = { k: EN ? 'Return' : 'Avkastning', v: pctDiff(st.twrStart), s: `${EN ? 'time-weighted, since' : 'tidsviktad, sedan'} ${bDate(st.firstDay, false)}`, c: tone(st.twrStart) };
        if (st.vol != null) { extra.vol = bPct(st.vol); extra.volS = st.omxVol ? `OMXS30 ${bPct(st.omxVol)}` : (EN ? 'last year' : 'senaste året'); } else if (hy?.vol != null) { extra.vol = bPct(hy.vol); extra.volS = EN ? 'today\'s holdings, 1 year' : 'med dagens innehav, 1 år'; } else { extra.vol = null; extra.volS = EN ? 'needs 2 months of history' : 'kräver två månaders historik'; }
        if (st.omxStart != null) { const d = st.twrStart - st.omxStart; extra.cmp = `${ppDiff(d)} ${EN ? 'pp' : 'p.e.'}`; extra.cmpTone = tone(d); extra.cmpS = d >= 0 ? (EN ? 'better than the index' : 'bättre än index') : (EN ? 'worse than the index' : 'sämre än index'); }
      } else { extra.py = { k: 'Per år', v: null, s: EN ? 'needs purchases with dates' : 'kräver köp med datum' }; extra.vol = null; extra.volS = ''; extra.cmp = null; extra.cmpS = EN ? 'needs purchases with dates' : 'kräver köp med datum'; }
      const ix = ser && !ser.error ? await getIdx(ser) : null;
      if (ser && !ser.error && ser.value?.length > 1) { const V = rangeCut(ser.value, '1m', ser.tNow); const hs = $('#pf-hspark'); if (hs && V.length > 1) hs.innerHTML = c2Spark(V, 240, 60, 'var(--acc)');
        if (ix?.length > 1) { const v = V.map((p) => p[1]), iv = rangeCut(ix, '1m', ser.tNow).map((p) => p[1]); const all = [...v, ...iv]; const lo = Math.min(...all), hi = Math.max(...all); const P = (a) => a.map((y, i) => `${i ? 'L' : 'M'}${(i / (a.length - 1) * 100).toFixed(1)} ${(2 + (1 - (y - lo) / ((hi - lo) || 1)) * 18).toFixed(1)}`).join(' ');
          extra.cmpVis = `<svg viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true"><path d="${P(iv)}" fill="none" stroke="var(--muted)" stroke-width="1.1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><path d="${P(v)}" fill="none" stroke="var(--acc)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`; } }
      paintStats(); drawPerf(st); drawInsights(st);
    });
    planP.then((plan) => {
      extra.utd = plan.rows.length ? sekBig(plan.total) : '0 kr';
      extra.utdS = plan.rows.length && tot ? `${EN ? 'per year' : 'per år'}, ${nf((plan.total / tot) * 100, 1)} %` : (EN ? 'no known dividend' : 'ingen känd utdelning');
      paintStats();
    });
    drawKalender();
    PF_LAST.pd = pd; drawIsk(pd);
    timeline();
    if (pfTab() === 'risk') drawRisk(); if (panelOpen('dagen')) { loaded.dagen = true; mountDinDag(); } if (panelOpen('nyheter')) { loaded.news = true; loadNews(); }
  };
  const getIdx = (ser) => (idxP ||= pfIndexSeries(cache.buys, ser).catch(() => null));

  /* ---- Avkastning per period ---- */
  const drawPerf = (st) => {
    const el = $('#pf-perf'); if (!el) return;
    if (!st.ok) { el.innerHTML = `<p class="b-note">${EN ? 'Needs purchases with dates and at least two days of prices.' : 'Kräver köp med datum och minst två dagars kurser.'}</p>`; return; }
    const f = (v) => (v == null ? '<span class="faint">–</span>' : pctDiff(v));
    el.innerHTML = `<div class="p-perf"><div class="p-pr p-th"><span></span><span class="r">${EN ? 'You' : 'Du'}</span><span class="r">OMXS30</span><span class="r">${EN ? 'Difference' : 'Skillnad'}</span></div>
      ${st.perf.map((p) => { const d = p.u != null && p.i != null ? p.u - p.i : null; return `<div class="p-pr"><span>${esc(p.n)}</span><b class="r num ${tone(p.u)}">${f(p.u)}</b><span class="r num muted">${f(p.i)}</span><b class="r num ${d != null && Math.abs(d) >= 0.05 ? tone(d) : ''}">${d == null ? '<span class="faint">–</span>' : ppDiff(d)}</b></div>`; }).join('')}</div>
      <span class="b-src">${EN ? 'Your return is calculated day by day without your deposits, so new purchases do not count as profit. Skillnad in percentage points. OMXS30 without dividends. "–" = you had no stocks then.' : 'Din avkastning räknas dag för dag utan dina insättningar, så nya köp räknas inte som vinst. Skillnaden i procentenheter. OMXS30 utan utdelningar. "–" = du ägde inga aktier då.'}</span>`;
  };
  /* ---- I klartext: det viktigaste just nu ---- */
  const drawInsights = (st) => {
    const el = $('#pf-ins'); if (!el || !pd) return;
    const { hold, tot, valOf } = pd; const hv = hold.filter((h) => h.varde);
    if (!hv.length) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing.' : 'Kurserna saknas.'}</p>`; return; }
    const grp = (f) => { const m = {}; for (const h of hv) m[f(h)] = (m[f(h)] || 0) + h.varde; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const br = grp((h) => h.bransch)[0]; const fx = grp((h) => valOf(h.sym)).filter(([k]) => k !== 'SEK'); const fxSum = fx.reduce((a, x) => a + x[1], 0);
    const top = hv.slice().sort((a, b) => b.varde - a.varde)[0];
    const withV = hv.filter((h) => h.vinst != null && h.insatt);
    const worst = withV.slice().sort((a, b) => a.vinst / a.insatt - b.vinst / b.insatt)[0]; const best = withV.slice().sort((a, b) => b.vinst - a.vinst)[0];
    const out = [];
    if (br && share(br[1]) > 30 && hv.length > 1) out.push(['!', 'warn', `${br[0]} ${EN ? 'is' : 'är'} ${nf(share(br[1]), 0)} % ${EN ? 'of the money' : 'av pengarna'}`, EN ? `If ${br[0].toLowerCase()} has a bad time, ${share(br[1]) > 50 ? 'more than half' : 'a large part'} of the portfolio is hit at the same time.` : `Går det dåligt för ${br[0].toLowerCase()} påverkas ${share(br[1]) > 50 ? 'mer än hälften' : 'en stor del'} av portföljen samtidigt.`]);
    if (fxSum && share(fxSum) > 10) out.push(['$', 'info', `${nf(share(fxSum), 0)} % ${EN ? 'is in' : 'ligger i'} ${fx.map(([k]) => k).join(EN ? ' and ' : ' och ')}`, EN ? `If the currency falls 10 % against the krona you lose about ${sekBig(fxSum * 0.1)}, even if the stocks stand still.` : `Faller valutan 10 % mot kronan tappar du ca ${sekBig(fxSum * 0.1)}, även om aktierna står still.`]);
    if (st?.ok && st.omxStart != null) { const d = st.twrStart - st.omxStart; out.push([d >= 0 ? '↑' : '↓', d >= 0 ? 'up' : 'down', EN ? `You have done ${nf(Math.abs(d), 1)} percentage points ${d >= 0 ? 'better' : 'worse'} than OMXS30` : `Du har gått ${nf(Math.abs(d), 1)} procentenheter ${d >= 0 ? 'bättre' : 'sämre'} än OMXS30`, EN ? `Counted from your first purchase, without your deposits. You ${pctDiff(st.twrStart)}, OMXS30 ${pctDiff(st.omxStart)}.` : `Räknat från ditt första köp, utan dina insättningar. Du ${pctDiff(st.twrStart)}, OMXS30 ${pctDiff(st.omxStart)}.`]); }
    if (worst && worst.vinst < 0) out.push(['↓', 'down', `${ovName(worst.sym)} ${EN ? 'is down' : 'är ner'} ${nf(Math.abs(worst.vinst / worst.insatt * 100), 1)} % ${EN ? 'since purchase' : 'sedan köp'}`, `${krDiff(worst.vinst)}.${worst.poang != null ? ` ${EN ? 'Risk check' : 'Riskkoll'} ${worst.poang} ${EN ? 'of' : 'av'} 10.` : ''}`]);
    else if (best && best.vinst > 0) out.push(['↑', 'up', EN ? `${ovName(best.sym)} has given the most` : `${ovName(best.sym)} har gett mest`, `${krDiff(best.vinst)} ${EN ? 'since purchase' : 'sedan köp'} (${pctDiff(best.vinst / best.insatt * 100)}).`]);
    if (out.length < 4 && hv.length > 1 && share(top.varde) > 20) out.push(['!', 'warn', `${ovName(top.sym)} ${EN ? 'is' : 'är'} ${nf(share(top.varde), 0)} % ${EN ? 'of the portfolio' : 'av portföljen'}`, EN ? 'If that stock falls, the whole portfolio feels it.' : 'Faller den aktien märks det mycket på helheten.']);
    if (out.length < 4 && st?.vol != null && st.omxVol) out.push(['~', st.vol > st.omxVol * 1.1 ? 'warn' : 'info', `${EN ? 'Volatility' : 'Volatiliteten'} ${nf(st.vol, 1)} %`, EN ? `OMXS30 ${nf(st.omxVol, 1)} % the same year.` : `OMXS30 ${nf(st.omxVol, 1)} % samma år.`]);
    el.innerHTML = out.slice(0, 4).map(([ic, c, t, s]) => `<div class="p-in"><span class="p-ic ${c}">${esc(ic)}</span><span><b>${esc(t)}</b><span class="small">${esc(s)}</span></span></div>`).join('') || `<p class="b-note">${EN ? 'Nothing special right now.' : 'Inget särskilt just nu.'}</p>`;
  };

  /* ---- Fördelning ---- */
  const drawAlloc = () => {
    const el = $('#pf-alloc'); if (!el || !pd) return;
    const m = {}; for (const h of pd.hold) if (h.varde) { const k = alloc === 'bransch' ? h.bransch : alloc === 'land' ? h.land : alloc === 'valuta' ? pd.valOf(h.sym) : ovName(h.sym); m[k] = (m[k] || 0) + h.varde; }
    const rows = Object.entries(m).sort((a, b) => b[1] - a[1]);
    if (!rows.length) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing.' : 'Kurserna saknas.'}</p>`; return; }
    const d = donut(rows);
    const lab = { bransch: EN ? 'sectors' : 'branscher', land: EN ? 'countries' : 'länder', valuta: EN ? 'currencies' : 'valutor', innehav: EN ? 'holdings' : 'innehav' }[alloc];
    el.innerHTML = `<div class="p-alloc"><div class="p-donut">${d.svg}<span class="p-dn"><b class="num">${rows.length}</b><span>${esc(lab)}</span></span></div><div class="ov-legs">${d.legend}</div></div>`;
  };

  /* ---- Tidslinje: värdet dag för dag jämfört med insatta pengar, och OMXS30 med samma insättningar ---- */
  let tlSeq = 0;
  const timeline = async () => {
    const id = ++tlSeq; const box = $('#pf-tl'); if (!box || !cache) return;
    if (!cache.buys.some((b) => b.tid && b.insattSek != null)) { box.innerHTML = '<div class="empty">Tidslinjen kräver köp med datum. Lägg in dina köp med belopp, datum och tid.</div>'; return; }
    box.classList.add('is-loading');
    const ser = await serP;
    const ix = cmpOn && !ser.error ? await getIdx(ser) : null;
    if (id !== tlSeq || !$('#pf-tl')) return;
    box.classList.remove('is-loading');
    if (ser.error === 'fetch') { box.innerHTML = '<div class="empty">Kurserna för tidslinjen kunde inte hämtas just nu. Prova igen om en stund.</div>'; return; }
    if (ser.error) { box.innerHTML = '<div class="empty">Tidslinjen visas när det finns minst två dagars kurser efter ditt första köp.</div>'; return; }
    const V = rangeCut(ser.value, range, ser.tNow), I = rangeCut(ser.invested, range, ser.tNow);
    drawMoneyChart(box, V, I, cmpOn && ix ? { cmp: rangeCut(ix, range, ser.tNow), cmpLabel: EN ? 'If the money was in OMXS30' : 'Om pengarna legat i OMXS30' } : {});
    const g = V[V.length - 1][1] - V[0][1] - (I[I.length - 1][1] - I[0][1]);
    if ($('#pf-tlchg')) $('#pf-tlchg').innerHTML = `<span class="${tone(g)}">${krDiff(g)}</span> <span class="faint">${EN ? 'in the period' : 'under perioden'}</span>`;
    if (cmpOn && !ix) box.insertAdjacentHTML('beforeend', `<p class="b-note">${EN ? 'OMXS30 could not be fetched right now.' : 'OMXS30 kunde inte hämtas just nu.'}</p>`);
  };

  /* ---- Risk och analys ---- */
  let riskFor = null; let riskSeq = 0;
  const drawRisk = async () => {
    const box = $('#pf-risk'); if (!box || !pd || riskFor === pd) return;
    riskFor = pd; const id = ++riskSeq; const me = pd;
    const [st, cov, hy, plan, kal] = await Promise.all([statsP, pfCov(me.hold).catch(() => null), hyP || pfHypo(me.hold).catch(() => null), planP, kalP]);
    if (id !== riskSeq || !$('#pf-risk')) return;
    box.innerHTML = pfRiskE(me, st, cov, hy, plan, kal);
    paDD($('#pf-dd'), hy);
    drawStress();
  };
  const drawStress = () => {
    const el = $('#pf-stress'); if (!el || !pd) return;
    const hv = pd.hold.filter((h) => h.varde); const { rows, sum } = pfStress(hv, pd.S, stressF);
    const max = Math.max(1, ...rows.map((r) => Math.abs(r.loss))); const hard = rows.slice().sort((a, b) => a.pct - b.pct)[0];
    el.innerHTML = `<div class="pa-big"><b class="num down">${krDiff(sum)}</b><span class="muted num">${pctDiff((sum / pd.tot) * 100)}</span></div>
      <span class="small muted">${EN ? 'The portfolio moves about' : 'Portföljen rör sig ca'} ${bn(pfBeta(hv, pd.S, pd.tot).beta, 2)} ${EN ? 'times the market (beta).' : 'gånger börsen (beta).'}</span>
      <div class="pa-st">${rows.map((r) => `<div><span>${esc(ovName(r.h.sym))}</span><span class="n-cb"><i style="width:${(Math.abs(r.loss) / max * 100).toFixed(0)}%;background:var(--down)"></i></span><b class="num">${krDiff(r.loss)}</b></div>`).join('')}</div>
      <span class="b-src">${EN ? 'Each stock\'s beta × the market fall (Yahoo Finance). Stocks without a beta are counted as the market. Not a forecast.' : 'Varje akties beta × börsfallet (Yahoo Finance). Aktier utan beta räknas som börsen. Ingen prognos.'}`;
  };
  const drawDD = (el, dd) => {
    if (!el || dd.length < 2) return;
    const W = 600, H = 150; const t0 = dd[0][0], t1 = dd[dd.length - 1][0]; const lo = Math.min(-1, ...dd.map((p) => p[1])) * 1.1;
    const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W, Y = (v) => (v / lo) * (H - 4) + 2;
    const line = dd.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const mid = lo / 2;
    el.innerHTML = `<div class="p-dd"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${EN ? 'Fall from peak' : 'Fall från toppen'}">
      <line x1="0" x2="${W}" y1="${Y(mid).toFixed(1)}" y2="${Y(mid).toFixed(1)}" stroke="var(--line-soft)" vector-effect="non-scaling-stroke"/>
      <path d="${line}L${W},2L0,2Z" fill="var(--down)" opacity=".16"/><path d="${line}" fill="none" stroke="var(--down)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>
      <span class="p-dd-y t num">0 %</span><span class="p-dd-y m num">${bSign(mid, 0)}</span><span class="p-dd-y b num">${bSign(lo, 0)}</span></div>
      <div class="dd-axis small num"><span>${esc(fmtDag(t0))}</span><span>${esc(fmtDag(t1))}</span></div>`;
  };

  /* ---- Nyheter om aktierna du äger ---- */
  let nsort = 'vikt'; let nfilt = 'alla'; let news = null;
  const loadNews = async () => {
    $('#pf-news').innerHTML = loading('Hämtar nyheter …');
    const d = await getMyNews().catch(() => ({ ok: false, items: [] }));
    if (!$('#pf-news')) return;
    news = d; drawNews(); drawNewsSide();
  };
  // Kursen sedan nyheten: från stängningskursen dagen före nyheten till kursen nu
  const since = (n) => { const h = pd?.hold.find((x) => x.sym === n.min); if (!h?.m1?.length || h.kurs == null) return null;
    const nd = sthlmDay(n.datum); const prev = h.m1.filter(([d]) => d < nd).pop(); if (!prev) return null;
    const p = (h.kurs / prev[1] - 1) * 100; return { p, kr: h.varde != null ? h.varde - h.varde / (1 + p / 100) : null }; };
  const drawNews = () => {
    const el = $('#pf-news'); if (!el || !news) return;
    if (news.ok === false && !news.items.length) { el.innerHTML = `<p class="b-note">${EN ? 'The news could not be fetched right now. Try again in a while.' : 'Nyheterna kunde inte hämtas just nu. Prova igen om en stund.'}</p>`; $('#pf-nchips').innerHTML = ''; return; }
    const own = news.items.filter((n) => n.agd);
    const cnt = {}; for (const n of own) cnt[n.min] = (cnt[n.min] || 0) + 1;
    const owned = (pd?.hold || []).slice().sort((a, b) => (b.varde || 0) - (a.varde || 0)).map((h) => h.sym);
    if (nfilt !== 'alla' && !cnt[nfilt]) nfilt = 'alla';
    $('#pf-nchips').innerHTML = [['alla', `${EN ? 'All' : 'Alla'} ${own.length}`], ...owned.filter((s) => cnt[s]).map((s) => [s, `${ovName(s)} ${cnt[s]}`])].map(([k, t]) => `<button type="button" class="chip-btn" data-pfnf="${esc(k)}" aria-pressed="${k === nfilt}">${esc(t)}</button>`).join('');
    const byTime = (a, b) => String(b.datum).localeCompare(String(a.datum));
    const list = own.filter((n) => nfilt === 'alla' || n.min === nfilt).sort(nsort === 'vikt' ? (a, b) => b.poang - a.poang || byTime(a, b) : byTime).slice(0, 30);
    el.innerHTML = list.length ? list.map((n) => { const s = since(n); const c = n.amne ? nTopic(n) : 'var(--muted)'; const st = s && Math.abs(s.p) >= 0.05 ? tone(s.p) : ''; return `<div class="p-nw"><span class="p-nwc" style="background:${c}"></span><span class="p-nwm"><span class="small faint"><span class="p-topic" style="--c:${c}">${esc(n.amne || (EN ? 'News' : 'Nyhet'))}</span> ${esc(n.tidTxt)}${n.kalla ? ' · ' + esc(n.kalla) : ''}</span><span class="p-nwt">${newsTitle(n)}</span>${n.text ? `<span class="small muted p-nwx">${esc(String(n.text).slice(0, 180))}</span>` : ''}</span>
      <span class="p-nwr"><a class="p-nws" href="/bolag/${encodeURIComponent(n.min)}" data-link>${esc(ovName(n.min))}</a>${s ? `<span class="small"><b class="num ${st}">${pctDiff(s.p)}</b> <span class="faint">${EN ? 'since' : 'sedan dess'}</span></span>${s.kr != null ? `<span class="small num ${st}">${krDiff(s.kr)} ${EN ? 'for you' : 'för dig'}</span>` : ''}` : ''}</span></div>`; }).join('') + `<span class="b-src">${EN ? 'Price since = from the closing price the day before the news to the price now. It shows how the stock has moved, not that the news caused it.' : 'Kursen sedan dess = från stängningskursen dagen före nyheten till kursen nu. Den visar hur aktien rört sig, inte att nyheten var orsaken.'}</span>`
      : `<p class="b-note">${EN ? 'No news about your stocks in the last two weeks.' : 'Inga nyheter om dina aktier de senaste två veckorna.'}</p>`;
  };
  const drawNewsSide = async () => {
    if (!pd) return;
    const own = (news?.items || []).filter((n) => n.agd); const now = Date.now();
    const hs = pd.hold.slice().sort((a, b) => (b.varde || 0) - (a.varde || 0));
    const c14 = hs.map((h) => [h.sym, own.filter((n) => n.min === h.sym && now - new Date(n.datum).getTime() < 14 * 864e5).length]); const mx = Math.max(1, ...c14.map((x) => x[1]));
    if ($('#pf-ncount')) $('#pf-ncount').innerHTML = c14.map(([s, k]) => `<div class="p-rc p-rc3"><span>${esc(ovName(s))}</span><span class="n-cb"><i style="width:${(k / mx * 100).toFixed(0)}%;background:var(--info)"></i></span><b class="num">${k}</b></div>`).join('') + `<span class="b-src">${EN ? 'Number of news items in our sources. Many news items often means something is happening.' : 'Antal nyheter i våra källor. Många nyheter betyder ofta att något händer.'}</span>`;
    kalP.then((kal) => { const el = $('#pf-ahead'); if (!el) return; const ev = events(kal, 0, 60).filter((e) => pd.syms.includes(e.k.sym)).slice(0, 4);
      el.innerHTML = ev.length ? ev.map((e) => { const d = new Date(e.dag + 'T12:00:00'); const h = pd.hold.find((x) => x.sym === e.k.sym); return `<a class="n-todo" href="/bolag/${encodeURIComponent(e.k.sym)}?flik=${e.typ === 'rapport' ? 'rapporter' : 'kalender'}" data-link><span class="n-date"><span>${esc(bMon(d.getMonth()))}</span><b class="num">${d.getDate()}</b></span><span class="n-tt"><b>${esc(ovName(e.k.sym))} ${esc(e.typ === 'rapport' ? (EN ? 'reports' : 'lämnar rapport') : e.typ === 'ex' ? (EN ? 'ex-dividend date' : 'x-dag') : (EN ? 'pays dividend' : 'betalar utdelning'))}</b><span>${esc(whenTxt(e.dag))}${h?.varde ? ` · ${EN ? 'you own' : 'du äger'} ${nf(share(h.varde), 0)} %` : ''}${e.typ !== 'rapport' && e.k.utdelningPerAktie ? ` · ${kr(e.k.utdelningPerAktie)} ${cur(e.k.valuta)} ${EN ? 'per share' : 'per aktie'}` : ''}</span></span></a>`; }).join('') : `<p class="b-note">${EN ? 'No known reports or dividend dates in the next two months.' : 'Inga kända rapporter eller utdelningsdagar de närmaste två månaderna.'}</p>`; });
    const wk = $('#pf-week'); if (!wk) return;
    await accCfg();
    if (!ACC.ai) { wk.innerHTML = `<p class="b-note">${EN ? 'The AI summary is not available right now.' : 'AI-sammanfattningen är inte tillgänglig just nu.'}</p>`; return; }
    const top = hs.slice(0, 8);
    const d = await api(`/api/summary?syms=${encodeURIComponent(top.map((h) => h.sym).join(','))}&namn=${encodeURIComponent(top.map((h) => ovName(h.sym).replace(/,/g, ' ')).join(','))}&full=${encodeURIComponent(top.map((h) => nameOf(h.sym).replace(/,/g, ' ')).join(','))}${EN ? '&lang=en' : ''}`, 60 * 60e3).catch(() => null);
    if (!$('#pf-week')) return;
    wk.innerHTML = d?.punkter?.length ? `<ul class="ai-text">${d.punkter.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><span class="b-src">${EN ? `Summarised by AI from ${d.antalNyheter} headlines from the last week. May contain errors. No advice.` : `Sammanfattat av AI från ${d.antalNyheter} rubriker från senaste veckan. Kan innehålla fel. Inget råd.`}</span>`
      : `<p class="b-note">${d?.saknas === 'no_news' ? (EN ? 'No news about your stocks in the last week.' : 'Inga nyheter om dina aktier den senaste veckan.') : (EN ? 'The summary could not be made right now.' : 'Sammanfattningen kunde inte göras just nu.')}</p>`;
  };

  /* ---- Kalender och utdelning ---- */
  const drawKalender = async () => {
    const [kal, plan] = await Promise.all([kalP, planP]); if (!$('#pf-kal') || !pd) return;
    const own = new Set(pd.syms); const today = isoDay(Date.now());
    // Utdelningar per månad: årets väntade utdelning per aktie fördelad på de månader bolaget delade ut de senaste 12 månaderna
    const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); return { k: d.toISOString().slice(0, 7), m: d.getMonth(), y: d.getFullYear(), v: 0, n: [] }; });
    const yearAgo = isoDay(Date.now() - 365 * 864e5);
    let utan = 0;
    for (const r of plan.rows) {
      if (!r.perAr) continue;
      const hist = (r.k.historik || []).filter((x) => x.dag > yearAgo);
      const sum = hist.reduce((a, x) => a + x.belopp, 0);
      // Varje kalendermånad finns en gång i de kommande 12 månaderna, så månaden räcker för att placera utdelningen
      const ev = hist.length ? hist.map((x) => [Number(x.dag.slice(5, 7)) - 1, x.belopp / sum]) : r.k.exUtdelning ? [[Number(r.k.exUtdelning.slice(5, 7)) - 1, 1]] : [];
      if (!ev.length) { utan += r.perAr; continue; }
      for (const [mm, f] of ev) { const i = months.findIndex((x) => x.m === mm); if (i < 0) continue; months[i].v += r.perAr * f; if (!months[i].n.includes(r.k.sym)) months[i].n.push(r.k.sym); }
    }
    const mmax = Math.max(1, ...months.map((m) => m.v));
    $('#pf-utdtot').textContent = `${sekBig(plan.total)} ${EN ? 'per year' : 'per år'}`;
    $('#pf-utdm').innerHTML = `<div class="p-mb">${months.map((m) => `<div class="p-mbc" title="${esc(m.n.map(ovName).join(', '))}"><span class="num small">${m.v >= 0.5 ? nf(m.v, 0) : ''}</span><i style="height:${(m.v / mmax * 100).toFixed(1)}%"></i><span class="small faint">${esc(bMon(m.m))}</span></div>`).join('')}</div>
      <span class="b-src">${EN ? 'Estimated: the expected dividend per year spread over the months when each company paid in the last 12 months (ex-date month).' : 'Uppskattat: väntad utdelning per år fördelad på de månader varje bolag delade ut de senaste 12 månaderna (månaden för X-dagen).'}${utan >= 0.5 ? ` ${sekBig(utan)} ${EN ? 'has no known month.' : 'saknar känd månad.'}` : ''}</span>`;
    const ev = events(kal, 0, 122);
    $('#pf-kal').innerHTML = ev.length ? '<div class="p-evs">' + ev.map((e) => { const dd = new Date(e.dag + 'T12:00:00'); const p = plan.rows.find((x) => x.k.sym === e.k.sym); const n = daysTo(e.dag);
      const extra = e.typ !== 'rapport' && e.k.utdelningPerAktie ? `${kr(e.k.utdelningPerAktie)} ${cur(e.k.valuta)} ${EN ? 'per share and year' : 'per aktie och år'}${p?.perAr ? ` · ${EN ? 'about' : 'ca'} ${sekBig(p.perAr)} ${EN ? 'for you' : 'för dig'}` : ''}` : e.typ === 'rapport' && e.k.rapportUppskattad ? (EN ? 'Preliminary date' : 'Preliminärt datum') : '';
      return `<a class="b-ev" href="/bolag/${encodeURIComponent(e.k.sym)}?flik=${e.typ === 'rapport' ? 'rapporter' : 'kalender'}" data-link><span class="b-ev-d"><span>${esc(bMon(dd.getMonth()))}</span><b class="num">${dd.getDate()}</b><span class="faint">${n === 0 ? (EN ? 'today' : 'i dag') : n === 1 ? (EN ? 'tomorrow' : 'i morgon') : `${EN ? 'in' : 'om'} ${n} d`}</span></span><span class="grow" style="min-width:0"><b>${esc(ovName(e.k.sym))}</b><span class="small faint" style="display:block">${esc(EVT[e.typ][0])}${extra ? ' · ' + esc(extra) : ''}</span></span><span class="pill ${e.typ === 'rapport' ? 'info' : 'up'}">${e.typ === 'rapport' ? (EN ? 'Report' : 'Rapport') : (EN ? 'Dividend' : 'Utdelning')}</span>${own.has(e.k.sym) ? `<span class="pill outline">${EN ? 'Own' : 'Äger'}</span>` : `<span class="pill outline faint">${EN ? 'Watch' : 'Bevakar'}</span>`}</a>`; }).join('') + '</div>'
      : `<p class="b-note">${EN ? 'No known reports or dividend dates in the next four months.' : 'Inga kända rapporter eller utdelningsdagar de närmaste fyra månaderna.'}</p>`;
    const next = (typs) => ev.find((e) => own.has(e.k.sym) && typs.includes(e.typ));
    const nr = next(['rapport']); const nu = next(['ex', 'utbet']);
    const tot = pd.tot;
    $('#pf-utd').innerHTML = `<div class="p-big"><b class="num">${sekBig(plan.total)}</b><span class="small muted">${EN ? 'per year' : 'per år'}${tot ? ` · ${nf((plan.total / tot) * 100, 1)} % ${EN ? 'of the value' : 'av värdet'}` : ''}</span></div>
      ${plan.rows.filter((r) => r.perAr).map((r) => `<div class="p-rc p-rc3"><span>${esc(ovName(r.k.sym))}</span><span class="n-cb"><i style="width:${(r.perAr / Math.max(1, plan.rows[0].perAr || 1) * 100).toFixed(0)}%;background:var(--up)"></i></span><b class="num">${sekBig(r.perAr)}</b></div>`).join('')}
      <div class="b-kv"><span>${EN ? 'Per month on average' : 'Per månad i snitt'}</span><b class="num">${sekBig(plan.total / 12)}</b></div>
      <div class="b-kv"><span>${EN ? 'Next report' : 'Nästa rapport'}</span><b class="num">${nr ? `${esc(ovName(nr.k.sym))} · ${esc(whenTxt(nr.dag))}` : miss()}</b></div>
      <div class="b-kv"><span>${EN ? 'Next dividend date' : 'Nästa utdelningsdag'}</span><b class="num">${nu ? `${esc(ovName(nu.k.sym))} · ${esc(whenTxt(nu.dag))}` : `<span class="faint">${EN ? 'Not decided' : 'Inte beslutad'}</span>`}</b></div>
      ${plan.utan.length ? `<p class="b-src">${EN ? 'No known dividend' : 'Ingen känd utdelning'}: ${esc(plan.utan.map(ovName).join(', '))}.</p>` : ''}`;
    const kmap = Object.fromEntries(kal.map((k) => [k.sym, k]));
    const hs = pd.hold.slice().sort((a, b) => (b.varde || 0) - (a.varde || 0));
    const dt = (d) => (d ? `<span class="${d < today ? 'faint' : ''}">${esc(bDate(d))}</span>` : '<span class="faint">–</span>');
    $('#pf-kalh').innerHTML = `<div class="p-tbl p-kal" role="table"><div class="p-tr p-th" role="row"><span>${EN ? 'Holding' : 'Innehav'}</span><span class="r">${EN ? 'Report' : 'Rapport'}</span><span class="r">${EN ? 'Ex-date' : 'X-dag'}</span><span class="r p-hide">${EN ? 'Payment' : 'Utbetalning'}</span><span class="r p-hide">${EN ? 'Per share' : 'Per aktie'}</span><span class="r p-hide">${EN ? 'Yield' : 'Direktavk.'}</span><span class="r">${EN ? 'Per year for you' : 'Per år för dig'}</span></div>
      ${hs.map((h) => { const k = kmap[h.sym]; const p = plan.rows.find((x) => x.k.sym === h.sym); return `<a class="p-tr" role="row" href="/bolag/${encodeURIComponent(h.sym)}?flik=kalender" data-link><span class="p-tn">${symFlag(h.sym)}<b>${esc(ovName(h.sym))}</b></span><span class="r num small">${k ? dt(k.rapport) : '–'}${k?.rapportUppskattad && k.rapport >= today ? `<span class="faint" style="display:block">${EN ? 'prelim.' : 'prel.'}</span>` : ''}</span><span class="r num small">${k ? dt(k.exUtdelning) : '–'}</span><span class="r num small p-hide">${k ? dt(k.utbetalning) : '–'}</span><span class="r num small p-hide">${k?.utdelningPerAktie ? `${kr(k.utdelningPerAktie)} ${esc(cur(k.valuta))}` : '<span class="faint">–</span>'}</span><span class="r num small p-hide">${k?.direktavkastning != null ? bPct(k.direktavkastning, 1) : '<span class="faint">–</span>'}</span><span class="r num">${p?.perAr != null ? sekBig(p.perAr) : `<span class="faint small">${EN ? 'none known' : 'ingen känd'}</span>`}</span></a>`; }).join('')}
      <div class="p-tr p-tot" role="row"><span><b>${EN ? 'Total' : 'Summa'}</b></span><span></span><span></span><span class="p-hide"></span><span class="p-hide"></span><span class="p-hide"></span><span class="r num"><b>${sekBig(plan.total)}</b></span></div></div>`;
  };

  /* ---- Export av alla köp ---- */
  const exportCsv = () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; const n = (v) => (v == null ? '' : String(Math.round(v * 10000) / 10000).replace('.', ','));
    const rows = [['Datum', 'Aktie', 'Ticker', 'Typ', 'Belopp', 'Valuta', 'Antal', 'Kurs', 'Kursvaluta', 'Insatt kr', 'Värde nu kr', 'Resultat kr'].map(q).join(';')];
    for (const b of (pd?.buys || port).slice().sort((a, c) => String(a.tid || '').localeCompare(String(c.tid || '')))) rows.push([b.tid ? fmtTid(b.tid) : '', ovName(b.sym), b.sym, 'Köp', n(b.belopp), b.valuta || '', n(b.antal), n(b.kurs), b.kursValuta || '', n(b.insattSek), n(b.varde), n(b.vinst)].map((x, i) => (i >= 4 && i !== 5 && i !== 8 ? x : q(x))).join(';'));
    const blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `min-portfolj-${isoDay(Date.now())}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  /* ---- Händelser ---- */
  const go = (k, focus) => { showTab(k); if (focus) setTimeout(() => { const el = $('#' + focus); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (el.matches('input')) el.focus(); }, 30); };
  $('.main').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ptab]'); if (t) { showTab(t.dataset.ptab); return; }
    const g = e.target.closest('[data-pfgo]'); if (g && !(g.classList.contains('p-stat-btn') && e.target.closest('.b-stat-k'))) { go(g.dataset.pfgo, g.dataset.pffocus); return; }
    const o = e.target.closest('[data-pfopen]'); if (o) { open = open === o.dataset.pfopen ? null : o.dataset.pfopen; draw(); return; }
    const m = e.target.closest('[data-pfmore]'); if (m) { formFor(m.dataset.pfmore, nameOf(m.dataset.pfmore)); go('kop', 'pf-add-card'); return; }
    if (e.target.closest('[data-pfcancel]')) { $('#pf-form').innerHTML = ''; return; }
    if (e.target.closest('[data-pfcsv]')) { exportCsv(); return; }
    const d = e.target.closest('[data-pfdel]'); if (d) { const b = port.find((x) => x.id === d.dataset.pfdel); port = port.filter((x) => x.id !== d.dataset.pfdel); save(); toast('Köpet är borttaget', b ? nameOf(b.sym) : ''); draw(); return; }
    const r = e.target.closest('[data-pfrange]'); if (r) { range = r.dataset.pfrange; document.querySelectorAll('[data-pfrange]').forEach((x) => x.setAttribute('aria-selected', String(x === r))); timeline(); return; }
    if (e.target.closest('[data-pfidx]')) { cmpOn = !cmpOn; $('[data-pfidx]').setAttribute('aria-pressed', String(cmpOn)); timeline(); return; }
    const a = e.target.closest('[data-pfalloc]'); if (a) { alloc = a.dataset.pfalloc; document.querySelectorAll('[data-pfalloc]').forEach((x) => x.setAttribute('aria-selected', String(x === a))); drawAlloc(); return; }
    const sp = e.target.closest('[data-pfsp]'); if (sp) { stressF = Number(sp.dataset.pfsp); document.querySelectorAll('[data-pfsp]').forEach((x) => x.setAttribute('aria-selected', String(x === sp))); drawStress(); return; }
    const ns = e.target.closest('[data-pfnsort]'); if (ns) { nsort = ns.dataset.pfnsort; document.querySelectorAll('[data-pfnsort]').forEach((x) => x.setAttribute('aria-selected', String(x === ns))); drawNews(); return; }
    const nf2 = e.target.closest('[data-pfnf]'); if (nf2) { nfilt = nf2.dataset.pfnf; drawNews(); return; }
  });
  $('.main').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.p-stat-btn')) { e.preventDefault(); go(e.target.dataset.pfgo); } });
  draw();
}

// Tidslinje för pengar: värdet som yta och insatta pengar som streckad linje, med förklaring vid hovring
const holdMeta = (s, st) => ({
  poang: st?.poang ?? null, bransch: st?.fakta?.find((f) => f[0] === 'Bransch')?.[1] || (st?.typ === 'ETF' ? 'Fonder (ETF)' : 'Okänd bransch'),
  land: st?.fakta?.find((f) => f[0] === 'Land')?.[1] || (s.endsWith('.ST') ? 'Sverige' : 'Övriga'), typ: st?.typ, faktorer: st?.faktorer || []
});
// Portföljkollen, riskkollen för helheten och fördelning per bransch och land
function pfInsight(hold, tot, target, aiLink, noDist = false) {
  const sorted = hold.slice().sort((a, b) => (b.varde || 0) - (a.varde || 0));
    const group = (key) => { const m = {}; for (const h of hold) if (h.varde) m[h[key]] = (m[h[key]] || 0) + h.varde; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const br = group('bransch'); const la = group('land');
    const top = sorted.find((h) => h.varde);
    const n = hold.filter((h) => h.varde).length;
    const etfShare = hold.filter((h) => h.typ === 'ETF' || h.typ === 'Fond').reduce((a, h) => a + (h.varde || 0), 0) / (tot || 1);
    const flags = [];
    if (top && tot && top.varde / tot > 0.25 && n > 1) flags.push(['warn', `${ovName(top.sym)} är ${nf((top.varde / tot) * 100, 0)} % av portföljen. Faller den aktien märks det mycket på helheten.`]);
    if (br[0] && tot && br[0][1] / tot > 0.5 && n > 1) flags.push(['warn', `${nf((br[0][1] / tot) * 100, 0)} % ligger i ${br[0][0].toLowerCase()}. Går det dåligt för branschen påverkas en stor del av dina pengar samtidigt.`]);
    if (n < 5 && etfShare < 0.5) flags.push(['warn', `Du har ${n} ${n === 1 ? 'innehav' : 'innehav'}. Med färre än fem bolag kan ett enskilt fall slå hårt. En bred fond är ett sätt många använder för att sprida risken.`]);
    const hog = hold.filter((h) => h.poang != null && h.poang >= 7 && h.varde).reduce((a, h) => a + h.varde, 0);
    if (tot && hog / tot > 0.3) flags.push(['warn', `${nf((hog / tot) * 100, 0)} % av pengarna ligger i aktier med hög riskkoll (7 eller mer).`]);
    const forlust = hold.filter((h) => h.vinst != null && h.insatt && h.vinst / h.insatt < -0.3);
    if (forlust.length) flags.push(['info', `${forlust.map((h) => ovName(h.sym)).join(', ')} har gått ner mer än 30 % sedan du köpte. Titta gärna på bolagssidan vad som hänt innan du bestämmer dig.`]);
    if (la[0] && tot && la[0][1] / tot > 0.9 && n >= 3) flags.push(['info', `Nästan allt ligger i ${la[0][0]}. Det är vanligt, men gör dig beroende av ett lands ekonomi och valuta.`]);
    if (!flags.length) flags.push(['ok', 'Bra spridning: inget enskilt bolag eller bransch dominerar portföljen.']);
    // Vilka riskdelar som väger tyngst i hela portföljen
    const delar = {};
    for (const h of hold) if (h.varde && tot) for (const f of h.faktorer) { const d = (delar[f[0]] = delar[f[0]] || { v: 0, w: 0 }); d.v += f[1] * h.varde; d.w += h.varde; }
    const delRows = Object.entries(delar).map(([k, d]) => [k, d.v / d.w]).sort((a, b) => b[1] - a[1]);
    const dist = (title, list) => `<section class="card co-section"><span class="label-up">${title}</span><div class="dist">${list.slice(0, 7).map(([k, v]) => `<div class="dist-row"><span>${esc(k)}</span>${bar((v / tot) * 100)}<span class="num small" style="width:44px;text-align:right">${nf((v / tot) * 100, 0)} %</span></div>`).join('')}</div></section>`;
  $(target).innerHTML = `
      <section class="card co-section"><span class="label-up">Portföljkollen</span><ul class="flags">${flags.map(([t, s]) => `<li class="flag ${t}">${svg(t === 'ok' ? 'check' : 'info', 16)}<span>${esc(s)}</span></li>`).join('')}</ul>
</section>
      ${delRows.length ? `<section class="card co-section"><span class="label-up">Riskkollen för hela portföljen</span>
        <p class="small muted" style="margin:0">Varje del vägd efter hur mycket pengar du har i bolagen. 1 är låg risk och 3 hög.</p>
        <div class="dist">${delRows.map(([k, v]) => `<div class="dist-row"><span>${esc(k)}${tip(k)}</span>${bar(((v - 1) / 2) * 100, v >= 2.4 ? 'hi' : v >= 1.7 ? 'mid' : 'lo')}<span class="small" style="width:56px;text-align:right">${v >= 2.4 ? 'Hög' : v >= 1.7 ? 'Medel' : 'Låg'}</span></div>`).join('')}</div></section>` : ''}
      ${noDist ? '' : dist('Fördelning per bransch', br)}
      ${noDist ? '' : dist('Fördelning per land', la)}`;
  return { br };
}

function drawMoneyChart(box, V, I, o = {}) {
  const inL = o.inLabel || 'Insatt';
  const W = 1000; const H = 300; const PAD = 10;
  const C = o.cmp?.length > 1 ? o.cmp : null;
  const all = [...V, ...I, ...(C || [])]; const t0 = V[0][0]; const t1 = V[V.length - 1][0];
  let lo = Math.min(...all.map((p) => p[1])); let hi = Math.max(...all.map((p) => p[1]));
  const pad = (hi - lo) * 0.1 || hi * 0.05 || 1; lo = Math.max(0, lo - pad); hi += pad;
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W; const Y = (v) => PAD + (1 - (v - lo) / (hi - lo)) * (H - PAD * 2);
  const path = (pts) => pts.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const last = V[V.length - 1][1]; const lastI = I[I.length - 1][1]; const res = last - lastI;
  const startV = V[0][1]; const change = last - startV - (lastI - I[0][1]);
  const col = res >= 0 ? 'var(--up)' : 'var(--down)';
  const peak = V.reduce((a, p) => (p[1] > a[1] ? p : a), V[0]); const low = V.reduce((a, p) => (p[1] < a[1] ? p : a), V[0]);
  box.innerHTML = `
    <div class="chart-head"><span class="chart-key"><i style="background:${col}"></i>Värde <b class="num">${sekBig(last)}</b></span><span class="chart-key"><i class="dash"></i>${esc(inL)} <b class="num">${sekBig(lastI)}</b></span>${C ? `<span class="chart-key"><i class="cmp"></i>${esc(o.cmpLabel || 'Jämförelse')} <b class="num">${sekBig(C[C.length - 1][1])}</b></span>` : ''}<span class="chart-key">Utveckling i perioden <b class="num" style="color:var(--${tone(change)})">${change >= 0 ? '+' : '−'}${sekBig(Math.abs(change))}</b></span><span class="small muted" style="margin-left:auto">${esc(fmtDag(t0))} – ${esc(fmtDag(t1))}</span></div>
    <div class="chart-plot">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Portföljens värde över tid">
        <defs><linearGradient id="pfg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.18"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
        <path d="${path(V)}L${W},${H}L0,${H}Z" fill="url(#pfg)"/>
        <path d="${path(I)}" fill="none" stroke="var(--faint)" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>
        ${C ? `<path d="${path(C)}" fill="none" stroke="var(--b-ma200)" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>` : ''}
        <path class="chart-line" d="${path(V)}" fill="none" stroke="${col}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      </svg>
      <span class="chart-y top num">${esc(sekBig(hi - pad))}</span><span class="chart-y bottom num">${esc(sekBig(Math.max(0, lo + pad)))}</span>
      <span class="chart-cross" hidden></span><span class="chart-dot" hidden style="background:${col}"></span>
      <div class="chart-tip" hidden></div>
    </div>
    <div class="pf-tl-facts"><span class="small muted">Högst: <b class="num">${sekBig(peak[1])}</b> ${esc(fmtDag(peak[0]))}</span><span class="small muted">Lägst: <b class="num">${sekBig(low[1])}</b> ${esc(fmtDag(low[0]))}</span><span class="small faint">${esc(o.note || '')}</span></div>`;
  const plot = box.querySelector('.chart-plot'); const tipEl = box.querySelector('.chart-tip'); const cross = box.querySelector('.chart-cross'); const dot = box.querySelector('.chart-dot');
  let frame = 0; let lastX = 0;
  const move = () => {
    frame = 0; const r = plot.getBoundingClientRect(); const t = t0 + Math.min(1, Math.max(0, (lastX - r.left) / r.width)) * (t1 - t0);
    let i = 0; for (let j = 0; j < V.length; j++) if (Math.abs(V[j][0] - t) < Math.abs(V[i][0] - t)) i = j;
    const [tt, v] = V[i]; const inv = I[Math.min(i, I.length - 1)][1]; const px = (X(tt) / W) * r.width;
    cross.hidden = false; cross.style.transform = `translateX(${px}px)`;
    dot.hidden = false; dot.style.transform = `translate(${px}px, ${(Y(v) / H) * r.height}px)`;
    tipEl.hidden = false;
    tipEl.innerHTML = `<span class="small muted">${esc(fmtDag(tt))}</span><b class="num">Värde ${esc(sekBig(v))}</b><span class="small">${esc(inL)} ${esc(sekBig(inv))}</span><span class="small" style="color:${v - inv >= 0 ? '#8FD3A8' : '#F4A79D'}">${v - inv >= 0 ? '+' : '−'}${esc(sekBig(Math.abs(v - inv)))} (${pct(inv ? ((v - inv) / inv) * 100 : 0, 1)})</span>${C ? `<span class="small">${esc(o.cmpLabel || '')} ${esc(sekBig(C[Math.min(i, C.length - 1)][1]))}</span>` : ''}`;
    const tw = tipEl.offsetWidth; tipEl.style.transform = `translateX(${Math.min(r.width - tw, Math.max(0, px - tw / 2))}px)`;
  };
  plot.addEventListener('pointermove', (e) => { lastX = e.clientX; if (!frame) frame = requestAnimationFrame(move); });
  plot.addEventListener('pointerleave', () => { tipEl.hidden = true; cross.hidden = true; dot.hidden = true; });
}

// Övningsportföljen är borttagen. Sparad data finns kvar på kontot och tas inte bort.
const OKEY = 'mk-ova';

// Gamla sparade AI-konversationer tas bort från webbläsaren, chatten finns inte längre
try { for (const k of Object.keys(localStorage)) if (k.startsWith('mk-chattar-') || k === 'mk-chatt') localStorage.removeItem(k); sessionStorage.removeItem('mk-chatt'); sessionStorage.removeItem('mk-pf-sammanfattning'); } catch { /* privat läge */ }

/* ================= Konto (Supabase Auth via REST, utan extra bibliotek) ================= */
// Bevakning, larm och namn sparas i kontots användardata. Ingen databastabell behövs.
const ACC = { cfg: undefined, ai: false, session: readLS('mk-session', null), user: null };
const fullName = () => String(ACC.user?.user_metadata?.full_name || '').trim();
const firstName = () => fullName().split(/\s+/)[0] || '';
// Hela sidan kräver inloggning när Supabase är påslaget
const locked = () => !!ACC.cfg && !ACC.user;
async function accCfg() {
  if (ACC.cfg === undefined) {
    // Inställningarna ändras nästan aldrig. Senast kända används direkt och hämtas om i bakgrunden, så att sidan inte väntar på nätet.
    const set = (c) => { ACC.cfg = c?.supabase || false; ACC.ai = !!c?.ai; ACC.googleId = c?.google || null; };
    const old = readLS('mk-cfg', null);
    const fresh = api('/api/config', 5 * 60e3).then((c) => { if (c && !c.error) { writeLS('mk-cfg', c); set(c); } return c; });
    if (old && typeof old === 'object') set(old); else set(await fresh);
  }
  return ACC.cfg;
}
// Vilka inloggningssätt som är påslagna i Supabase. Google-knappen visas bara när Google är påslaget.
let PROVIDERS = null;
async function authProviders() {
  if (PROVIDERS) return PROVIDERS;
  const c = await accCfg(); if (!c) return {};
  try { const r = await fetch(c.url + '/auth/v1/settings', { headers: { apikey: c.anon } }); const j = await r.json(); PROVIDERS = j?.external || {}; } catch { PROVIDERS = {}; }
  return PROVIDERS;
}
async function googleLogin() {
  const c = await accCfg(); if (!c) return;
  writeLS('mk-oauth', 'google');
  location.href = `${c.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + '/konto')}`;
}
// Googles egen knapp (Google Identity Services). Rutan öppnas på finanskollen.live och inte på Supabase-adressen.
// Fungerar inte skriptet faller vi tillbaka på vanlig inloggning via Supabase.
let GIS = null;
function loadGis() {
  if (GIS) return GIS;
  GIS = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = () => (window.google?.accounts?.id ? ok(window.google.accounts.id) : no(new Error('gis'))); sc.onerror = () => { GIS = null; no(new Error('gis')); }; document.head.append(sc); });
  return GIS;
}
const sha256hex = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function mountGoogleButton(slot, mode, onMsg) {
  if (!ACC.googleId || !slot) return false;
  try {
    const gid = await loadGis(); if (!slot.isConnected) return true;
    const raw = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    gid.initialize({
      client_id: ACC.googleId, nonce: await sha256hex(raw), ux_mode: 'popup', use_fedcm_for_button: true,
      callback: async (resp) => {
        onMsg('Loggar in …');
        try {
          const j = await auth('/token?grant_type=id_token', { provider: 'google', id_token: resp.credential, nonce: raw });
          setSession(j); ACC.user = j.user; await loadCloud();
          toast(`Välkommen${firstName() ? ', ' + firstName() : ''}!`, 'Du är inloggad med Google.'); goAfterLogin();
        } catch (err) { onMsg(authErr(err)); }
      }
    });
    slot.innerHTML = '';
    gid.renderButton(slot, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: mode === 'signup' ? 'signup_with' : 'signin_with', locale: EN ? 'en' : 'sv', width: Math.min(400, Math.max(220, Math.round(slot.getBoundingClientRect().width) || 320)) });
    return true;
  } catch { return false; }
}
const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.2C1 16.4 0 20.1 0 24s1 7.6 2.6 10.9l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
async function auth(path, body, method = 'POST', tok) {
  const c = await accCfg();
  if (!c) throw Object.assign(new Error('Inloggning är inte påslagen'), { code: 'off' });
  const res = await fetch(c.url + '/auth/v1' + path, {
    // Publika nycklar (sb_publishable_…) skickas bara som apikey. Inloggade anrop får dessutom sin egen token.
    method, headers: { apikey: c.anon, 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : c.anon.startsWith('eyJ') ? { authorization: 'Bearer ' + c.anon } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(j.msg || j.error_description || j.message || 'Något gick fel'), { code: j.error_code || j.code || j.error, status: res.status });
  return j;
}
function setSession(j) {
  ACC.session = j?.access_token ? { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 } : null;
  writeLS('mk-session', ACC.session);
  if (j?.user) { ACC.user = j.user; writeLS('mk-user', j.user); }
  if (!ACC.session) { ACC.user = null; writeLS('mk-user', null); }
}
let REFRESHING = null;
async function token() {
  const s = ACC.session; if (!s) return null;
  if (Date.now() < s.exp - 60e3) return s.access;
  // Ett förnyande åt gången. Bara ett nej från inloggningen loggar ut, inte ett nätverksfel.
  if (!REFRESHING) REFRESHING = auth('/token?grant_type=refresh_token', { refresh_token: s.refresh })
    .then((j) => { setSession(j); return j.access_token; })
    .catch((e) => { if (e?.status >= 400 && e?.status < 500) setSession(null); return null; })
    .finally(() => { REFRESHING = null; });
  return REFRESHING;
}
/* ---- Användardata: tabellen anvandardata i Supabase, med kontots metadata som reserv ---- */
// TABLE: true när tabellen finns, false när den saknas (då sparas allt i kontots metadata som förut).
ACC.table = null; ACC.veckobrev = false;
async function rest(path, { method = 'GET', body, prefer } = {}) {
  const c = await accCfg(); const t = await token(); if (!c || !t) throw Object.assign(new Error('ej inloggad'), { status: 401 });
  const res = await fetch(c.url + '/rest/v1/' + path, { method, headers: { apikey: c.anon, authorization: 'Bearer ' + t, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const txt = await res.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { /* tomt svar */ }
  if (!res.ok) throw Object.assign(new Error(j?.message || 'REST ' + res.status), { status: res.status, code: j?.code });
  return j;
}
const tableMissing = (e) => e?.status === 404 || e?.code === 'PGRST205' || e?.code === '42P01' || e?.code === 'PGRST106';
// Kontot är facit. Första gången på en enhet slås den lokala listan ihop med kontots.
async function loadCloud() {
  let d = null; let migrate = false;
  try {
    const rows = await rest(`anvandardata?select=data,veckobrev&user_id=eq.${encodeURIComponent(ACC.user.id)}`);
    ACC.table = true;
    if (rows?.length) { d = rows[0].data || {}; ACC.veckobrev = !!rows[0].veckobrev; } else migrate = true;
  } catch (e) { ACC.table = tableMissing(e) ? false : ACC.table; }
  if (!d) d = ACC.user?.user_metadata || {};
  applyCloud(d);
  if (!migrate && DIRTY.size) saveNow().catch(() => {});
  // Flytta data från metadata till tabellen en gång, och gör metadata liten igen
  if (migrate) { for (const f of Object.values(FIELD)) DIRTY.add(f); await saveNow().catch(() => {}); const t = await token(); if (t) auth('/user', { data: { bevakning: null, larm: null, portfolj: null, ova: null, namn: null } }, 'PUT', t).then((u) => { ACC.user = u; }).catch(() => {}); }
}
// Tema och språk följer kontot mellan enheter
function syncLook() {
  const pr = getProfil();
  if (['dark', 'light', 'auto'].includes(pr.tema) && readLS('mk-theme', 'dark') !== pr.tema) { try { localStorage.setItem('mk-theme', JSON.stringify(pr.tema)); } catch { /* privat läge */ } if (typeof applyTheme === 'function') applyTheme(); }
  if (['sv', 'en'].includes(pr.sprak) && pr.sprak !== LANG) { try { localStorage.setItem('mk-lang', pr.sprak); } catch { /* privat läge */ } setTimeout(() => location.reload(), 50); }
}
function applyCloud(d) {
  const skip = (f) => DIRTY.has(f); // en ändring här som inte hunnit sparas vinner
  const cloud = skip('bevakning') ? null : Array.isArray(d.bevakning) ? d.bevakning.filter((x) => typeof x === 'string') : null;
  const first = readLS('mk-sync-user', null) !== ACC.user.id;
  SYNCING = true;
  try {
    if (d.namn && typeof d.namn === 'object') writeLS(NKEY, { ...d.namn, ...readLS(NKEY, {}) });
    // Bara aktier man själv har lagt till slås ihop, inte startlistan med exempel
    const own = readLS(WKEY, null);
    if (cloud) writeLS(WKEY, first && Array.isArray(own) ? [...new Set([...cloud, ...own])].slice(0, 60) : cloud);
    if (!skip('larm') && d.larm && typeof d.larm === 'object') writeLS(LKEY, first ? { ...d.larm, ...getLarm() } : d.larm);
    if (!skip('koll') && d.koll && typeof d.koll === 'object') writeLS(KKEY, d.koll);
    if (!skip('profil') && d.profil && typeof d.profil === 'object') writeLS(PRKEY, first ? { ...d.profil, ...getProfil() } : d.profil);
    syncLook();
    for (const [k, f] of [['mk-anteckningar', 'anteckningar'], ['mk-ritningar', 'ritningar']]) if (!skip(f) && d[f] && typeof d[f] === 'object') writeLS(k, first ? { ...d[f], ...readLS(k, {}) } : d[f]);
    if (first && getPort().some((b) => b.demo)) writeLS(PKEY, getPort().filter((b) => !b.demo));
    if (!skip('portfolj') && Array.isArray(d.portfolj)) {
      const own = getPort();
      if (!first || !own.length) writeLS(PKEY, d.portfolj);
      else { const ids = new Set(d.portfolj.map((b) => b.id)); const extra = own.filter((b) => !ids.has(b.id));
        writeLS(PKEY, [...d.portfolj, ...extra]); if (extra.length) DIRTY.add('portfolj'); }
    } else if (first && getPort().length) DIRTY.add('portfolj');
    if (!skip('ova') && d.ova && typeof d.ova.kassa === 'number' && (!first || !readLS(OKEY, null))) {
      // Behåll en längre lokal historik om den hör till samma övningsportfölj
      const loc = readLS(OKEY, null);
      const keep = loc && loc.start === d.ova.start && (loc.historik || []).length > (d.ova.historik || []).length && loc.historik[loc.historik.length - 1]?.t === d.ova.historik?.[d.ova.historik.length - 1]?.t;
      writeLS(OKEY, keep ? { ...d.ova, historik: loc.historik } : d.ova);
    }
  } finally { SYNCING = false; }
  for (const f of Object.values(FIELD)) if (!skip(f) && d[f] !== undefined) SNAP[f] = clone(d[f]);
  writeLS('mk-sync-user', ACC.user.id); applyProfil();
  if (first || (!cloud && !skip('bevakning'))) { for (const f of Object.values(FIELD)) DIRTY.add(f); saveCloud(); }
  ACC.loadedAt = Date.now();
}
let saveTimer;
const cloudData = () => {
  const watch = getWatch(); const port = getPort().filter((b) => !b.demo); const ova = readLS(OKEY, null);
  const syms = [...new Set([...watch, ...port.map((x) => x.sym), ...Object.keys(ova?.innehav || {})])];
  // Tabellen rymmer hela historiken. Kontots metadata hålls liten, därför bara de senaste 40 affärerna där.
  const hist = (ova?.historik || []).slice(ACC.table ? -1000 : -40);
  return { bevakning: watch, larm: getLarm(), koll: readLS(KKEY, {}), profil: getProfil(), anteckningar: readLS('mk-anteckningar', {}), ritningar: readLS('mk-ritningar', {}), portfolj: port, ...(ova ? { ova: { ...ova, historik: hist } } : {}), namn: Object.fromEntries(syms.map((x) => [x, nameOf(x)])) };
};
async function saveNow() {
  if (!ACC.user) return;
  const fields = [...DIRTY]; if (!fields.length) return;
  const local = cloudData();
  let base = null;
  if (ACC.table) { const rows = await rest(`anvandardata?select=data&user_id=eq.${encodeURIComponent(ACC.user.id)}`); base = rows?.[0]?.data || null; }
  else { const t = await token(); if (!t) return; base = (await auth('/user', null, 'GET', t))?.user_metadata || null; }
  // Saknas data i kontot sparas allt. Annars bara de delar som ändrats här, resten lämnas som det är.
  const data = base ? { ...base } : { ...local };
  if (base) for (const f of fields) { const v = mergeField(f, base[f], local[f], SNAP[f]); if (v !== undefined) data[f] = v; else delete data[f]; }
  data.namn = { ...(base?.namn || {}), ...local.namn };
  if (ACC.table) await rest('anvandardata?on_conflict=user_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: ACC.user.id, data, uppdaterad: new Date().toISOString() } });
  else { const t = await token(); if (!t) return; ACC.user = await auth('/user', { data }, 'PUT', t); }
  for (const f of fields) DIRTY.delete(f);
  // Visa det som andra flikar eller enheter sparat under tiden, ihopslaget med det man ändrat här
  applyCloud(data);
}
function saveCloud() {
  if (!ACC.user) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; saveNow().catch((e) => console.warn('Kunde inte spara till kontot', e.message)); }, 500);
}
// Spara direkt om man lämnar sidan, och hämta det senaste från kontot när man kommer tillbaka
document.addEventListener('visibilitychange', () => {
  if (!ACC.user) return;
  if (document.visibilityState === 'hidden') { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; saveNow().catch(() => {}); } return; }
  if (Date.now() - (ACC.loadedAt || 0) < 30e3 || DIRTY.size) return;
  const before = JSON.stringify([getWatch(), getPort()]);
  loadCloud().then(() => { if (JSON.stringify([getWatch(), getPort()]) !== before) render(); }).catch(() => {});
});
async function setVeckobrev(on) {
  if (!ACC.table) throw new Error('tabell saknas');
  const rows = await rest(`anvandardata?user_id=eq.${encodeURIComponent(ACC.user.id)}`, { method: 'PATCH', prefer: 'return=representation', body: { veckobrev: on, uppdaterad: new Date().toISOString() } });
  if (!rows?.length) await rest('anvandardata?on_conflict=user_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: ACC.user.id, data: cloudData(), veckobrev: on, uppdaterad: new Date().toISOString() } });
  ACC.veckobrev = on;
}
async function bootAccount() {
  // Länkar från bekräftelse- och återställningsmejl kommer tillbaka med inloggningen i adressens #-del
  const h = new URLSearchParams(location.hash.slice(1));
  let recovery = false;
  if (h.get('access_token')) {
    setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: h.get('expires_in') });
    recovery = h.get('type') === 'recovery';
    ACC.fromLink = !recovery;
    ACC.viaGoogle = readLS('mk-oauth', null) === 'google';
    history.replaceState(null, '', location.pathname + location.search);
  }
  try { localStorage.removeItem('mk-oauth'); } catch { /* privat läge */ }
  if (h.get('error_description')) { toast('Länken fungerade inte', h.get('error_description').replace(/\+/g, ' ')); history.replaceState(null, '', location.pathname + location.search); }
  if (!(await accCfg()) || !ACC.session) { writeLS('mk-user', null); return; }
  const check = async () => {
    const t = await token(); if (!t) { ACC.user = null; writeLS('mk-user', null); return false; }
    try { ACC.user = await auth('/user', null, 'GET', t); writeLS('mk-user', ACC.user); } catch (e) { if (e?.status === 401 || e?.status === 403) { setSession(null); writeLS('mk-user', null); return false; } return !!ACC.user; }
    await loadCloud();
    return true;
  };
  // Har man varit inloggad här förut visas sidan direkt med det som redan finns sparat i webbläsaren.
  // Inloggningen och molndatan kontrolleras samtidigt i bakgrunden, och sidan ritas bara om ifall något ändrades.
  const known = readLS('mk-user', null);
  if (known?.id && !ACC.fromLink && !recovery) {
    ACC.user = known;
    const snap = () => [WKEY, PKEY, LKEY, KKEY, NKEY].map((k) => { try { return localStorage.getItem(k); } catch { return ''; } }).join('|');
    const before = snap();
    check().then((ok) => { if (!ok || snap() !== before) render(); }).catch(() => {});
    return;
  }
  await check();
  if (recovery) { history.replaceState(null, '', '/konto?nytt=1'); }
}

const AUTH_ERR = {
  invalid_credentials: 'Fel e-post eller lösenord.',
  email_not_confirmed: 'Du behöver bekräfta din e-post först. Klicka på länken i mejlet vi skickade.',
  user_already_exists: 'Det finns redan ett konto med den e-posten. Logga in i stället.',
  email_exists: 'Det finns redan ett konto med den e-posten. Logga in i stället.',
  weak_password: 'Lösenordet är för svagt. Använd minst 8 tecken.',
  over_email_send_rate_limit: 'För många mejl på kort tid. Vänta en stund och prova igen.',
  over_request_rate_limit: 'För många försök. Vänta en minut och prova igen.',
  validation_failed: 'Kontrollera e-postadressen.',
  same_password: 'Det nya lösenordet måste skilja sig från det gamla.'
};
// Efter inloggning: tillbaka till sidan man försökte öppna, annars översikten
function goAfterLogin() {
  let to = readLS('mk-efter-login', '/oversikt');
  try { localStorage.removeItem('mk-efter-login'); } catch { /* privat läge */ }
  if (typeof to !== 'string' || !to.startsWith('/') || to.startsWith('//') || to.startsWith('/konto') || to.startsWith('/valkommen') || to === '/') to = '/oversikt';
  navigate(to);
}
const authErr = (e) => AUTH_ERR[e?.code] || (e?.status === 400 ? 'Kontrollera uppgifterna och prova igen.' : 'Det gick inte att nå inloggningen just nu.');

const PR_TABS = [['notiser', 'Notiser', 'Notifications'], ['utseende', 'Utseende', 'Appearance'], ['konto', 'Konto', 'Account'], ['uppgifter', 'Mina uppgifter', 'My data']];
const PR_FARG = ['#FF7A33', '#4CC38A', '#5B8DEF', '#B48CF2', '#F2C14E', '#E8EAED'];
const prColor = () => (PR_FARG.includes(getProfil().farg) ? getProfil().farg : PR_FARG[0]);
function applyProfil() { document.documentElement.style.setProperty('--av-c', prColor()); }
applyProfil();

// Konto: byta e-post och lösenord. Båda kräver nuvarande lösenord (eller en länk till e-posten för den som loggar in med Google).
const hasPassword = () => (ACC.user?.app_metadata?.providers || [ACC.user?.app_metadata?.provider]).includes('email');
const viaGoogle = () => (ACC.user?.app_metadata?.providers || [ACC.user?.app_metadata?.provider]).includes('google');
function prAccountHTML() {
  const pw = hasPassword(); const pending = ACC.user?.new_email;
  const cur = (id) => pw ? `<label class="field"><span>${EN ? 'Current password' : 'Nuvarande lösenord'}</span><input name="cur" type="password" autocomplete="current-password" required id="${id}"></label>` : '';
  return `<div class="pr-acc">
    <div class="b-kv"><span>${EN ? 'Email' : 'E-post'}</span><b class="pr-em">${esc(ACC.user.email || '')}</b></div>
    ${pending ? `<p class="small pr-pend">${EN ? 'Waiting for confirmation of' : 'Väntar på bekräftelse av'} <b>${esc(pending)}</b>. ${EN ? 'Click the link in the email to finish.' : 'Klicka på länken i mejlet för att slutföra bytet.'}</p>` : ''}
    <div class="b-kv"><span>${EN ? 'Logs in with' : 'Loggar in med'}</span><b>${[pw ? (EN ? 'Email and password' : 'E-post och lösenord') : '', viaGoogle() ? 'Google' : ''].filter(Boolean).join(EN ? ' and ' : ' och ') || '–'}</b></div>
    <details class="pr-chg"><summary>${EN ? 'Change email' : 'Byt e-post'}</summary>
      ${pw || !viaGoogle() ? `<form class="stack pr-f" data-chgmail novalidate>
        <label class="field"><span>${EN ? 'New email' : 'Ny e-post'}</span><input name="mail" type="email" autocomplete="email" required></label>
        ${cur('pr-cur1')}
        <div class="pr-fa"><button class="btn small" type="submit">${EN ? 'Send confirmation' : 'Skicka bekräftelse'}</button><span class="small muted" role="status" data-msg></span></div>
        <p class="small muted" style="margin:0">${EN ? 'We send a link to the new address. The email changes only when you click it.' : 'Vi skickar en länk till den nya adressen. E-posten byts först när du klickat på länken.'}</p>
      </form>` : `<p class="small muted" style="margin:0">${EN ? 'You log in with Google. Your email follows your Google account and is changed there.' : 'Du loggar in med Google. Din e-post följer ditt Google-konto och ändras där.'}</p>`}
    </details>
    <details class="pr-chg"><summary>${pw ? (EN ? 'Change password' : 'Byt lösenord') : (EN ? 'Create a password' : 'Skapa lösenord')}</summary>
      ${pw ? `<form class="stack pr-f" data-chgpass novalidate>
        ${cur('pr-cur2')}
        <label class="field"><span>${EN ? 'New password, at least 8 characters' : 'Nytt lösenord, minst 8 tecken'}</span><input name="p1" type="password" autocomplete="new-password" minlength="8" required></label>
        <label class="field"><span>${EN ? 'Repeat the new password' : 'Upprepa nya lösenordet'}</span><input name="p2" type="password" autocomplete="new-password" minlength="8" required></label>
        <div class="pr-fa"><button class="btn small" type="submit">${EN ? 'Save password' : 'Spara lösenord'}</button><span class="small muted" role="status" data-msg></span></div>
        <button type="button" class="linkbtn small" data-prforgot>${EN ? 'Forgot your current password?' : 'Glömt ditt nuvarande lösenord?'}</button>
      </form>` : `<div class="stack pr-f"><p class="small muted" style="margin:0">${EN ? 'You log in with Google. Want to be able to log in with email and password too? We send a link to your email where you choose a password.' : 'Du loggar in med Google. Vill du även kunna logga in med e-post och lösenord? Vi skickar en länk till din e-post där du väljer ett lösenord.'}</p><div class="pr-fa"><button class="btn small" type="button" data-prforgot>${EN ? 'Send link' : 'Skicka länk'}</button><span class="small muted" role="status" data-msg></span></div></div>`}
    </details>
  </div>`;
}
const authMsg = (e) => {
  const c = String(e?.code || ''); const m = String(e?.message || '');
  if (c === 'invalid_credentials' || /invalid login/i.test(m)) return EN ? 'The current password is wrong.' : 'Nuvarande lösenordet stämmer inte.';
  if (c === 'same_password' || /different from the old/i.test(m)) return EN ? 'The new password must differ from the old one.' : 'Det nya lösenordet måste skilja sig från det gamla.';
  if (c === 'weak_password' || /weak|at least/i.test(m)) return EN ? 'The password is too weak. Use at least 8 characters, mixing letters and digits.' : 'Lösenordet är för svagt. Använd minst 8 tecken och blanda bokstäver och siffror.';
  if (c === 'email_exists' || /already been registered|already registered/i.test(m)) return EN ? 'That email already belongs to another account.' : 'Den e-posten används redan av ett annat konto.';
  if (c === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(m)) return EN ? 'Check the email address.' : 'Kontrollera e-postadressen.';
  if (c === 'reauthentication_needed' || /reauthenticat/i.test(m)) return EN ? 'For security, log out and in again, then try once more.' : 'Av säkerhetsskäl behöver du logga ut och in igen och sedan försöka på nytt.';
  if (c === 'over_request_rate_limit' || c === 'over_email_send_rate_limit' || e?.status === 429) return EN ? 'Too many attempts. Wait a few minutes and try again.' : 'För många försök. Vänta några minuter och försök igen.';
  return EN ? 'Something went wrong. Try again in a while.' : 'Något gick fel. Försök igen om en stund.';
};
// Kontrollera nuvarande lösenord genom att logga in på nytt (ger samtidigt en färsk session)
async function verifyPassword(pass) { const j = await auth('/token?grant_type=password', { email: ACC.user.email, password: pass }); setSession(j); return j; }
function bindPrAccount(box) {
  const busy = (f, on) => { const b = f.querySelector('button[type=submit], [data-prforgot].btn'); if (b) b.disabled = on; };
  box.querySelector('[data-chgmail]')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; const msg = f.querySelector('[data-msg]'); const fd = new FormData(f);
    const mail = String(fd.get('mail') || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { msg.textContent = EN ? 'Check the email address.' : 'Kontrollera e-postadressen.'; return; }
    if (mail === String(ACC.user.email || '').toLowerCase()) { msg.textContent = EN ? 'That is already your email.' : 'Det är redan din e-post.'; return; }
    busy(f, true); msg.textContent = EN ? 'Checking …' : 'Kontrollerar …';
    try {
      if (hasPassword()) await verifyPassword(String(fd.get('cur') || ''));
      ACC.user = await auth('/user?redirect_to=' + encodeURIComponent(location.origin + '/konto?flik=konto'), { email: mail }, 'PUT', await token()); writeLS('mk-user', ACC.user);
      f.reset(); msg.textContent = '';
      const d = f.closest('.pr-chg'); d.insertAdjacentHTML('beforeend', `<p class="small pr-ok" role="status">${EN ? `Done. We sent a confirmation link to ${esc(mail)}. Your email changes when you click it. If you get an email at your current address as well, confirm there too.` : `Klart! Vi har skickat en bekräftelselänk till ${esc(mail)}. E-posten byts när du klickar på den. Får du ett mejl till din nuvarande adress också, bekräfta där med.`}</p>`);
    } catch (err) { msg.textContent = authMsg(err); }
    busy(f, false);
  });
  box.querySelector('[data-chgpass]')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; const msg = f.querySelector('[data-msg]'); const fd = new FormData(f);
    const p1 = String(fd.get('p1') || ''), p2 = String(fd.get('p2') || '');
    if (p1.length < 8) { msg.textContent = EN ? 'The new password needs at least 8 characters.' : 'Nya lösenordet behöver minst 8 tecken.'; return; }
    if (p1 !== p2) { msg.textContent = EN ? 'The new passwords are not the same.' : 'De nya lösenorden är inte likadana.'; return; }
    busy(f, true); msg.textContent = EN ? 'Checking …' : 'Kontrollerar …';
    try { await verifyPassword(String(fd.get('cur') || '')); await auth('/user', { password: p1 }, 'PUT', await token()); f.reset(); msg.textContent = EN ? 'Your password is changed.' : 'Lösenordet är bytt.'; toast(EN ? 'Password changed' : 'Lösenordet är bytt', ''); }
    catch (err) { msg.textContent = authMsg(err); }
    busy(f, false);
  });
  box.querySelectorAll('[data-prforgot]').forEach((b) => b.addEventListener('click', async () => {
    const msg = b.closest('.pr-f')?.querySelector('[data-msg]') || b; b.disabled = true;
    try { await auth('/recover?redirect_to=' + encodeURIComponent(location.origin + '/konto'), { email: ACC.user.email }); const t = EN ? `We sent a link to ${ACC.user.email}.` : `Vi har skickat en länk till ${ACC.user.email}.`; if (msg !== b) msg.textContent = t; else toast(t, ''); }
    catch (err) { if (msg !== b) msg.textContent = authMsg(err); else toast(authMsg(err), ''); }
    b.disabled = false;
  }));
}

function viewKonto() {
  if (locked()) {
    return `<div class="auth-wrap">
      <div class="auth-top"><a class="auth-brand" href="/" data-link aria-label="Finanskollen"><span class="brand-word" aria-hidden="true">FINANSKOLLEN<span>.</span></span></a>${langSwitch()}</div>
      <div class="auth-intro"><h1 class="title" style="font-size:clamp(30px,5vw,42px)">Börsen på enkel svenska</h1>
        <p class="muted" style="margin:0;font-size:16px">Skapa ett gratis konto för att bevaka aktier, få prislarm, följa din portfölj och öva med låtsaspengar. Riskkollen, nyheterna och alla aktier kan du se utan konto.</p></div>
      <div id="konto" class="auth-card">${loading('Hämtar …')}</div>
      <p class="small faint" style="margin:0;text-align:center">Ingen investeringsrådgivning. Data från Yahoo Finance, Finnhub och Finansinspektionen.</p>
      <p class="small" style="margin:0;text-align:center"><a href="/" data-link>← Till startsidan</a> · <a href="/om" data-link>Om oss</a> · <a href="/integritet" data-link>Så hanterar vi dina uppgifter</a> · <a href="/ordlista" data-link>Ordlista</a></p>
    </div>`;
  }
  return `
  ${topbar([['Översikt', '/oversikt'], [ACC.user ? 'Mitt konto' : 'Logga in', '/konto']])}
  <div class="stack" style="gap:6px">
    ${ACC.user ? '' : '<span class="eyebrow">Spara din bevakning och dina prislarm på alla enheter</span>'}
    <h1 class="title">${ACC.user ? (EN ? 'My account' : 'Mitt konto') : 'Logga in'}</h1>
  </div>
  <div id="konto" style="${ACC.user ? '' : 'max-width:520px'}">${loading('Hämtar …')}</div>
  ${footer()}`;
}

async function mountKonto() {
  const box = $('#konto');
  const cfg = await accCfg();
  if (!$('#konto')) return;
  const params = new URLSearchParams(location.search);
  if (!cfg) {
    box.innerHTML = `<div class="card stack" style="gap:10px;padding:26px"><span class="label-up">Inte påslaget än</span><p style="margin:0">Inloggning är inte påslagen på sidan än. Din bevakning och dina larm sparas i den här webbläsaren så länge.</p><a class="btn ghost" href="/bevakning" data-link style="align-self:flex-start">Till bevakningen</a></div>`;
    return;
  }
  if (ACC.user && params.get('nytt')) {
    box.innerHTML = `<form class="card stack" style="gap:14px;padding:26px" data-newpw>
      <span class="label-up">Nytt lösenord</span>
      <label class="field"><span>Nytt lösenord</span><input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
      <p class="small" role="status" data-msg></p>
      <button class="btn" type="submit">Spara lösenord</button></form>`;
    box.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = box.querySelector('[data-msg]');
      try { await auth('/user', { password: new FormData(e.target).get('password') }, 'PUT', await token()); history.replaceState(null, '', '/konto'); toast('Lösenordet är sparat', ''); render(); }
      catch (err) { msg.textContent = authErr(err); }
    });
    return;
  }
  if (ACC.user) {
    const n = getWatch().length; const l = Object.keys(getLarm()).length; const nt = Object.values(readLS('mk-anteckningar', {}) || {}).reduce((x, v) => x + (Array.isArray(v) ? v.length : v ? 1 : 0), 0);
    const pr = getProfil(); const tab = PR_TABS.some((t) => t[0] === params.get('flik')) ? params.get('flik') : 'notiser';
    const since = ACC.user.created_at ? new Date(ACC.user.created_at).toLocaleDateString(L, { month: 'long', year: 'numeric' }) : '';
    const tg = (attr, on, label, sub) => `<label class="pr-tg"><span><b>${label}</b>${sub ? `<span class="small muted">${sub}</span>` : ''}</span><input type="checkbox" ${attr} ${on ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
    const notifyTxt = notifyState() === 'granted' ? (EN ? 'Notifications are on in this browser.' : 'Notiser är på i den här webbläsaren.') : notifyState() === 'denied' ? (EN ? 'Notifications are blocked in the browser. You can allow them in the browser settings for the site.' : 'Notiser är blockerade i webbläsaren. Du kan tillåta dem i webbläsarens inställningar för sidan.') : notifyState() === 'unsupported' ? (EN ? 'This browser does not support notifications. On iPhone they work when Finanskollen is on the home screen.' : 'Den här webbläsaren stöder inte notiser. På iPhone fungerar de när Finanskollen ligger på hemskärmen.') : (EN ? 'Turn on notifications and we tell you right away.' : 'Slå på notiser så säger vi till direkt.');
    box.innerHTML = `<div class="pr">
      <aside class="b-card pr-card">
        <span class="pr-av" id="pr-av" style="background:${esc(prColor())}">${firstName() ? esc(initials()) : svg('user', 30)}</span>
        <div class="pr-name">${esc(fullName() || (EN ? 'Your profile' : 'Din profil'))}</div>
        <div class="pr-mail">${esc(ACC.user.email || '')}</div>
        ${since ? `<div class="small muted">${EN ? 'Member since' : 'Med sedan'} ${esc(since)}</div>` : ''}
        <div class="pr-stats"><a href="/bevakning" data-link><b class="num">${n}</b><span class="small muted">${EN ? 'watched' : 'bevakar'}</span></a><a href="/bevakning" data-link><b class="num">${l}</b><span class="small muted">${EN ? 'price alerts' : 'prislarm'}</span></a><span><b class="num">${nt}</b><span class="small muted">${EN ? 'notes' : 'anteckningar'}</span></span></div>
      </aside>
      <div class="pr-main">
        <div class="b-segc pr-tabs" role="tablist" aria-label="${EN ? 'Profile' : 'Profil'}">${PR_TABS.map(([k, sv, en]) => `<button type="button" role="tab" data-prtab="${k}" aria-selected="${k === tab}">${EN ? en : sv}</button>`).join('')}</div>
        <section class="b-card pr-p" data-prp="notiser" ${tab === 'notiser' ? '' : 'hidden'}>
          <h2 class="b-lbl">${EN ? 'What you get from us' : 'Det du får från oss'}</h2>
          ${tg('data-prdagsbrev', pr.dagsbrev === true, EN ? 'Today’s portfolio letter' : 'Dagens portföljbrev', EN ? 'An email after the Stockholm close: what your portfolio did and why' : 'Ett mejl när Stockholmsbörsen stängt: vad portföljen gjorde och varför')}
          ${tg('data-prvakt', pr.vakt !== false, 'Riskvakten', EN ? 'Shown on the overview and in the daily letter' : 'Visas på Översikt och i dagens portföljbrev')}
          ${ACC.table ? tg('data-veckobrev', ACC.veckobrev, EN ? 'Weekly letter' : 'Veckobrev', EN ? 'Fridays at 18' : 'Fredagar kl 18') : ''}
          <p class="small muted" style="margin:0" data-vbmsg>${EN ? 'Emails go to' : 'Mejlen går till'} ${esc(ACC.user.email)}.</p>
          <h3 class="pr-h3">${EN ? 'What Riskvakten tells you about' : 'Vad Riskvakten ska säga till om'}</h3>
          ${kollSettings()}
          <div class="notify-bar">${svg('bell', 18)}<span class="grow small" data-knst>${notifyTxt}</span>${notifyState() === 'default' ? `<button class="btn small" type="button" data-knotify>${EN ? 'Turn on notifications' : 'Slå på notiser'}</button>` : ''}</div>
        </section>
        <section class="b-card pr-p" data-prp="utseende" ${tab === 'utseende' ? '' : 'hidden'}>
          <h2 class="b-lbl">${EN ? 'Your colour' : 'Din färg'}</h2><p class="small muted" style="margin:0">${EN ? 'Shown on your profile picture' : 'Syns på din profilbild'}</p>
          <div class="pr-colors">${PR_FARG.map((c) => `<button type="button" class="pr-col" data-prfarg="${c}" style="background:${c}" aria-pressed="${prColor() === c}" aria-label="${EN ? 'Colour' : 'Färg'} ${c}"></button>`).join('')}</div>
          <h2 class="b-lbl" style="margin-top:22px">${EN ? 'Appearance' : 'Utseende'}</h2>${themeSwitch(false)}
          <h2 class="b-lbl" style="margin-top:22px">${EN ? 'Language' : 'Språk'}</h2>${langSwitch()}
        </section>
        <section class="b-card pr-p" data-prp="konto" ${tab === 'konto' ? '' : 'hidden'}>
          <h2 class="b-lbl">${EN ? 'Account' : 'Konto'}</h2>
          <form class="stack" style="gap:8px" data-nameform><label class="field"><span>${EN ? 'Name' : 'Namn'}</span><input name="name" type="text" maxlength="60" autocomplete="name" value="${esc(fullName())}" required></label><div style="display:flex;gap:10px;align-items:center"><button class="btn ghost small" type="submit">${EN ? 'Save name' : 'Spara namn'}</button><span class="small muted" data-namemsg role="status"></span></div></form>
          ${prAccountHTML()}
          <p class="small muted" style="margin:0">${EN ? 'Your watchlist, alerts and portfolio are saved on the account and show up when you log in on your phone or computer.' : 'Din bevakning, dina larm och din portfölj sparas på kontot och syns när du loggar in på mobilen eller datorn.'}</p>
          <div class="chips"><button class="btn ghost" type="button" data-logout>${EN ? 'Log out' : 'Logga ut'}</button>${installHTML()}</div>
        </section>
        <section class="b-card pr-p" data-prp="uppgifter" ${tab === 'uppgifter' ? '' : 'hidden'}>
          <h2 class="b-lbl">${EN ? 'Your data' : 'Dina uppgifter'}</h2>
          <p class="small muted" style="margin:0">${EN ? 'We save your email, your name, your watchlist, your price alerts, your portfolio and your profile choices. We never sell them.' : 'Vi sparar din e-post, ditt namn, din bevakning, dina prislarm, din portfölj och dina val på profilen. Vi säljer dem aldrig.'} <a href="/integritet" data-link>${EN ? 'Read more' : 'Läs mer'}</a></p>
          <button class="linkbtn small danger-link" type="button" data-delete>${EN ? 'Delete my account' : 'Radera mitt konto'}</button>
        </section>
      </div>
    </div>`;
    // Profilens val sparas direkt på kontot
    box.querySelectorAll('[data-prtab]').forEach((t) => t.addEventListener('click', () => { const k = t.dataset.prtab; box.querySelectorAll('[data-prtab]').forEach((x) => x.setAttribute('aria-selected', String(x === t))); box.querySelectorAll('[data-prp]').forEach((x) => { x.hidden = x.dataset.prp !== k; }); history.replaceState(null, '', `/konto?flik=${k}`); }));
    box.querySelectorAll('[data-prfarg]').forEach((c) => c.addEventListener('click', () => { setProfil({ farg: c.dataset.prfarg }); applyProfil(); box.querySelectorAll('[data-prfarg]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); const a = $('#pr-av'); if (a) a.style.background = c.dataset.prfarg; }));
    box.querySelector('[data-prdagsbrev]').addEventListener('change', (e) => { setProfil({ dagsbrev: e.target.checked }); const m = box.querySelector('[data-vbmsg]'); if (m) m.textContent = e.target.checked ? (EN ? `Done. The first letter comes after the next Stockholm close, to ${ACC.user.email}.` : `Klart! Första brevet kommer när Stockholmsbörsen stängt nästa börsdag, till ${ACC.user.email}.`) : (EN ? 'The daily letter is off.' : 'Dagens portföljbrev är avstängt.'); });
    box.querySelector('[data-prvakt]').addEventListener('change', (e) => setProfil({ vakt: e.target.checked }));
    bindPrAccount(box);
    box.querySelector('[data-knotify]')?.addEventListener('click', async (e) => { const r = await askNotify(); e.target.remove(); box.querySelector('[data-knst]').textContent = r === 'granted' ? 'Notiser är på i den här webbläsaren.' : 'Notiserna slogs inte på.'; });
    box.querySelector('[data-veckobrev]')?.addEventListener('change', async (e) => {
      const on = e.target.checked; const m = box.querySelector('[data-vbmsg]');
      try { await setVeckobrev(on); m.textContent = on ? `Klart! Första mejlet kommer på fredag kl 18 till ${ACC.user.email}.` : 'Veckobrevet är avstängt.'; }
      catch { e.target.checked = !on; m.textContent = 'Det gick inte att spara just nu. Prova igen om en stund.'; }
    });
    box.querySelector('[data-delete]').addEventListener('click', () => confirmDelete(async () => {
      await deleteAccount();
      toast('Ditt konto är raderat', 'Tack för att du testade Finanskollen.');
      navigate('/konto');
    }));
    box.querySelector('[data-nameform]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = String(new FormData(e.target).get('name') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const m = box.querySelector('[data-namemsg]');
      if (name.length < 2) { m.textContent = 'Skriv ditt namn.'; return; }
      try { ACC.user = await auth('/user', { data: { full_name: name } }, 'PUT', await token()); m.textContent = 'Sparat'; refreshNav('konto'); }
      catch (err) { m.textContent = authErr(err); }
    });
    box.querySelector('[data-logout]').addEventListener('click', async () => {
      const t = ACC.session?.access; setSession(null); writeLS('mk-sync-user', null);
      // Anteckningarna är privata: de ska inte ligga kvar på enheten eller följa med till ett annat konto
      try { localStorage.removeItem('mk-anteckningar'); } catch { /* privat läge */ }
      if (t) auth('/logout', null, 'POST', t).catch(() => {});
      toast('Du är utloggad', ''); navigate('/konto');
    });
    return;
  }
  let mode = params.get('ny') ? 'signup' : 'login';
  const draw = () => {
    box.innerHTML = `<form class="card stack" style="gap:14px;padding:26px" novalidate>
      <div class="tabs" role="tablist" aria-label="Logga in eller skapa konto" style="align-self:flex-start">
        <button type="button" role="tab" data-mode="login" aria-selected="${mode === 'login'}">Logga in</button>
        <button type="button" role="tab" data-mode="signup" aria-selected="${mode === 'signup'}">Skapa konto</button>
      </div>
      ${mode !== 'forgot' && PROVIDERS?.google ? `<div class="google-slot" data-gslot><button class="btn ghost google-btn" type="button" data-google>${GOOGLE_G}<span>${mode === 'signup' ? 'Skapa konto med Google' : 'Logga in med Google'}</span></button></div><div class="auth-or"><span>eller med e-post</span></div>` : ''}
      ${mode === 'signup' ? '<label class="field"><span>Namn</span><input name="name" type="text" required maxlength="60" autocomplete="name"></label>' : ''}
      <label class="field"><span>E-post</span><input name="email" type="email" required autocomplete="email" inputmode="email"></label>
      ${mode !== 'forgot' ? `<label class="field"><span>Lösenord${mode === 'signup' ? ' (minst 8 tecken)' : ''}</span><input name="password" type="password" minlength="${mode === 'signup' ? 8 : 1}" required autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"></label>` : ''}
      <p class="small" role="status" data-msg style="margin:0;min-height:1em"></p>
      <button class="btn" type="submit">${mode === 'signup' ? 'Skapa konto' : mode === 'forgot' ? 'Skicka återställningslänk' : 'Logga in'}</button>
      ${mode === 'login' ? '<button class="linkbtn small" type="button" data-mode="forgot">Glömt lösenordet?</button>' : mode === 'forgot' ? '<button class="linkbtn small" type="button" data-mode="login">Tillbaka till inloggning</button>' : '<p class="small faint" style="margin:0">Vi sparar bara din e-post, din bevakning, dina larm och dina portföljer. Inga betaluppgifter.</p>'}
    </form>`;
    const f = box.querySelector('form');
    // Googles egen knapp ersätter vår när klient-ID finns. Annars ligger vår knapp kvar och går via Supabase.
    const gslot = f.querySelector('[data-gslot]');
    if (gslot && ACC.googleId) { const keep = gslot.innerHTML; mountGoogleButton(gslot, mode, (t) => { f.querySelector('[data-msg]').textContent = t; }).then((ok) => { if (!ok && gslot.isConnected) gslot.innerHTML = keep; }); }
    f.addEventListener('click', (e) => { if (e.target.closest('[data-google]')) { googleLogin(); return; } const b = e.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; draw(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f); const email = String(fd.get('email') || '').trim(); const password = String(fd.get('password') || '');
      const name = String(fd.get('name') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (mode === 'signup' && name.length < 2) { f.querySelector('[data-msg]').textContent = 'Skriv ditt namn.'; return; }
      const msg = f.querySelector('[data-msg]'); const btn = f.querySelector('[type=submit]');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = 'Skriv en giltig e-postadress.'; return; }
      if (mode === 'signup' && password.length < 8) { msg.textContent = 'Lösenordet behöver minst 8 tecken.'; return; }
      btn.disabled = true; msg.textContent = 'Vänta …';
      const back = encodeURIComponent(location.origin + '/konto');
      try {
        if (mode === 'forgot') {
          await auth(`/recover?redirect_to=${back}`, { email });
          msg.textContent = 'Om det finns ett konto med den e-posten har vi skickat en länk för att välja nytt lösenord.';
        } else if (mode === 'signup') {
          const j = await auth(`/signup?redirect_to=${back}`, { email, password, data: { full_name: name } });
          if (j.access_token) { setSession(j); ACC.user = j.user; await loadCloud(); toast(`Välkommen, ${name.split(' ')[0]}!`, 'Ditt konto är skapat.'); goAfterLogin(); return; }
          f.innerHTML = `<div class="stack" style="gap:10px"><span class="label-up">Nästan klart</span><p style="margin:0;font-size:17px">Tack ${esc(name.split(' ')[0])}! Vi har skickat ett mejl till <b>${esc(email)}</b>.</p><p class="muted" style="margin:0">Klicka på länken i mejlet för att bekräfta din e-post. Då loggas du in automatiskt. Hittar du inte mejlet, titta i skräpposten.</p></div>`;
          return;
        } else {
          const j = await auth('/token?grant_type=password', { email, password });
          setSession(j); ACC.user = j.user; await loadCloud();
          toast(`Välkommen tillbaka${firstName() ? ', ' + firstName() : ''}!`, ''); goAfterLogin(); return;
        }
      } catch (err) { msg.textContent = authErr(err); }
      btn.disabled = false;
    });
  };
  draw();
  // Visa Google-knappen när vi vet att Google är påslaget
  if (!PROVIDERS) authProviders().then((p) => { if (p.google && box.isConnected && !box.querySelector('[data-google]') && mode !== 'forgot' && box.querySelector('form [data-mode]')) draw(); });
}

/* ================= Notiser och prislarm ================= */
function toast(title, body = '', href = null) {
  let wrap = $('#toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; wrap.setAttribute('aria-live', 'polite'); document.body.append(wrap); }
  const t = document.createElement(href ? 'a' : 'div');
  t.className = 'toast'; if (href) { t.href = href; t.dataset.link = ''; }
  t.innerHTML = `<b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ''}`;
  wrap.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 6500);
}
const initials = () => fullName().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
const notifyState = () => (!('Notification' in window) ? 'unsupported' : Notification.permission);
async function askNotify() {
  if (notifyState() !== 'default') return notifyState();
  try { return await Notification.requestPermission(); } catch { return notifyState(); }
}

/* ================= Dina aktier: dagens koll, kalender, utdelning och larm ================= */
const getKoll = () => { const v = readLS(KKEY, {}); return v && typeof v === 'object' ? v : {}; };
const mySyms = () => { const port = [...new Set(getPort().map((x) => x.sym))]; return { port, all: [...new Set([...port, ...getWatch()])] }; };
const dayMs = 864e5;
const isoDay = (d) => dayKey(new Date(d));
const fmtDayShort = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'short' });
const daysTo = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(isoDay(Date.now()) + 'T12:00:00')) / dayMs);
const whenTxt = (iso) => { const n = daysTo(iso); return n === 0 ? 'I dag' : n === 1 ? 'I morgon' : n > 1 && n < 7 ? `Om ${n} dagar` : fmtDayShort(iso); };
async function getKalender(syms) {
  const r = await Promise.all(syms.slice(0, 30).map((s) => api('/api/kalender?s=' + encodeURIComponent(s), 6 * 60 * 60e3)));
  return r.filter((x) => x && !x.error && x.sym);
}
// Kommande händelser för en lista med kalenderdata: rapporter och utdelningsdagar
function events(kal, fromDays = 0, toDays = 90) {
  const out = [];
  for (const k of kal) {
    const add = (dag, typ) => { if (!dag) return; const n = daysTo(dag); if (n >= fromDays && n <= toDays) out.push({ dag, typ, k }); };
    add(k.rapport, 'rapport'); add(k.exUtdelning, 'ex'); add(k.utbetalning, 'utbet');
  }
  return out.sort((a, b) => a.dag.localeCompare(b.dag));
}
const EVT = { rapport: ['Rapport', ''], ex: ['X-dag, handlas utan utdelning', 'warn'], utbet: ['Utdelning betalas ut', 'up'] };
const evtLabel = (e) => EVT[e.typ][0] + (e.typ === 'rapport' && e.k.rapportUppskattad ? ' (uppskattat datum)' : '');
// Insyn och blankning för ett svenskt bolag, med bolagets namn från bolagsdatan
async function getFI(sym) {
  if (!isSwedish(sym)) return null;
  const st = await getStock(sym); if (!st || st.error || !st.namn) return null;
  const q = encodeURIComponent(st.namn);
  const [ins, bl] = await Promise.all([api('/api/insyn?namn=' + q, 60 * 60e3), api('/api/blankning?namn=' + q, 60 * 60e3)]);
  return { sym, namn: st.namn, affarer: Array.isArray(ins?.affarer) ? ins.affarer.filter((a) => a.typ === 'Köp' || a.typ === 'Sälj') : [], valuta: ins?.valuta || 'SEK', blank: bl?.bolag || null };
}
const tradeTxt = (a) => `${a.person || 'Okänd'}${a.roll ? ` (${a.roll})` : ''} ${a.typ === 'Köp' ? 'köpte' : 'sålde'}${a.varde ? ` för ${mny(a.varde, a.valuta || 'SEK')}` : ''}`;

// Kortet "Dagens koll" på översikten
async function drawKoll(quotes) {
  const box = $('#koll'); if (!box) return;
  const { port, all } = mySyms();
  if (!all.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<section class="card koll" aria-labelledby="koll-h"><div class="section-head" style="align-items:center"><div><span class="label-up">Dagens koll</span><h2 class="section" id="koll-h" style="margin-top:4px;font-size:24px">Det här händer i dina aktier</h2></div><a class="more small" href="/portfolj?flik=kalender" data-link>Kalender →</a></div>
    <div class="koll-grid"><div class="koll-col" id="koll-move"></div><div class="koll-col" id="koll-cal">${loading('Hämtar kalendern …')}</div><div class="koll-col" id="koll-fi">${loading('Hämtar från Finansinspektionen …')}</div></div></section>`;
  // 1. Störst rörelse i dag
  const moves = all.map((s) => ({ s, q: quotes[s] })).filter((x) => x.q?.d1 != null).sort((a, b) => Math.abs(b.q.d1) - Math.abs(a.q.d1)).slice(0, 4);
  $('#koll-move').innerHTML = `<h3 class="koll-h">${svg('chart', 16)} Rör sig mest i dag</h3>${moves.length ? moves.map((x) => `<a class="koll-row" href="/bolag/${encodeURIComponent(x.s)}" data-link>${av(x.s)}<span class="grow"><b>${esc(nameOf(x.s))}</b><span class="small muted">${esc(kr(x.q.kurs))} ${esc(cur(x.q.valuta))}${port.includes(x.s) ? ' · i din portfölj' : ''}</span></span><span class="pill ${tone(x.q.d1)}">${pct(x.q.d1, 1)}</span></a>`).join('') : '<p class="small muted" style="margin:0">Inga kurser just nu.</p>'}`;
  // 2. Rapporter och utdelningar de närmaste två veckorna
  getKalender(all).then((kal) => {
    const b = $('#koll-cal'); if (!b) return;
    const ev = events(kal, 0, 14).slice(0, 5);
    b.innerHTML = `<h3 class="koll-h">${svg('calendar', 16)} Kommer snart</h3>${ev.length ? ev.map((e) => `<a class="koll-row" href="/bolag/${encodeURIComponent(e.k.sym)}" data-link><span class="koll-date"><b>${esc(whenTxt(e.dag))}</b></span><span class="grow"><b>${esc(nameOf(e.k.sym))}</b><span class="small muted">${esc(evtLabel(e))}</span></span></a>`).join('') : '<p class="small muted" style="margin:0">Inga rapporter eller utdelningar de närmaste två veckorna.</p>'}`;
  });
  // 3. Ledningens affärer och blankning i dina svenska bolag
  const se = all.filter(isSwedish).slice(0, 8);
  if (!se.length) { $('#koll-fi').innerHTML = `<h3 class="koll-h">${svg('info', 16)} Ledning och blankning</h3><p class="small muted" style="margin:0">Finansinspektionens register gäller svenska bolag. Bevaka en svensk aktie så visar vi vad ledningen gör.</p>`; return; }
  const fi = (await Promise.all(se.map((s) => getFI(s).catch(() => null)))).filter(Boolean);
  const b = $('#koll-fi'); if (!b) return;
  const since = isoDay(Date.now() - 14 * dayMs);
  const trades = fi.flatMap((f) => f.affarer.filter((a) => String(a.datum) >= since && !a.option).map((a) => ({ ...a, sym: f.sym }))).sort((a, z) => String(z.datum).localeCompare(String(a.datum))).slice(0, 4);
  const shorts = fi.filter((f) => f.blank?.summa >= 1).sort((a, z) => z.blank.summa - a.blank.summa).slice(0, 2);
  b.innerHTML = `<h3 class="koll-h">${svg('info', 16)} Ledning och blankning</h3>${trades.map((a) => `<a class="koll-row" href="/bolag/${encodeURIComponent(a.sym)}" data-link>${tradePill(a.typ)}<span class="grow"><b>${esc(nameOf(a.sym))}</b><span class="small muted">${esc(tradeTxt(a))} · ${esc(dag(a.datum))}</span></span></a>`).join('')}${shorts.map((f) => `<a class="koll-row" href="/bolag/${encodeURIComponent(f.sym)}" data-link><span class="pill ${f.blank.summa >= 5 ? 'down' : f.blank.summa >= 2 ? 'warn' : ''}">${nf(f.blank.summa, 2)} %</span><span class="grow"><b>${esc(nameOf(f.sym))}</b><span class="small muted">av aktierna är blankade</span></span></a>`).join('')}${!trades.length && !shorts.length ? '<p class="small muted" style="margin:0">Inga insynsaffärer de senaste två veckorna och ingen större blankning i dina svenska bolag.</p>' : ''}`;
}

// Notiser för aktier man bevakar eller äger: insynsaffärer, blankning, ändrad riskkoll och rapportdag.
// Kollas i webbläsaren när sidan är öppen (strax efter start och sedan var 30:e minut), så det kostar inga extra serveranrop på schema.
const KOLL_T = [['insyn', 'insynLarm', 'Ledningen köper eller säljer', 'The management buys or sells'], ['blank', 'blankLarm', 'Blankningen ökar', 'Short selling increases'], ['risk', 'riskLarm', 'Riskkollen ändras', 'The risk check changes'], ['rapport', 'rapportLarm', 'Rapportdag, dagen före och samma dag', 'Report day, the day before and the same day'], ['utd', 'utdLarm', 'Utdelning, dagen före x-dagen', 'Dividend, the day before the ex-date'], ['veckan', 'veckanLarm', 'Din vecka, fredag efter kl 18', 'Your week, Friday after 6 pm']];
const KOLL_MIN = [0, 50000, 250000, 1000000];
const kollOn = (k, sym, t) => { const g = KOLL_T.find((x) => x[0] === t); return k[g[1]] !== false && k.per?.[sym]?.[t] !== false; };
let kollRunning = false;
// Veckonyckel, t.ex. 2026-48 (ISO-vecka)
const weekKey = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-${Math.ceil(((t - y) / 864e5 + 1) / 7)}`; };
// Portföljen nu mot för en vecka sedan, med dagens växelkurs, och vilken aktie som påverkade mest
async function weekSummary() {
  const port = getPort(); if (!port.length) return null;
  const per = {}; for (const b of port) per[b.sym] = (per[b.sym] || 0) + b.antal;
  const syms = Object.keys(per); const cut = Date.now() / 1000 - 7 * 86400;
  const [q, cs, oc] = await Promise.all([getQuotes(syms), Promise.all(syms.map((x) => api(`/api/chart?s=${encodeURIComponent(x)}&r=1m`, 30 * 60e3).catch(() => null))), api(`/api/chart?s=${encodeURIComponent('^OMX')}&r=1m`, 30 * 60e3).catch(() => null)]);
  const fx = await fxToSek(syms.map((x) => q[x]?.valuta || 'SEK'));
  const before = (c) => { const pts = c?.punkter || []; let v = null; for (const [t, x] of pts) { if (t <= cut) v = x; else break; } return v; };
  let nu = 0, fore = 0; const rows = [];
  syms.forEach((x, i) => { const k = q[x]?.kurs; const b = before(cs[i]); const f = fx[q[x]?.valuta === 'GBp' || q[x]?.valuta === 'GBX' ? 'GBP' : q[x]?.valuta || 'SEK'] * (q[x]?.valuta === 'GBp' || q[x]?.valuta === 'GBX' ? 0.01 : 1); if (k == null || b == null || !f) return;
    nu += per[x] * k * f; fore += per[x] * b * f; rows.push({ sym: x, kr: per[x] * (k - b) * f }); });
  if (!fore) return null;
  const ob = before(oc), on = oc?.punkter?.length ? oc.punkter[oc.punkter.length - 1][1] : null;
  rows.sort((a, b) => Math.abs(b.kr) - Math.abs(a.kr));
  return { diff: nu - fore, pct: (nu / fore - 1) * 100, top: rows[0] || null, omx: ob && on ? (on / ob - 1) * 100 : null };
}
async function checkKoll() {
  if (kollRunning || locked() || ACC.cfg === undefined || !ACC.user) return; kollRunning = true;
  try {
    const k = getKoll(); if (KOLL_T.every(([, g]) => k[g] === false)) return;
    const all = mySyms().all.slice(0, 20); if (!all.length) return;
    const se = all.filter(isSwedish).slice(0, 10);
    const [fi, st, kal] = await Promise.all([
      Promise.all(se.map((x) => getFI(x).catch(() => null))).then((r) => r.filter(Boolean)),
      Promise.all(all.map((x) => getStock(x).catch(() => null))),
      KOLL_T.some(([t, g]) => (t === 'rapport' || t === 'utd') && k[g] !== false) ? getKalender(all).catch(() => []) : []
    ]);
    const seen = new Set(k.sett || []); const firstRun = !k.sett; const blank = { ...(k.blank || {}) }; const risk = { ...(k.risk || {}) };
    const min = Number(k.insynMin ?? 50000); const since = isoDay(Date.now() - 7 * dayMs); const nyaSett = [];
    // Riskvakten: allt som sägs till om sparas också i en lista som visas på Översikt
    const logg = Array.isArray(k.logg) ? k.logg.slice() : []; const rapp = { ...(k.rapp || {}) };
    const larm = (id, typ, sym, rub, txt, href) => { showNotice(rub, txt, href); if (!logg.some((x) => x.id === id)) logg.unshift({ id, typ, sym, rub, txt, href, ts: Date.now() }); };
    const go = (sym) => '/bolag/' + encodeURIComponent(sym);
    for (const f of fi) {
      for (const a of f.affarer) {
        if (String(a.datum) < since || a.option) continue;
        const id = [f.sym, a.datum, a.person, a.typ, a.volym].join('|'); nyaSett.push(id);
        // Beloppsgränsen gäller affärer i kronor. Affärer i annan valuta eller utan belopp visas alltid.
        const big = !min || a.varde == null || (a.valuta || 'SEK') !== 'SEK' || a.varde >= min;
        if (!firstRun && big && kollOn(k, f.sym, 'insyn') && !seen.has(id)) larm('i|' + id, 'insyn', f.sym, `Insynsaffär i ${ovName(f.sym)}`, `${tradeTxt(a)}, ${dag(a.datum)}.`, go(f.sym) + '?flik=insyn');
      }
      const now = f.blank?.summa ?? 0; const prev = blank[f.sym];
      if (kollOn(k, f.sym, 'blank') && prev != null && now - prev >= 0.5) larm(`b|${f.sym}|${isoDay(Date.now())}`, 'blank', f.sym, `Blankningen ökar i ${ovName(f.sym)}`, `Nu är ${nf(now, 2)} % av aktierna blankade, upp från ${nf(prev, 2)} %.`, go(f.sym) + '?flik=insyn');
      blank[f.sym] = now;
    }
    all.forEach((sym, i) => {
      const p = st[i]?.poang; if (p == null) return; const prev = risk[sym];
      if (kollOn(k, sym, 'risk') && prev != null && prev !== p) larm(`r|${sym}|${prev}|${p}|${isoDay(Date.now())}`, 'risk', sym, `Riskkollen ändrades för ${ovName(sym)}`, `Från ${prev} till ${p} av 10${LV[lvlOf(prev)]?.t !== LV[lvlOf(p)]?.t ? `, från ${LV[lvlOf(prev)].t.toLowerCase()} till ${LV[lvlOf(p)].t.toLowerCase()}` : ''}. Se vilken del som ändrades.`, go(sym) + '?flik=risk');
      risk[sym] = p;
    });
    const today = isoDay(Date.now()); const tomorrow = isoDay(Date.now() + dayMs);
    for (const c of kal) {
      if (!c.rapport || (c.rapport !== today && c.rapport !== tomorrow) || !kollOn(k, c.sym, 'rapport')) continue;
      const id = ['rapport', c.sym, c.rapport, c.rapport === today ? 'd' : 'f'].join('|'); nyaSett.push(id);
      if (!seen.has(id)) larm(id, 'rapport', c.sym, `${ovName(c.sym)} lämnar rapport ${c.rapport === today ? 'i dag' : 'i morgon'}`, `${c.rapportUppskattad ? 'Datumet är preliminärt. ' : ''}Kursen brukar röra sig mer än vanligt runt rapporter.`, go(c.sym) + '?flik=kalender');
    }
    const owned = new Set(getPort().map((x) => x.sym));
    // Ny kvartalsrapport i ett innehav: kort sammanfattning mot samma kvartal året innan
    if (KOLL_T.some(([t, g]) => t === 'rapport' && k[g] !== false)) {
      const eq = [...owned].filter((x) => kollOn(k, x, 'rapport')).slice(0, 10);
      const reps = await Promise.all(eq.map((x) => api(`/api/rapporter?s=${encodeURIComponent(x)}`, 6 * 3600e3).catch(() => null)));
      eq.forEach((sym, i) => { const q = reps[i]?.kvartal?.at?.(-1); if (!q?.datum) return; const prev = rapp[sym];
        if (prev && q.datum > prev) larm(`q|${sym}|${q.datum}`, 'rapport', sym, `Ny rapport från ${ovName(sym)}`, repSay(reps[i].kvartal, q) || `Kvartalet som slutade ${bDate(q.datum)}.`, go(sym) + '?flik=rapporter');
        rapp[sym] = q.datum; });
    }
    for (const c of kal) {
      if (!c.exUtdelning || c.exUtdelning !== tomorrow || !owned.has(c.sym) || !kollOn(k, c.sym, 'utd')) continue;
      const id = ['utd', c.sym, c.exUtdelning].join('|'); nyaSett.push(id);
      if (!seen.has(id)) larm(id, 'utd', c.sym, `Utdelning i ${ovName(c.sym)} i morgon`, `I morgon handlas ${ovName(c.sym)} utan utdelning${c.utdelningPerAktie ? ` (${bn(c.utdelningPerAktie, 2)} ${cur(c.valuta)} per aktie och år)` : ''}. Du äger aktien.`, go(c.sym) + '?flik=kalender');
    }
    // Din vecka: en gång per vecka, fredag efter kl 18 till söndag
    const wk = weekKey(); const now = new Date(); const sthlm = localHm('Europe/Stockholm', now);
    if (k.veckanLarm !== false && owned.size && k.veckaSett !== wk && ((sthlm.wd === 'Fri' && sthlm.hm >= '18:00') || sthlm.wd === 'Sat' || sthlm.wd === 'Sun')) {
      const w = await weekSummary().catch(() => null);
      if (w) { showNotice(`Din vecka: ${krDiff(w.diff)} (${pctDiff(w.pct)})`, [w.top ? `Mest: ${ovName(w.top.sym)} ${krDiff(w.top.kr)}` : '', w.omx != null ? `OMXS30 ${pctDiff(w.omx)}` : ''].filter(Boolean).join('. ') + '.', '/portfolj'); writeLS(KKEY, { ...getKoll(), veckaSett: wk }); }
    }
    const cut = Date.now() - 30 * dayMs;
    writeLS(KKEY, { ...getKoll(), sett: [...new Set([...nyaSett, ...seen])].slice(0, 400), blank, risk, rapp, logg: logg.filter((x) => x.ts >= cut).slice(0, 40) });
    document.dispatchEvent(new CustomEvent('mk-vakt'));
  } finally { kollRunning = false; }
}
const kollSettings = () => { const k = getKoll(); const min = Number(k.insynMin ?? 50000);
  return `<div class="koll-set"><span class="small muted">${EN ? 'Notify me about the stocks I watch or own when:' : 'Säg till om aktierna jag bevakar eller äger när:'}</span>
    ${KOLL_T.map(([t, g, sv, en]) => `<label><input type="checkbox" data-kollset="${g}" ${k[g] !== false ? 'checked' : ''}> ${EN ? en : sv}${t === 'insyn' ? ` <select class="select small" data-kollmin aria-label="${EN ? 'Smallest amount' : 'Minsta belopp'}">${KOLL_MIN.map((v) => `<option value="${v}" ${v === min ? 'selected' : ''}>${v ? `${EN ? 'from' : 'från'} ${esc(mny(v, 'SEK'))}` : (EN ? 'any amount' : 'alla belopp')}</option>`).join('')}</select>` : ''}</label>`).join('')}
    <span class="small faint">${EN ? 'You can also choose per company with the bell on the company page.' : 'Du kan också välja per bolag med klockan på bolagssidan.'}</span></div>`; };
document.addEventListener('change', (e) => { const c = e.target.closest?.('[data-kollset]'); if (!c) return; writeLS(KKEY, { ...getKoll(), [c.dataset.kollset]: c.checked }); toast(c.checked ? 'Larmet är på' : 'Larmet är av', ''); });
document.addEventListener('change', (e) => { const c = e.target.closest?.('[data-kollmin]'); if (!c) return; writeLS(KKEY, { ...getKoll(), insynMin: Number(c.value) }); toast(EN ? 'Saved' : 'Sparat', ''); });
// Klockan på bolagssidan: välj vilka notiser du vill ha för just det bolaget
document.addEventListener('change', (e) => { const c = e.target.closest?.('[data-kollper]'); if (!c) return; const k = getKoll(); const per = { ...(k.per || {}) }; per[c.dataset.sym] = { ...(per[c.dataset.sym] || {}), [c.dataset.kollper]: c.checked }; writeLS(KKEY, { ...k, per }); });
function kollPerHTML(sym, namn) {
  const k = getKoll(); const mine = mySyms().all.includes(sym);
  return `<div class="kp" role="dialog" aria-label="${EN ? 'Notifications' : 'Notiser'}"><b>${EN ? 'Notifications for' : 'Notiser för'} ${esc(ovName(sym))}</b>
    ${!mine ? `<span class="small muted">${EN ? 'Notifications apply to stocks you watch or own.' : 'Notiser gäller aktier du bevakar eller äger.'}</span><button type="button" class="btn small" data-kpwatch="${esc(sym)}" data-namn="${esc(namn)}">${EN ? 'Watch and get notifications' : 'Bevaka och få notiser'}</button>` : ''}
    ${KOLL_T.filter(([t]) => t !== 'veckan' && (isSwedish(sym) || (t !== 'insyn' && t !== 'blank'))).map(([t, g, sv, en]) => { const off = k[g] === false; return `<label class="${off ? 'faint' : ''}"><input type="checkbox" data-kollper="${t}" data-sym="${esc(sym)}" ${k.per?.[sym]?.[t] !== false ? 'checked' : ''} ${off || !mine ? 'disabled' : ''}> ${EN ? en : sv}${off ? ` <span class="small">(${EN ? 'off for all' : 'av för alla'})</span>` : ''}</label>`; }).join('')}
    ${notifyState() === 'default' ? `<button type="button" class="btn ghost small" data-notify-kp>${EN ? 'Also show as browser notification' : 'Visa även som notis i webbläsaren'}</button>` : notifyState() === 'granted' ? `<span class="small faint">${EN ? 'Shown here and as a browser notification while the site is open.' : 'Visas här och som notis i webbläsaren när sidan är öppen.'}</span>` : `<span class="small faint">${EN ? 'Shown here on the site while it is open.' : 'Visas här på sidan när den är öppen.'}</span>`}
    <a class="small" href="/bevakning" data-link>${EN ? 'Settings for all stocks →' : 'Inställningar för alla aktier →'}</a></div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-kollbtn]'); const pop = document.querySelector('.kp');
  if (pop && !e.target.closest('.kp') && !b) { pop.remove(); return; }
  if (e.target.closest?.('[data-notify-kp]')) { await askNotify(); pop?.remove(); return; }
  const w = e.target.closest?.('[data-kpwatch]'); if (w) { if (!getWatch().includes(w.dataset.kpwatch)) toggleWatch(w.dataset.kpwatch, w.dataset.namn); const wb = document.querySelector(`[data-watch="${CSS.escape(w.dataset.kpwatch)}"]`); if (wb) { wb.textContent = 'Bevakas ✓'; wb.setAttribute('aria-pressed', 'true'); wb.classList.add('ghost'); } const host = pop?.parentElement; pop?.remove(); if (host) host.insertAdjacentHTML('beforeend', kollPerHTML(w.dataset.kpwatch, w.dataset.namn)); return; }
  if (!b) return;
  if (askLogin('få notiser')) return;
  if (pop) { pop.remove(); return; }
  b.parentElement.insertAdjacentHTML('beforeend', kollPerHTML(b.dataset.kollbtn, b.dataset.namn));
});

/* ---- Kalendersidan ---- */
// Väntad utdelning per år för portföljen, i kronor
async function dividendPlan(kal) {
  const port = getPort(); const per = {};
  for (const p of port) per[p.sym] = (per[p.sym] || 0) + p.antal;
  const rows = kal.filter((k) => per[k.sym] && k.utdelningPerAktie);
  const fx = await fxToSek(rows.map((k) => k.valuta || 'SEK'));
  const out = rows.map((k) => { const r = fx[k.valuta || 'SEK'] ?? null; return { k, antal: per[k.sym], perAr: r != null ? per[k.sym] * k.utdelningPerAktie * r : null }; }).sort((a, b) => (b.perAr || 0) - (a.perAr || 0));
  return { rows: out, total: out.reduce((s, x) => s + (x.perAr || 0), 0), utan: Object.keys(per).filter((s) => !rows.some((x) => x.sym === s)) };
}
function notifyBar() {
  const st = notifyState(); const any = Object.keys(getLarm()).length;
  const txt = st === 'granted' ? 'Notiser är på. Du får en notis när en aktie rör sig mer än gränsen du valt, så länge sidan är öppen i en flik.'
    : st === 'denied' ? 'Notiser är blockerade i webbläsaren. Larmen visas ändå här på sidan. Du kan tillåta notiser i webbläsarens inställningar för sidan.'
    : st === 'unsupported' ? 'Din webbläsare stöder inte notiser. Larmen visas här på sidan. På iPhone fungerar notiser när sidan är tillagd på hemskärmen.'
    : 'Välj en gräns under Prislarm, så säger vi till när aktien rör sig mer än så under dagen.';
  return `${kollSettings()}<div class="notify-bar">${svg('bell', 18)}<span class="grow small">${txt}</span>${st === 'default' && any ? '<button class="btn small" type="button" data-notify>Slå på notiser</button>' : ''}</div>${any && isIOS() && !isStandalone() ? installHTML() : ''}`;
}
async function showNotice(title, body, href) {
  title = trS(title); body = trS(body); // notiser ligger utanför sidan och översätts här
  toast(title, body, href);
  if (notifyState() !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) { await reg.showNotification(title, { body, tag: href, data: { href } }); return; }
    const n = new Notification(title, { body, tag: href });
    n.onclick = () => { window.focus(); navigate(href); n.close(); };
  } catch { /* toasten räcker */ }
}
let checking = false;
async function checkAlarms() {
  if (checking || locked() || ACC.cfg === undefined) return; checking = true;
  try {
    const larm = getLarm(); const watch = getWatch();
    const syms = Object.keys(larm).filter((x) => larm[x] > 0 && watch.includes(x));
    if (!syms.length) return;
    for (const x of syms) memo.delete('/api/quote?s=' + encodeURIComponent(x));
    const q = await getQuotes(syms);
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });
    const sent = readLS('mk-larm-skickat', {});
    for (const k of Object.keys(sent)) if (!k.startsWith(today)) delete sent[k];
    for (const x of syms) {
      const d1 = q[x]?.d1; if (d1 == null || !q[x].idag || Math.abs(d1) < larm[x]) continue;
      const key = `${today}|${x}|${d1 < 0 ? 'ner' : 'upp'}`; if (sent[key]) continue;
      sent[key] = 1;
      showNotice(`${nameOf(x)} är ${d1 < 0 ? 'ner' : 'upp'} ${pct(Math.abs(d1), 1).replace('+', '')} i dag`, `Ditt larm är satt på ± ${larm[x]} %. Senaste kurs ${kr(q[x].kurs)}.`, '/bolag/' + encodeURIComponent(x));
    }
    try { localStorage.setItem('mk-larm-skickat', JSON.stringify(sent)); } catch { /* privat läge */ }
  } finally { checking = false; }
}

/* ================= Kursdiagram ================= */
const chartMemo = new Map();
async function mountChart(sym, range) {
  const box = $('#chart'); if (!box) return;
  box.dataset.range = range;
  if (!box.querySelector('svg')) box.innerHTML = loading('Hämtar kurser …');
  else box.classList.add('is-loading');
  const d = await api(`/api/chart?s=${encodeURIComponent(sym)}&r=${range}`, 10 * 60e3);
  if (!$('#chart') || box.dataset.range !== range) return;
  box.classList.remove('is-loading');
  if (!d || d.error || !d.punkter?.length) { box.innerHTML = `<p class="muted" style="margin:0">${d?.error ? esc(errText(d)) : 'Det finns inget kursdiagram för det här värdepappret.'}</p>`; return; }
  drawChart(box, [{ punkter: d.punkter, namn: nameOf(sym) }], { valuta: d.valuta, range });
}

// Ritar ett eller två linjediagram i en SVG. Med två serier visas förändring i procent så att de går att jämföra.
function drawChart(box, series, { valuta = '', range = '1y', relative = false } = {}) {
  const W = 1000; const H = 300; const PAD = 8;
  const rel = relative || series.length > 1;
  const S = series.map((s) => {
    const base = s.punkter[0][1];
    return { ...s, v: s.punkter.map(([t, c]) => [t, rel ? (c / base - 1) * 100 : c]) };
  });
  const all = S.flatMap((s) => s.v);
  const t0 = Math.min(...all.map((p) => p[0])); const t1 = Math.max(...all.map((p) => p[0]));
  let lo = Math.min(...all.map((p) => p[1])); let hi = Math.max(...all.map((p) => p[1]));
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W;
  const Y = (v) => PAD + (1 - (v - lo) / (hi - lo)) * (H - PAD * 2);
  const COL = ['var(--ink)', '#3D63DD'];
  const ch = (s) => s.v[s.v.length - 1][1] - (rel ? 0 : s.v[0][1]);
  const one = S.length === 1;
  const colorOf = (s, i) => (one ? (ch(s) >= 0 ? 'var(--up)' : 'var(--down)') : COL[i]);
  const path = (s) => s.v.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const fmtV = (v) => (rel ? pct(v, 1) : kr(v));
  const fmtD = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', year: range === '1m' || range === '6m' ? undefined : 'numeric', timeZone: 'Europe/Stockholm' });
  const zero = rel && lo < 0 && hi > 0 ? `<line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>` : '';
  box.innerHTML = `
    <div class="chart-head">${S.map((s, i) => `<span class="chart-key"><i style="background:${colorOf(s, i)}"></i>${esc(s.namn)} <b class="num" style="color:var(--${ch(s) >= 0 ? 'up' : 'down'})">${pct(rel ? ch(s) : (s.v[s.v.length - 1][1] / s.v[0][1] - 1) * 100, 1)}</b></span>`).join('')}<span class="small muted" style="margin-left:auto">${esc(fmtD(t0))} – ${esc(fmtD(t1))}</span></div>
    <div class="chart-plot">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Kursdiagram ${esc(S.map((s) => s.namn).join(' och '))}">
        <defs>${S.map((s, i) => `<linearGradient id="cg${i}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${colorOf(s, i)}" stop-opacity="${one ? 0.16 : 0}"/><stop offset="1" stop-color="${colorOf(s, i)}" stop-opacity="0"/></linearGradient>`).join('')}</defs>
        ${zero}
        ${S.map((s, i) => `${one ? `<path d="${path(s)}L${W},${H}L0,${H}Z" fill="url(#cg${i})"/>` : ''}<path class="chart-line" d="${path(s)}" fill="none" stroke="${colorOf(s, i)}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`).join('')}
      </svg>
      <span class="chart-y top num">${esc(fmtV(hi - pad))}</span><span class="chart-y bottom num">${esc(fmtV(lo + pad))}</span>
      <span class="chart-cross" hidden></span>${S.map((s, i) => `<span class="chart-dot" data-i="${i}" hidden style="background:${colorOf(s, i)}"></span>`).join('')}
      <div class="chart-tip" hidden></div>
    </div>
    ${rel ? '<p class="small faint" style="margin:8px 0 0">Visar förändring i procent från periodens början, så att olika kurser går att jämföra.</p>' : valuta ? `<p class="small faint" style="margin:8px 0 0">Stängningskurser i ${esc(cur(valuta) === 'kr' ? 'kronor' : valuta)}. Historisk utveckling säger inget om framtiden.</p>` : ''}`;
  const plot = box.querySelector('.chart-plot'); const tip = box.querySelector('.chart-tip'); const cross = box.querySelector('.chart-cross');
  const dots = [...box.querySelectorAll('.chart-dot')];
  const near = (s, t) => { let b = s.v[0]; for (const p of s.v) { if (Math.abs(p[0] - t) < Math.abs(b[0] - t)) b = p; } return b; };
  let frame = 0; let lastX = 0;
  const move = () => {
    frame = 0;
    const r = plot.getBoundingClientRect(); const fx = Math.min(1, Math.max(0, (lastX - r.left) / r.width));
    const t = t0 + fx * (t1 - t0);
    const pts = S.map((s) => near(s, t));
    const px = (X(pts[0][0]) / W) * r.width;
    cross.hidden = false; cross.style.transform = `translateX(${px}px)`;
    dots.forEach((d, i) => { d.hidden = false; d.style.transform = `translate(${(X(pts[i][0]) / W) * r.width}px, ${(Y(pts[i][1]) / H) * r.height}px)`; });
    tip.hidden = false;
    tip.innerHTML = `<span class="small muted">${esc(fmtD(pts[0][0]))}</span>${pts.map((p, i) => `<b class="num">${S.length > 1 ? `<i style="background:${colorOf(S[i], i)}"></i>` : ''}${esc(fmtV(p[1]))}</b>`).join('')}`;
    const tw = tip.offsetWidth; tip.style.transform = `translateX(${Math.min(r.width - tw, Math.max(0, px - tw / 2))}px)`;
  };
  plot.addEventListener('pointermove', (e) => { lastX = e.clientX; if (!frame) frame = requestAnimationFrame(move); });
  plot.addEventListener('pointerleave', () => { tip.hidden = true; cross.hidden = true; dots.forEach((d) => { d.hidden = true; }); });
}

/* ================= AI-sammanfattning ================= */
async function aiSummary(sym, namn) {
  await accCfg();
  const box = $('#ai-sum'); if (!box || !ACC.ai) return;
  box.innerHTML = `<div class="ai-box">${loading('AI sammanfattar nyheterna …')}</div>`;
  const d = await api(`/api/summary?s=${encodeURIComponent(sym)}&namn=${encodeURIComponent(namn)}${EN ? '&lang=en' : ''}`, 60 * 60e3);
  if (!$('#ai-sum')) return;
  if (!d?.punkter?.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="ai-box"><span class="label-up">AI-sammanfattning på svenska</span>
    <ul class="ai-text">${d.punkter.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <span class="small faint">Skriven av AI utifrån ${d.antalNyheter} rubriker. Kan innehålla fel, läs gärna artiklarna själv. Inget råd.</span></div>`;
}

/* ================= Jämför två bolag ================= */
function viewJamfor() {
  return `
  ${topbar([['Översikt', '/oversikt'], ['Jämför', '/jamfor']])}
  <div class="stack" style="gap:6px">
    <span class="eyebrow">Välj två aktier eller fonder och se dem sida vid sida</span>
    <h1 class="title">Jämför två bolag</h1>
  </div>
  <div class="grid g2" id="pickers">
    ${['a', 'b'].map((k, i) => `
    <div class="card picker" data-slot="${k}">
      <span class="label-up">${i ? 'Andra' : 'Första'} bolaget</span>
      <div class="picked" data-picked></div>
      <form class="searchbar" role="search" style="flex:none;max-width:none" data-pickform>
        ${svg('search', 18, '#6B6F76')}
        <label class="sr-only" for="pick-${k}">Sök ${i ? 'andra' : 'första'} bolaget</label>
        <input id="pick-${k}" type="search" placeholder="Till exempel Volvo eller Apple" autocomplete="off">
      </form>
      <div class="pick-results" data-results></div>
    </div>`).join('')}
  </div>
  <div id="jamfor-res"></div>
  ${footer()}`;
}

function mountJamfor(params) {
  const sel = { a: cleanSym(params.get('a')), b: cleanSym(params.get('b')) };
  const sync = () => { const p = new URLSearchParams(); if (sel.a) p.set('a', sel.a); if (sel.b) p.set('b', sel.b); history.replaceState(null, '', '/jamfor' + (p.toString() ? '?' + p : '')); };
  const showPicked = () => {
    for (const k of ['a', 'b']) {
      const c = $(`[data-slot="${k}"] [data-picked]`); if (!c) continue;
      c.innerHTML = sel[k] ? `${av(sel[k])}<span class="grow"><b style="display:block;font-weight:500">${esc(nameOf(sel[k]))}</b><span class="small muted">${esc(sel[k])}</span></span><button class="btn ghost small" type="button" data-clear="${k}">Byt</button>` : '<span class="muted">Inget valt än</span>';
    }
  };
  for (const k of ['a', 'b']) {
    const card = $(`[data-slot="${k}"]`); const input = card.querySelector('input'); const list = card.querySelector('[data-results]');
    let timer;
    const search = async () => {
      const term = input.value.trim(); if (term.length < 2) { list.innerHTML = ''; return; }
      const r = await api('/api/search?q=' + encodeURIComponent(term), 60 * 60e3);
      if (term !== input.value.trim()) return;
      list.innerHTML = (r?.results || []).slice(0, 6).map((x) => `<button type="button" class="pick" data-sym="${esc(x.sym)}" data-namn="${esc(x.klass ? `${x.namn}, ${x.typ}` : x.namn)}">${av(x.sym, null, x.namn)}<span class="grow" style="text-align:left"><span style="display:block;font-weight:500">${esc(x.namn)}</span><span class="small muted">${esc([x.typ, x.sym].filter(Boolean).join(' · '))}</span></span></button>`).join('') || (r?.results ? '<p class="small muted">Inga träffar.</p>' : `<p class="small muted">${esc(errText(r))}</p>`);
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 300); });
    card.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const f = list.querySelector('.pick'); if (f) f.click(); else search(); });
    card.addEventListener('click', (e) => {
      const p = e.target.closest('.pick');
      if (p) { sel[k] = p.dataset.sym; rememberName(p.dataset.sym, p.dataset.namn); input.value = ''; list.innerHTML = ''; sync(); showPicked(); compare(); return; }
      if (e.target.closest('[data-clear]')) { sel[k] = null; sync(); showPicked(); compare(); input.focus(); }
    });
  }
  showPicked();
  const compare = async () => {
    const box = $('#jamfor-res'); if (!box) return;
    if (!sel.a || !sel.b) { box.innerHTML = `<div class="empty">Välj ${!sel.a && !sel.b ? 'två bolag' : 'ett bolag till'} ovanför för att jämföra.</div>`; return; }
    if (sel.a === sel.b) { box.innerHTML = '<div class="empty">Välj två olika värdepapper.</div>'; return; }
    box.innerHTML = loading('Hämtar båda bolagen …');
    const [A, B, ca, cb] = await Promise.all([getStock(sel.a), getStock(sel.b), api(`/api/chart?s=${encodeURIComponent(sel.a)}&r=1y`, 10 * 60e3), api(`/api/chart?s=${encodeURIComponent(sel.b)}&r=1y`, 10 * 60e3)]);
    if (!$('#jamfor-res')) return;
    showPicked();
    const CMP = [A, B];
    const bad = CMP.find((x) => x.error);
    if (bad) { box.innerHTML = `<div class="empty">${esc(errText(bad.error))}</div>`; return; }
    const head = CMP.map((s) => `<div class="card stack cmp-head" style="gap:10px">
        <span class="label-up">${esc(s.lista || s.sym)}</span>
        <a href="/bolag/${encodeURIComponent(s.sym)}" data-link style="color:inherit;text-decoration:none;font-size:22px;font-weight:500;line-height:1.2">${esc(s.namn)}</a>
        <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num" style="font-size:28px">${s.kurs != null ? kr(s.kurs) : '–'} <span class="muted" style="font-size:14px">${esc(cur(s.valuta))}</span></span>${s.d1 != null ? `<span class="pill ${tone(s.d1)}">${esc(d1Label(s.d1, s.kursTid))}</span>` : ''}</div>
        <div style="display:flex;align-items:center;gap:10px"><span class="small muted">Riskkoll</span>${s.poang != null ? `<b class="num" style="font-size:20px">${s.poang} / 10</b><span class="pill ${LV[lvlOf(s.poang)].c}">${LV[lvlOf(s.poang)].t}</span>` : '<span class="small muted">För lite data</span>'}</div>
      </div>`).join('');
    const names = [...new Set(CMP.flatMap((s) => (s.faktorer || []).map((f) => f[0])))];
    const factorRow = (n) => `<tr><th scope="row">${esc(n)}</th>${CMP.map((s) => { const f = (s.faktorer || []).find((x) => x[0] === n); return `<td>${f ? `<span class="pill ${LV[f[1]].c}">${LV[f[1]].t}</span><span class="small muted cmp-sub">${esc(f[2])}</span>` : '<span class="faint">–</span>'}</td>`; }).join('')}</tr>`;
    const factKeys = [...new Set(CMP.flatMap((s) => (s.fakta || []).map((f) => f[0])))];
    const factRow = (k) => `<tr><th scope="row">${esc(k)}</th>${CMP.map((s) => `<td class="num">${esc((s.fakta || []).find((f) => f[0] === k)?.[1] || '–')}</td>`).join('')}</tr>`;
    const perfKeys = [...new Set(CMP.flatMap((s) => (s.perf || []).map((p) => p[0])))];
    const perfRow = (k) => `<tr><th scope="row">${esc(k)}</th>${CMP.map((s) => { const v = (s.perf || []).find((p) => p[0] === k)?.[1]; return `<td class="num" style="color:var(--${tone(v)})">${v != null ? pct(v) : '–'}</td>`; }).join('')}</tr>`;
    const tbl = (title, rows) => rows.length ? `<section class="card" style="padding:8px 22px 14px"><div class="table-wrap"><table class="cmp"><caption class="label-up" style="text-align:left;padding:12px 0 4px">${title}</caption><thead><tr><th scope="col"><span class="sr-only">Mått</span></th>${CMP.map((s) => `<th scope="col">${esc(short(s.sym))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div></section>` : '';
    box.innerHTML = `<div class="stack" style="gap:20px">
      <div class="grid g2">${head}</div>
      <section class="card co-section"><span class="label-up">Senaste året</span><h2 class="section">Kursutveckling i procent</h2><div id="cmp-chart" class="chart"></div></section>
      ${tbl('Riskkoll, del för del', names.map(factorRow))}
      ${tbl('Nyckeltal', factKeys.map(factRow))}
      ${tbl('Kursutveckling', perfKeys.map(perfRow))}
      <p class="small faint" style="margin:0">Jämförelsen visar fakta och vår förenklade riskkoll. Den säger inte vilket bolag som är bäst att köpa.</p>
    </div>`;
    const cc = $('#cmp-chart');
    if (ca?.punkter && cb?.punkter) drawChart(cc, [{ punkter: ca.punkter, namn: A.namn }, { punkter: cb.punkter, namn: B.namn }], { range: '1y', relative: true });
    else cc.innerHTML = '<p class="muted" style="margin:0">Kursdiagram saknas för ett av bolagen.</p>';
  };
  compare();
  if (!sel.a) $('#pick-a')?.focus(); else if (!sel.b) $('#pick-b')?.focus();
}
const cleanSym = (s) => { const v = String(s || '').trim().toUpperCase(); return /^\^?[A-Z0-9][A-Z0-9.\-_:=]{0,24}$/.test(v) ? v : null; };

function route() {
  // Sidor som alla får se, även utan konto
  const PUBLIC = ['/', '/om', '/integritet', '/ordlista', '/metod'];
  const PRIVATE = ['/portfolj', '/ova', '/bevakning', '/kalender', '/idag'];
  const here = location.pathname.replace(/\/+$/, '') || '/';
  if (here === '/om') return { active: 'om', title: 'Om oss', html: viewOm(), mount: () => {} };
  if (here === '/integritet') return { active: 'integritet', title: 'Integritet', html: viewIntegritet(), mount: () => {} };
  if (here === '/ordlista') return { active: 'ordlista', title: 'Ordlista', html: viewOrdlista(), mount: () => {} };
  if (here === '/metod') return { active: 'ordlista', title: 'Så räknas riskkollen', html: viewMetod(), mount: () => {} };
  // Första gången efter inloggning: välj aktier
  if (needsOnboarding() && here !== '/valkommen' && !here.startsWith('/konto') && !PUBLIC.includes(here)) {
    if (!readLS('mk-efter-login', null)) writeLS('mk-efter-login', location.pathname + location.search);
    history.replaceState(null, '', '/valkommen');
  }
  if ((location.pathname.replace(/\/+$/, '') || '/') === '/valkommen' && ACC.user) return { active: '', title: 'Välkommen', html: viewValkommen(), mount: mountValkommen };
  // Inte inloggad: de personliga sidorna kräver konto. Resten är öppet för alla.
  const GUEST_OK = ['/portfolj', '/idag', '/kalender'];
  if (locked() && !GUEST_OK.includes(here) && PRIVATE.some((x) => here === x || here.startsWith(x + '/'))) {
    writeLS('mk-efter-login', location.pathname + location.search);
    history.replaceState(null, '', '/konto');
  }
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);
  // Översikten ligger på /oversikt.
  // Inloggade går direkt till översikten. Alla andra får landningssidan.
  if (path === '/' && ACC.user) { history.replaceState(null, '', '/oversikt' + location.search + location.hash); return route(); }
  if (path === '/' || path === '/start') return { active: 'landing', title: 'Finanskollen', html: viewLanding(), mount: mountLanding };
  if (path === '/oversikt') return { active: 'oversikt', title: 'Översikt', html: viewOversikt(), mount: mountOversikt };
  if (path === '/sok' && params.get('s')) { history.replaceState(null, '', '/bolag/' + encodeURIComponent(params.get('s'))); return route(); }
  if (path === '/sok') return { active: 'sok', title: 'Bolag', html: viewSok(params), mount: () => mountSok(params) };
  if (path === '/varlden') return { active: 'varlden', title: EN ? 'World markets' : 'Världsmarknaden', html: viewVarlden(), mount: mountVarlden };
  if (path === '/nyheter') return { active: 'nyheter', title: 'Nyheter', html: viewNyheter(), mount: mountNyheter };
  if (path === '/bevakning') return { active: 'bevakning', title: 'Bevakning', html: viewBevakning(), mount: mountBevakning };
  if (path === '/portfolj') return { active: 'portfolj', title: 'Min portfölj', html: viewPortfolj(), mount: mountPortfolj };
  // Din dag och Kalender finns nu som flikar i Min portfölj
  if (path === '/idag' || path === '/kalender') { const q = new URLSearchParams({ flik: path === '/idag' ? 'dagen' : 'kalender' }); if (path === '/idag' && params.get('dag')) q.set('dag', params.get('dag')); history.replaceState(null, '', '/portfolj?' + q); return route(); }
  if (path === '/ova') { history.replaceState(null, '', '/portfolj'); return route(); } // Övningsportföljen är borttagen
  if (path === '/fraga') { history.replaceState(null, '', '/'); return route(); }
  if (path === '/aktier') return { active: 'aktier', title: 'Utforska', html: viewAktier(), mount: () => mountAktier(params) };
  if (path === '/jamfor') return { active: 'jamfor', title: 'Jämför', html: viewJamfor(), mount: () => mountJamfor(params) };
  if (path === '/statistik') return ACC.user ? { active: 'statistik', title: 'Statistik', html: viewStatistik(), mount: mountStatistik } : { active: 'statistik', title: 'Statistik', html: `${topbar([['Statistik', '/statistik']], false)}<div class="empty">Logga in för att se statistiken.</div>` };
  if (path === '/konto') return { active: 'konto', title: ACC.user ? 'Mitt konto' : 'Logga in', html: viewKonto(), mount: mountKonto };
  const m = path.match(/^\/bolag\/([^/]+)$/);
  if (m) {
    let sym = decodeURIComponent(m[1]);
    if (LEGACY[sym.toLowerCase()]) sym = LEGACY[sym.toLowerCase()];
    sym = sym.toUpperCase();
    if (/^\^?[A-Z0-9][A-Z0-9.\-_:=]{0,24}$/.test(sym)) return { active: 'sok', title: nameOf(sym), html: viewBolag(sym), mount: () => mountBolag(sym) };
  }
  return { active: '', title: 'Sidan finns inte', html: viewNotFound() };
}

/* ---- Sidans beskrivning för Google och för förhandsvisning när länkar delas ---- */
const META = {
  oversikt: ['Riskkoll för svenska och amerikanska aktier på enkel svenska. Insynshandel, blankning, nyheter och din portfölj på ett ställe. Gratis och utan köptips.', 'Risk check for Swedish and US stocks in plain language. Insider trading, short selling, news and your portfolio in one place. Free and without buy tips.'],
  nyheter: ['Börsnyheter om svenska bolag och från hela världen, med länk till källan.', 'Market news about Swedish companies and from around the world, with links to the source.'],
  sok: ['Sök på en aktie eller fond och få affärsidé, kursutveckling och en full riskkoll på enkel svenska.', 'Search for a stock or fund and get the business idea, price development and a full risk check in plain language.'],
  aktier: ['Aktier i Sverige, Norden och USA, fonder, ETF:er, ETP:er och krypto. Filtrera och jämför med samma riskkoll.', 'Stocks in Sweden, the Nordics and the US, funds, ETFs, ETPs and crypto. Filter and compare with the same risk check.'],
  jamfor: ['Jämför två aktier sida vid sida: kurs, nyckeltal och riskkoll.', 'Compare two stocks side by side: price, key figures and risk check.'],
  om: ['Finanskollen drivs av Albin och finns för att alla ska känna sig trygga med aktier. Aldrig köptips, aldrig sålda uppgifter.', 'Finanskollen is run by Albin so that everyone can feel safe with stocks. Never buy tips, never sold data.'],
  integritet: ['Så hanterar Finanskollen dina uppgifter.', 'How Finanskollen handles your data.'],
  ordlista: ['Börsens ord förklarade på enkel svenska: P/E, blankning, beta, utdelning och mer.', 'Market terms explained in plain language: P/E, short selling, beta, dividend and more.']
};
function setMeta(r, desc) {
  const d = desc || (META[r.active] || META.oversikt)[EN ? 1 : 0];
  const url = location.origin + (r.active === 'landing' ? '/' : location.pathname); // /start är samma sida som /
  const set = (sel, attr, val) => { let el = document.head.querySelector(sel); if (!el) { el = document.createElement(sel.startsWith('link') ? 'link' : 'meta'); const m = sel.match(/\[(\w+)="([^"]+)"\]/); el.setAttribute(m[1], m[2]); document.head.append(el); } el.setAttribute(attr, val); };
  set('meta[name="description"]', 'content', d);
  set('meta[property="og:description"]', 'content', d);
  set('meta[property="og:title"]', 'content', document.title);
  set('meta[property="og:url"]', 'content', url);
  set('link[rel="canonical"]', 'href', url);
}

/* ================= Besöksstatistik utan cookies ================= */
// Varje sidvisning räknas i Supabase (funktionen rakna_besok). Inget sparas i webbläsaren.
// Bara sidans ägare kan läsa siffrorna, på /statistik.
const ADMIN_ID = '58911bfa-5fbd-4179-8e61-0ee24b77ac42';
const isAdmin = () => ACC.user?.id === ADMIN_ID;
let lastHit = null; let firstHit = true;
async function trackVisit() {
  const p = location.pathname;
  if (p === lastHit || /^(localhost|127\.|\[::1\])/.test(location.hostname) || navigator.webdriver) return;
  lastHit = p;
  // Bolagssidor räknas per bolag, privata sidor bara som sin sida
  const sida = p.length > 100 ? p.slice(0, 100) : p;
  let kalla = 'intern';
  if (firstHit) {
    const qs = new URLSearchParams(location.search);
    const utm = (qs.get('utm_source') || qs.get('ref') || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
    let ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch { /* okänd */ }
    kalla = utm || (ref && ref !== location.hostname ? ref : 'direkt');
  }
  firstHit = false;
  try {
    const c = await accCfg(); if (!c || isAdmin()) return;
    fetch(c.url + '/rest/v1/rpc/rakna_besok', { method: 'POST', keepalive: true, headers: { apikey: c.anon, 'content-type': 'application/json', ...(c.anon.startsWith('eyJ') ? { authorization: 'Bearer ' + c.anon } : {}) }, body: JSON.stringify({ p_sida: sida, p_kalla: kalla, p_enhet: matchMedia('(max-width: 760px)').matches ? 'mobil' : 'dator' }) }).catch(() => {});
  } catch { /* statistik får aldrig störa sidan */ }
}

function viewStatistik() {
  return `${topbar([['Statistik', '/statistik']], false)}
  <div class="section-head"><div><h1 class="title">Statistik</h1><p class="muted" style="margin:6px 0 0">Besök på Finanskollen. Räknas utan cookies. Bara du ser den här sidan.</p></div>
    <div class="ov-seg" role="tablist" aria-label="Period">${[[7, '7 dagar'], [30, '30 dagar'], [90, '90 dagar']].map(([d, t]) => `<button type="button" role="tab" data-stdagar="${d}" aria-selected="${d === 30}">${t}</button>`).join('')}</div></div>
  <div id="st-body">${loading('Hämtar statistiken …')}</div>
  ${footer()}`;
}
async function mountStatistik() {
  const box = $('#st-body'); let dagar = 30;
  const draw = async () => {
    box.innerHTML = loading('Hämtar statistiken …');
    let d;
    try { const c = await accCfg(); const t = await token(); const res = await fetch(c.url + '/rest/v1/rpc/besok_statistik', { method: 'POST', headers: { apikey: c.anon, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ p_dagar: dagar }) });
      d = await res.json(); if (!res.ok) throw Object.assign(new Error(d?.message || ''), { status: res.status }); }
    catch (e) { box.innerHTML = `<div class="empty">${e.status === 404 ? 'Statistiken är inte påslagen än. Kör SQL-filen kor-detta.sql i Supabase.' : e.status === 403 || /behörighet/i.test(e.message) ? 'Du har inte behörighet att se statistiken.' : 'Det gick inte att hämta statistiken just nu.'}</div>`; return; }
    if (!$('#st-body')) return;
    const days = d.dagar || []; const sum = (k, arr = days) => arr.reduce((a, x) => a + (x[k] || 0), 0);
    const idag = days[days.length - 1] || { visningar: 0, besokare: 0 }; const v7 = days.slice(-7);
    const max = Math.max(1, ...days.map((x) => x.visningar));
    const list = (rows, key, label) => rows.length ? rows.map((r) => `<div class="st-row"><span class="grow">${esc(label(r[key]))}</span><b class="num">${nf(r.visningar, 0)}</b></div>`).join('') : '<p class="small muted" style="margin:0">Inga besök än.</p>';
    box.innerHTML = `
      <div class="st-kpis">
        <div class="ov-card"><span class="small muted">Besökare i dag</span><b class="num">${nf(idag.besokare, 0)}</b><span class="small muted num">${nf(idag.visningar, 0)} sidvisningar</span></div>
        <div class="ov-card"><span class="small muted">Senaste 7 dagarna</span><b class="num">${nf(sum('besokare', v7), 0)}</b><span class="small muted num">${nf(sum('visningar', v7), 0)} sidvisningar</span></div>
        <div class="ov-card"><span class="small muted">Hela perioden</span><b class="num">${nf(sum('besokare'), 0)}</b><span class="small muted num">${nf(sum('visningar'), 0)} sidvisningar</span></div>
      </div>
      <section class="ov-card" style="margin-top:14px"><div class="ov-cardhead"><h2>Sidvisningar per dag</h2><span class="small muted">Besökare räknas en gång per dag</span></div>
        <div class="st-bars" role="img" aria-label="Sidvisningar per dag">${days.map((x) => `<span title="${esc(x.dag)}: ${x.visningar} sidvisningar, ${x.besokare} besökare"><i style="height:${Math.round((x.visningar / max) * 100)}%"></i></span>`).join('')}</div>
        <div class="st-axis small muted num"><span>${esc(days[0]?.dag || '')}</span><span>${esc(idag.dag || '')}</span></div></section>
      <div class="st-grid">
        <section class="ov-card"><div class="ov-cardhead"><h2>Mest besökta sidor</h2></div>${list(d.sidor || [], 'sida', (s) => s)}</section>
        <section class="ov-card"><div class="ov-cardhead"><h2>Varifrån de kommer</h2></div>${list(d.kallor || [], 'kalla', (s) => (s === 'direkt' ? 'Direkt eller okänt' : s))}
          <p class="small muted" style="margin:10px 0 0">Tips: lägg till <b>?ref=tiktok</b> på länken i din profil så syns den här.</p></section>
        <section class="ov-card"><div class="ov-cardhead"><h2>Mobil eller dator</h2></div>${list(d.enheter || [], 'enhet', (s) => (s === 'mobil' ? 'Mobil' : 'Dator'))}</section>
      </div>`;
  };
  $('#main').addEventListener('click', (e) => { const b = e.target.closest('[data-stdagar]'); if (!b) return; dagar = Number(b.dataset.stdagar); document.querySelectorAll('[data-stdagar]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); draw(); });
  draw();
}


/* ================= Mobilen: list högst upp, meny längst ner och Mer-menyn =================
   Visas bara på smala skärmar (CSS). Datorns sidomeny döljs där. */
const M_TABS = [['oversikt', '/oversikt', 'home', 'Översikt', 'Overview'], ['portfolj', '/portfolj', 'pie', 'Portfölj', 'Portfolio'], ['sok', '/sok', 'search', 'Sök', 'Search'], ['varlden', '/varlden', 'globe', 'Världen', 'World'], ['mer', '', 'menu', 'Mer', 'More']];
function mobileChrome(active, title) {
  let top = $('#m-top'); let bar = $('#m-tab');
  if (!top) {
    top = document.createElement('header'); top.id = 'm-top'; top.className = 'm-top'; document.body.prepend(top);
    bar = document.createElement('nav'); bar.id = 'm-tab'; bar.className = 'm-tab'; bar.setAttribute('aria-label', EN ? 'Main menu' : 'Huvudmeny'); document.body.append(bar);
    bar.addEventListener('click', (e) => { const b = e.target.closest('[data-mmer]'); if (b) { e.preventDefault(); merSheet(); } });
    top.addEventListener('click', (e) => { if (e.target.closest('[data-mback]')) { e.preventDefault(); if (history.length > 1) history.back(); else navigate('/oversikt'); } });
  }
  if (title == null) title = mobileChrome.t; mobileChrome.t = title;
  const tab = ['oversikt', 'portfolj', 'varlden'].includes(active) ? active : active === 'sok' ? 'sok' : 'mer';
  const home = ['oversikt', 'portfolj', 'varlden', 'sok', 'landing', ''].includes(active) && !location.pathname.startsWith('/bolag/');
  const ini = (fullName() || ACC.user?.email || '').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  top.innerHTML = `${home ? `<a class="m-brand" href="/" data-link aria-label="Finanskollen">FINANSKOLLEN<span>.</span></a>` : `<button type="button" class="m-ib" data-mback aria-label="${EN ? 'Back' : 'Tillbaka'}">${svg('chevL', 20)}</button><b class="m-title">${esc(trS(title || ''))}</b>`}
    <a class="m-ib m-r" href="/bevakning" data-link aria-label="${EN ? 'Watchlist' : 'Bevakning'}">${svg('star', 18)}</a>
    ${ACC.user ? `<a class="m-av" href="/konto" data-link aria-label="${EN ? 'My account' : 'Mitt konto'}">${esc(ini || 'Du')}</a>` : `<a class="m-login" href="/konto" data-link>${EN ? 'Log in' : 'Logga in'}</a>`}`;
  bar.innerHTML = M_TABS.map(([id, href, ic, sv, en]) => id === 'mer'
    ? `<button type="button" data-mmer ${tab === id ? 'aria-current="page"' : ''}>${svg(ic, 22)}<span>${EN ? en : sv}</span></button>`
    : `<a href="${href}" data-link ${tab === id ? 'aria-current="page"' : ''}>${svg(ic, 22)}<span>${EN ? en : sv}</span></a>`).join('');
}
function merSheet() {
  $('#m-sheet')?.remove();
  const row = (href, t, ic) => `<a class="m-row" href="${href}" data-link>${svg(ic, 18)}<span>${esc(t)}</span>${svg('chevR', 16)}</a>`;
  const el = document.createElement('div'); el.id = 'm-sheet'; el.className = 'm-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', EN ? 'More' : 'Mer');
  el.innerHTML = `<div class="m-sh">
    <div class="m-shh"><b>${EN ? 'More' : 'Mer'}</b><button type="button" class="m-ib" data-mclose aria-label="${EN ? 'Close' : 'Stäng'}">${svg('chevR', 18)}</button></div>
    <span class="m-grp">${EN ? 'The market' : 'Börsen'}</span><div class="m-list">${row('/nyheter', EN ? 'News' : 'Nyheter', 'news')}${row('/sok', EN ? 'Companies' : 'Bolag', 'search')}${row('/aktier', EN ? 'Explore' : 'Utforska', 'list')}${row('/jamfor', EN ? 'Compare' : 'Jämför', 'compare')}${row('/bevakning', EN ? 'Watchlist' : 'Bevakning', 'star')}</div>
    <span class="m-grp">${EN ? 'Account' : 'Konto'}</span><div class="m-list">${row('/konto', ACC.user ? (EN ? 'My account' : 'Mitt konto') : (EN ? 'Log in' : 'Logga in'), 'user')}${ACC.user ? row('/konto', EN ? 'Notifications and weekly letter' : 'Notiser och veckobrev', 'bell') : ''}
      <div class="m-row m-lang">${svg('globe', 18)}<span>${EN ? 'Language' : 'Språk'}</span>${langSwitch()}</div>
      <div class="m-row m-lang m-theme">${svg('sun', 18)}<span>${EN ? 'Appearance' : 'Utseende'}</span>${themeSwitch(false)}</div>
      ${canInstall() ? `<button type="button" class="m-row" data-installapp>${svg('plus', 18)}<span>${EN ? 'Install the app' : 'Installera appen'}</span>${svg('chevR', 16)}</button>` : ''}</div>
    <span class="m-grp">Finanskollen</span><div class="m-list">${row('/start', EN ? 'Start page: what Finanskollen is' : 'Startsidan: vad Finanskollen är', 'logo')}${row('/om', EN ? 'About us' : 'Om oss', 'info')}${row('/metod', EN ? 'How the risk check works' : 'Så räknas riskkollen', 'scale')}${row('/ordlista', EN ? 'Glossary' : 'Ordlista', 'list')}${row('/integritet', EN ? 'Privacy' : 'Integritet', 'info')}${isAdmin() ? row('/statistik', 'Statistik', 'chart') : ''}</div>
  </div>`;
  document.body.append(el); document.body.classList.add('m-open');
  const close = () => { el.remove(); document.body.classList.remove('m-open'); };
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-mclose]') || e.target.closest('a[data-link]')) close(); });
  document.addEventListener('mk-navigate', close, { once: true });
  el.querySelector('a, button')?.focus({ preventScroll: true });
}
function refreshNav(active, title) { $('#sidebar').innerHTML = sidebar(active); mobileChrome(active, title); }
// Menyn kan fällas in åt vänster och fällas ut igen. Valet sparas i webbläsaren.
const setNavOff = (off) => { document.body.classList.toggle('nav-off', off); writeLS('mk-navoff', off); const b = $('#nav-show'); if (b) b.hidden = !off; };
document.addEventListener('click', (e) => { if (e.target.closest('[data-navtoggle]')) setNavOff(!document.body.classList.contains('nav-off')); });
{ const b = document.createElement('button'); b.type = 'button'; b.id = 'nav-show'; b.className = 'nav-show'; b.setAttribute('data-navtoggle', ''); b.setAttribute('aria-label', EN ? 'Show menu' : 'Visa menyn'); b.title = EN ? 'Show menu' : 'Visa menyn'; b.innerHTML = svg('chevR', 18); document.body.append(b); setNavOff(readLS('mk-navoff', false) === true); }

function render() {
  const r = route();
  const pub = ['om', 'integritet', 'ordlista'].includes(r.active);
  // Inloggningssidan visas utan meny. Allt annat har menyn, även för besökare.
  document.body.classList.toggle('locked', locked() && r.active === 'konto');
  document.body.classList.remove('nosidebar');
  document.body.classList.toggle('landing', r.active === 'landing');
  applyTheme();
  setMeta(r);
  document.title = r.active === 'landing' ? (EN ? 'Finanskollen – risk check for Swedish stocks' : 'Finanskollen – riskkoll för svenska aktier') : `${trS(r.title)} · Finanskollen`;
  refreshNav(r.active, r.title);
  const main = $('#main');
  const fresh = main.cloneNode(false); // tar bort gamla lyssnare
  fresh.innerHTML = r.html;
  main.replaceWith(fresh);
  r.mount?.();
  // Länk till ett avsnitt, t.ex. /metod#hz
  if (/^#[\w-]+$/.test(location.hash)) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' }), 60);
  trackVisit();
}

function navigate(href) {
  history.pushState(null, '', href);
  document.dispatchEvent(new Event('mk-navigate'));
  const swap = () => { render(); window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); };
  // Mjuk övergång mellan sidor i webbläsare som stöder det, annars direkt
  if (document.startViewTransition && !REDUCED) document.startViewTransition(swap); else swap();
}

/* ================= Rörelse: 3D-lutning, ljusreflex och räkneverk ================= */
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
if (FINE && !REDUCED) {
  let el = null; let frame = 0; let ev = null;
  const apply = () => {
    frame = 0; if (!el || !ev) return;
    const r = el.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width; const y = (ev.clientY - r.top) / r.height;
    const max = el.classList.contains('result') ? 5 : 7;
    el.style.setProperty('--ry', ((x - 0.5) * 2 * max).toFixed(2) + 'deg');
    el.style.setProperty('--rx', ((0.5 - y) * 2 * max).toFixed(2) + 'deg');
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
  };
  const reset = (t) => { t.classList.remove('is-tilting'); t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); };
  document.addEventListener('pointermove', (e) => {
    const t = e.target.closest?.('.tilt');
    if (t !== el) { if (el) reset(el); el = t; if (el) el.classList.add('is-tilting'); }
    ev = e; if (el && !frame) frame = requestAnimationFrame(apply);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (el) reset(el); el = null; });
}
// Räknar upp ett tal till sitt värde. Text som inte är ett tal lämnas orörd.
function countUp(node, to, fmt = (v) => String(Math.round(v)), ms = 700, start = null) {
  if (!node || REDUCED || !Number.isFinite(to)) { if (node && Number.isFinite(to)) node.textContent = fmt(to); return; }
  const from = start ?? to * 0.92; const t0 = performance.now();
  const step = (t) => { const p = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - p, 3); node.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const flash = (node, d1) => { if (!node || d1 == null || REDUCED) return; node.classList.remove('flash-up', 'flash-down'); void node.offsetWidth; node.classList.add(d1 >= 0 ? 'flash-up' : 'flash-down'); };

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  e.preventDefault();
  navigate(a.getAttribute('href'));
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-topsearch]');
  if (!f) return;
  e.preventDefault();
  const q = String(new FormData(f).get('q') || '').trim();
  navigate('/sok' + (q ? '?q=' + encodeURIComponent(q) : ''));
});

/* ================= Översättning till engelska ================= */
// All text skrivs på svenska. På engelska letar vi upp varje textbit i ordlistan en.js efter att den ritats.
// Siffror byts mot {n} innan uppslaget, så "Du har 3 köp" och "Du har 12 köp" delar samma rad.
let TR = null; let TRX = []; let TRF = [];
const MISSING = new Set(); window.__i18nMissing = MISSING;
const DONE = new Set(); // färdig engelsk text, ska inte slås upp igen
// Siffror, valutakoder och engelska månads- och dagnamn byts mot {n}
const NUM_RX = /[−+-]?\d+(?:[   .,:]\d+)*|\b(?:SEK|USD|EUR|GBP|GBp|NOK|DKK|CHF|JPY|CAD|HKD|CNY|AUD|Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec|January|February|March|April|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g;
const SKIP_SEL = '[data-noi18n], script, style, code, .ai-text, .msg.user, .news-title, .news-text, .chat-title, .co-desc';
const ATTRS = ['placeholder', 'aria-label', 'title', 'data-ask', 'alt'];
// Siffror som servern formaterat på svenska (1 234,5) skrivs om till engelskt format (1,234.5)
const SV_NUM = /^[−+-]?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:,\d{1,2})?$|^[−+-]?\d+,\d{1,2}$/;
const fixNum = (x) => (EN && SV_NUM.test(x) ? x.replace(/[ \u00a0\u202f]/g, ',').replace(/,(\d{1,2})$/, '.$1') : x);
function tr(raw) {
  if (!TR) return null;
  const s = String(raw).replace(/\s+/g, ' ').trim();
  if (!s || !/[A-Za-zÅÄÖåäöÉé]/.test(s) || DONE.has(s)) return null;
  let hit = TR[s]; if (hit != null) return hit;
  const nums = []; const k = s.replace(NUM_RX, (m) => { nums.push(m); return '{n}'; });
  if (nums.length) { hit = TR[k]; if (hit != null) { let i = 0; return hit.replace(/\{n\}/g, () => fixNum(nums[i++] ?? '')); } }
  for (const [re, out] of TRX) { re.lastIndex = 0; if (re.test(s)) return s.replace(re, out); }
  // Sammansatt text som "Aktie · AAPL": översätt varje del för sig
  if (s.includes(' · ')) { const parts = s.split(' · '); const out = parts.map((x) => trQuiet(x) ?? x); if (out.some((x, i) => x !== parts[i])) return out.join(' · '); }
  // Textbitar runt inskjutna värden: byt kända fraser i texten
  let f = s; for (const [a, b] of TRF) if (f.includes(a)) f = f.split(a).join(b);
  if (f !== s) return f;
  MISSING.add(s); return null;
}
const trQuiet = (x) => { const k = String(x).replace(/\s+/g, ' ').trim(); const had = MISSING.has(k); const out = tr(x); if (!had) MISSING.delete(k); return out; };
const trS = (s) => (EN ? tr(s) ?? s : s); // för text i kod, t.ex. sidtitlar
function trNode(root) {
  if (!TR) return;
  if (root.nodeType === 3) { trText(root); return; }
  if (root.nodeType !== 1 || root.closest?.(SKIP_SEL)) return;
  trAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP_SEL) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let n; while ((n = w.nextNode())) { if (n.nodeType === 3) trText(n); else trAttrs(n); }
}
function trText(t) {
  const v = t.nodeValue; if (!v || !v.trim() || t.parentElement?.closest(SKIP_SEL)) return;
  if (!/[A-Za-zÅÄÖåäöÉé]/.test(v)) { NUM_RX.lastIndex = 0; const nv = v.replace(NUM_RX, fixNum); if (nv !== v) t.nodeValue = nv; return; }
  const out = tr(v); if (out == null || out === v.trim()) return;
  if (DONE.size > 5000) DONE.clear(); DONE.add(out.replace(/\s+/g, ' ').trim());
  const lead = v.match(/^\s*/)[0]; const trail = v.match(/\s*$/)[0];
  t.nodeValue = lead + out + trail;
}
function trAttrs(el) {
  for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const out = tr(v); if (out != null && out !== v) el.setAttribute(a, out); } }
  if (el.tagName === 'OPTION' || el.tagName === 'BUTTON') { /* text sköts av textnoderna */ }
}
async function startI18n() {
  if (!EN) return;
  try {
    const mod = await import(new URL('./en.js', import.meta.url).href + new URL(import.meta.url).search);
    TR = mod.default; TRX = mod.RX ? mod.RX(trQuiet) : []; TRF = (mod.FRAG || []).slice().sort((a, b) => b[0].length - a[0].length);
  } catch (e) { console.warn('[i18n]', e); return; }
  trNode(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trAttrs(m.target);
      else m.addedNodes.forEach(trNode);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
function setLang(l) { try { localStorage.setItem('mk-lang', l); } catch { /* privat läge */ } if (ACC.user) { setProfil({ sprak: l }); Promise.race([saveNow(), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).finally(() => location.reload()); return; } location.reload(); }
const langSwitch = () => `<div class="lang-switch" role="group" aria-label="${EN ? 'Language' : 'Språk'}" data-noi18n>
  <button type="button" data-lang="sv" aria-pressed="${!EN}" title="Svenska"><span>SV</span></button><button type="button" data-lang="en" aria-pressed="${EN}" title="English"><span>EN</span></button></div>`;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== LANG) setLang(b.dataset.lang); });
// Utseende: mörkt, ljust eller som telefonen. Startsidan är alltid mörk. Valet sparas i webbläsaren.
const THEMES = [['dark', 'Mörkt', 'Dark'], ['light', 'Ljust', 'Light'], ['auto', 'Som telefonen', 'Auto']];
const themePick = () => { const v = readLS('mk-theme', 'dark'); return THEMES.some((t) => t[0] === v) ? v : 'dark'; };
const LIGHT_MQ = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
function applyTheme() {
  const p = themePick();
  let t = p === 'auto' ? (LIGHT_MQ && LIGHT_MQ.matches ? 'light' : 'dark') : p;
  if (document.body.classList.contains('landing')) t = 'dark';
  if (document.documentElement.dataset.theme !== t) document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'light' ? '#F7F7F8' : '#08090C';
  document.querySelectorAll('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === p)));
}
const themeSwitch = (short) => `<div class="theme-switch" role="group" aria-label="${EN ? 'Appearance' : 'Utseende'}" data-noi18n>${THEMES.map(([k, sv, en]) => `<button type="button" data-theme-set="${k}" aria-pressed="${themePick() === k}">${short && k === 'auto' ? 'Auto' : (EN ? en : sv)}</button>`).join('')}</div>`;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-set]'); if (b) { writeLS('mk-theme', b.dataset.themeSet); if (ACC.user) setProfil({ tema: b.dataset.themeSet }); applyTheme(); } });
LIGHT_MQ?.addEventListener?.('change', () => { if (themePick() === 'auto') applyTheme(); });


/* ================= Översikt C2: saldo, största innehav, marknader, snabb riskkoll, nästa händelse och nyheter =================
   Allt räknas från riktiga kurser. Saknas något skrivs det ut. */
const C2_MK = {
  index: [['^OMX', 'OMXS30', 'Stockholm', 'VOLV-B.ST'], ['^GSPC', 'S&P 500', 'USA', 'AAPL'], ['^IXIC', 'Nasdaq', 'USA', 'AAPL'], ['^GDAXI', 'DAX', 'Tyskland', 'SAP.DE'], ['^FTSE', 'FTSE 100', 'London', 'HSBA.L']],
  valuta: [['USDSEK=X', 'USD/SEK', 'Valuta'], ['EURSEK=X', 'EUR/SEK', 'Valuta'], ['NOKSEK=X', 'NOK/SEK', 'Valuta'], ['GBPSEK=X', 'GBP/SEK', 'Valuta']],
  ravaror: [['GC=F', 'Guld', 'Råvara, USD'], ['SI=F', 'Silver', 'Råvara, USD'], ['BZ=F', 'Olja, Brent', 'Råvara, USD'], ['HG=F', 'Koppar', 'Råvara, USD']]
};
const C2_PER = [['1m', '1 m'], ['6m', '6 m'], ['1y', '1 år'], ['all', 'Allt']];
const c2Spark = (pts, w = 200, h = 40, col = 'var(--acc)', fill = true) => {
  const v = (pts || []).map((p) => p[1]).filter((x) => x != null); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v); const id = 'c2g' + Math.random().toString(36).slice(2, 8);
  const d = v.map((y, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * w).toFixed(1)} ${(3 + (1 - (y - lo) / ((hi - lo) || 1)) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="c2-sp" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${fill ? `<path d="${d} L${w} ${h} L0 ${h} Z" fill="url(#${id})"/>` : ''}<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
};
const c2Meter = (v) => `<span class="c2-meter"><i style="left:${(((v ?? 1) - 1) / 9 * 100).toFixed(0)}%;border-color:var(--${LV[lvlOf(Math.round(v ?? 1))].c})"></i></span>`;
// Bolagsrisk och kursrisk ur riskkollens delar, samma uppdelning som på bolagssidan
const c2Split = (s) => { const f = s?.faktorer || []; const lv = Object.fromEntries(f.map(([n, l]) => [n, l]));
  return { b: r6Score(R6_B.filter((n) => lv[n]).map((n) => lv[n])), k: r6Score(R6_K.filter((n) => lv[n]).map((n) => lv[n])) }; };

function viewOversiktMin() {
  const b = borsStatus('VOLV-B.ST');
  return `
  ${topbar([['Översikt', '/oversikt']])}
  <div class="c2-head">
    <div><h1>${esc(nGreet())}${locked() && isDemo() ? ' <span class="pill outline ov-expill">Exempel</span>' : ''}</h1><span class="small muted" id="market-status">${EN ? 'Fetching the market …' : 'Hämtar marknaden …'}</span></div>
    <span class="n-pill ${b.kod}" id="c2-bors"><i></i>${esc(b.bors)} ${b.kod === 'oppen' ? (EN ? 'open' : 'öppen') : '· ' + esc(b.txt)}</span>
  </div>
  ${guestBar()}
  ${installBanner()}
  <div class="c2">
    <div class="c2-left">
    <section class="b-card c2-bal">
      <div class="b-ch"><h2 class="b-lbl">${EN ? 'My balance' : 'Mitt saldo'}</h2><button type="button" class="c2-hidebtn" data-c2hide>${EN ? 'Hide amounts' : 'Dölj belopp'}</button></div>
      <div class="c2-val"><b class="num c2-money" id="k-tot">–</b><span>${cur('SEK')}</span></div>
      <div class="c2-badges"><span class="c2-badge" id="k-day">…</span><span class="c2-badge" id="k-since"></span></div>
      <div class="c2-stats"><div><span>${EN ? 'Invested' : 'Insatt'}</span><b class="num c2-money" id="c2-ins">–</b></div><div><span>${EN ? 'vs OMXS30' : 'Mot OMXS30'}${tip('Mot OMXS30')}</span><b class="num" id="c2-cmp">…</b></div><div><span>${EN ? 'Risk check' : 'Riskkoll'}</span><b class="num" id="c2-risk">–</b></div></div>
      <div class="c2-chead"><h3 class="b-lbl">${EN ? 'Value over time' : 'Värdeutveckling'}</h3><div class="b-segc" role="tablist" aria-label="Period">${C2_PER.map(([k, l]) => `<button type="button" role="tab" data-nper="${k}" aria-selected="${k === '1m'}">${l}</button>`).join('')}</div></div>
      <div id="n-chart" class="n-chart c2-chart">${loading(EN ? 'Loading …' : 'Hämtar kurser …')}</div><div class="b-xt num" id="n-axis"></div>
      <div class="c2-hilo small" id="c2-hilo"></div>
    </section>
    <section class="b-card c2-next" id="c2-next"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Next event' : 'Nästa händelse'}</h2><a class="b-more" href="/portfolj?flik=kalender" data-link>${EN ? 'Calendar' : 'Kalender'}</a></div><div id="c2-nextb">${loading()}</div></section>
    <section class="b-card c2-news"><div class="b-ch"><h2 class="b-lbl">${EN ? 'News about your stocks' : 'Nyheter om dina aktier'}</h2><a class="b-more" href="/nyheter" data-link>${EN ? 'All news' : 'Alla nyheter'}</a></div><div class="c2-ncards" id="c2-news">${loading(EN ? 'Loading news …' : 'Hämtar nyheter …')}</div></section>
    </div>
    <div class="c2-right">
      <div class="c2-toph"><h2 class="b-lbl">${EN ? 'Largest holdings' : 'Största innehav'}</h2><a class="b-more" href="/portfolj?flik=innehav" data-link id="c2-all">${EN ? 'Show all' : 'Visa alla'}</a></div>
      <div class="c2-top" id="c2-top">${loading()}</div>
      <div class="c2-mid">
        <section class="b-card c2-mk"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Markets' : 'Marknader'}</h2><div class="b-segc" role="tablist" aria-label="Marknader">${[['index', 'Index'], ['valuta', EN ? 'Currency' : 'Valuta'], ['ravaror', EN ? 'Commodities' : 'Råvaror']].map(([k, l], i) => `<button type="button" role="tab" data-c2mk="${k}" aria-selected="${i === 0}">${l}</button>`).join('')}</div></div>
          <div id="c2-mk">${loading()}</div><p class="b-src" id="c2-mk-s"></p></section>
        <section class="b-card c2-quick"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Quick risk check' : 'Snabb riskkoll'}${tip('Riskkoll')}</h2></div>
          <form class="c2-qsearch" data-c2q><input type="search" id="c2-qin" placeholder="${EN ? 'Search a company' : 'Sök ett bolag'}" autocomplete="off" aria-label="${EN ? 'Search a company' : 'Sök ett bolag'}"><div class="c2-qres" id="c2-qres"></div></form>
          <div id="c2-qbox">${loading()}</div>
          <div class="c2-qmine" id="c2-qmine"></div></section>
      </div>
    </div>
  </div>
  ${footer()}`;
}

async function mountOversiktMin() {
  const port = getPort(); const { all } = mySyms();
  const mkSyms = Object.values(C2_MK).flat().map((m) => m[0]);
  const quotes = await getQuotes([...new Set([...mkSyms, ...all.slice(0, 30)])]);
  if (!$('.c2')) return;
  $('#market-status').textContent = quotes.__hamtad ? `${new Date().toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long' })} · ${EN ? 'updated' : 'uppdaterad'} ${clock(quotes.__hamtad)}` : errText(quotes.__error);
  // Dölj belopp, sparas i webbläsaren
  const hideKey = 'mk-c2-hide'; const setHide = (on) => { document.querySelector('.c2')?.classList.toggle('c2-hidden', on); const b = $('[data-c2hide]'); if (b) b.textContent = on ? (EN ? 'Show amounts' : 'Visa belopp') : (EN ? 'Hide amounts' : 'Dölj belopp'); };
  setHide(!!readLS(hideKey, false));
  $('[data-c2hide]').addEventListener('click', () => { const on = !readLS(hideKey, false); writeLS(hideKey, on); setHide(on); });

  /* ---- Marknader ---- */
  const mkCharts = {};
  let mkTab = 'index';
  const drawMk = async () => {
    const box = $('#c2-mk'); if (!box) return; const list = C2_MK[mkTab];
    const rows = list.map(([s, n, sub, proxy]) => { const q = quotes[s]; const st = proxy ? borsStatus(proxy) : null;
      return `<a class="c2-mrow" href="/bolag/${encodeURIComponent(s)}" data-link><span><b>${esc(n)}</b><span class="small faint">${esc(sub)}${st && st.kod !== 'oppen' ? ' · ' + (EN ? 'closed' : 'stängd') : ''}</span></span><span class="c2-msp" data-c2sp="${esc(s)}">${mkCharts[s] ? c2Spark(mkCharts[s], 96, 26, q?.d1 < 0 ? 'var(--down)' : 'var(--up)') : ''}</span>
        <span class="r"><b class="num">${q?.kurs != null ? esc(kr(q.kurs)) : `<span class="faint">${EN ? 'missing' : 'saknas'}</span>`}</b><span class="num small ${tone(q?.d1)}">${q?.d1 != null ? pct(q.d1) : ''}</span></span></a>`; }).join('');
    box.innerHTML = rows;
    const us = borsStatus('AAPL'); $('#c2-mk-s').textContent = us.kod === 'oppen' ? (EN ? 'USA is open.' : 'USA är öppet.') : us.kod === 'fore' ? `USA ${us.txt.toLowerCase()}.` : (EN ? 'USA is closed.' : 'USA är stängt.');
    const need = list.map((m) => m[0]).filter((s) => !mkCharts[s]);
    const cs = await Promise.all(need.map((s) => api(`/api/chart?s=${encodeURIComponent(s)}&r=1m`, 30 * 60e3).catch(() => null)));
    need.forEach((s, i) => { mkCharts[s] = closesByDay(cs[i]?.punkter); });
    list.forEach(([s]) => { const el = document.querySelector(`[data-c2sp="${CSS.escape(s)}"]`); const q = quotes[s]; if (el && mkCharts[s]?.length > 1) el.innerHTML = c2Spark(mkCharts[s], 96, 26, q?.d1 < 0 ? 'var(--down)' : 'var(--up)'); });
  };
  $('.c2-mk').addEventListener('click', (e) => { const b = e.target.closest('[data-c2mk]'); if (!b) return; mkTab = b.dataset.c2mk; $('.c2-mk').querySelectorAll('[data-c2mk]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); drawMk(); });
  drawMk();

  /* ---- Nyheter och nästa händelse ---- */
  const newsP = all.length ? getMyNews().catch(() => ({ ok: false, items: [] })) : Promise.resolve({ ok: true, items: [] });
  c2News(newsP, all); c2Next(all, port);

  /* ---- Portföljen ---- */
  const holdIds = ['#k-tot', '#k-day', '#k-since', '#c2-ins', '#c2-cmp', '#c2-risk'];
  if (!port.length) {
    holdIds.forEach((id) => { const el = $(id); if (el) el.textContent = id === '#k-tot' ? '0' : '–'; });
    $('#k-day').textContent = EN ? 'No purchases yet' : 'Inga köp än';
    $('#n-chart').innerHTML = `<p class="b-note">${EN ? 'The chart shows the value of your portfolio when you have added purchases.' : 'Kurvan visar värdet på din portfölj när du har lagt in köp.'}</p><div class="chips"><a class="btn small" href="/portfolj?flik=kop" data-link>${EN ? 'Add a purchase' : 'Lägg till ett köp'}</a>${locked() ? demoBtn() : ''}</div>`;
    $('#c2-top').innerHTML = `<p class="b-note">${EN ? 'Your largest stocks show up here when you have added purchases.' : 'Dina största aktier visas här när du har lagt in köp.'}</p>`;
    c2Quick(null, quotes); return;
  }
  let pd; try { pd = await pfData(port); } catch { pd = null; }
  if (!$('.c2')) return;
  if (!pd) { $('#n-chart').innerHTML = `<p class="b-note">${EN ? 'The prices could not be fetched right now. Try again in a while.' : 'Kurserna kunde inte hämtas just nu. Prova igen om en stund.'}</p>`; return; }
  const chg = pd.day.change;
  $('#k-tot').textContent = pd.tot ? nf(pd.tot, 0) : '–';
  const dayEl = $('#k-day');
  dayEl.className = 'c2-badge ' + tone(chg); dayEl.textContent = pd.refDag ? `${Math.round(chg) ? krDiff(chg) : '0 ' + cur('SEK')} ${pd.dagIdag ? (EN ? 'today' : 'i dag') : (EN ? 'last trading day' : 'senaste börsdagen')}${pd.day.pct != null ? ' · ' + pctDiff(pd.day.pct) : ''}` : (EN ? 'Prices missing' : 'Kurser saknas');
  const sEl = $('#k-since'); if (pd.vinst != null) { sEl.className = 'c2-badge ' + tone(pd.vinst); sEl.textContent = `${krDiff(pd.vinst)} ${EN ? 'since purchase' : 'sedan köp'}`; } else sEl.remove();
  $('#c2-ins').textContent = pd.kandaInsatt ? sekBig(pd.insatt) : '–';
  if (pd.risk != null) { const lv = LV[lvlOf(Math.round(pd.risk))]; $('#c2-risk').innerHTML = `<span class="${lv.c}">${nf(pd.risk, 1)} ${EN ? 'of' : 'av'} 10</span>`; }
  const n = pd.hold.length; $('#c2-all').textContent = `${EN ? 'Show all' : 'Visa alla'} ${n}`;
  c2Top(pd); c2Quick(pd, quotes);

  // Kurvan och jämförelsen med OMXS30
  const cache = { buys: pd.buys, valOf: pd.valOf, quotes: pd.quotes, fxNow: pd.fxNow, tot: pd.tot, insatt: pd.insatt };
  const serP = pfSeries(cache).catch(() => ({ error: 'fetch' }));
  const first = pd.buys.filter((b) => b.tid).map((b) => new Date(b.tid).getTime()).sort((a, b) => a - b)[0];
  const firstIso = first ? sthlmDay(first) : sthlmDay(Date.now());
  const omxFrom = [firstIso, sthlmDay(Date.now() - 400 * 864e5)].sort()[0];
  const omxP = api(`/api/chart?s=${encodeURIComponent('^OMX')}&from=${omxFrom}`, 30 * 60e3).then((c) => closesByDay(c?.punkter)).catch(() => []);
  Promise.all([serP, omxP]).then(([ser, omx]) => { const st = pfStats(ser, omx, pd.day); const el = $('#c2-cmp'); if (!el) return;
    if (st.ok && st.omxStart != null) { const d = st.twrStart - st.omxStart; el.innerHTML = `<span class="${tone(d)}">${ppDiff(d)} ${EN ? 'pp' : 'p.e.'}</span>`; } else el.innerHTML = `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`; });
  let per = '1m'; let ser = null;
  const draw = () => {
    const el = $('#n-chart'); if (!el) return;
    if (!ser) { el.innerHTML = loading(EN ? 'Loading the history …' : 'Hämtar historiken …'); return; }
    if (ser.error) { el.innerHTML = `<p class="b-note">${ser.error === 'nobuys' ? (EN ? 'The chart needs purchases with a date.' : 'Kurvan kräver köp med datum.') : ser.error === 'fetch' ? (EN ? 'The prices for the chart could not be fetched right now.' : 'Kurserna för kurvan kunde inte hämtas just nu.') : (EN ? 'The chart appears when there are at least two days of prices.' : 'Kurvan visas när det finns minst två dagars kurser.')}</p>`; $('#n-axis').innerHTML = ''; $('#c2-hilo').innerHTML = ''; return; }
    const V = rangeCut(ser.value, per, ser.tNow); const I = rangeCut(ser.invested, per, ser.tNow);
    if (V.length < 2) { el.innerHTML = `<p class="b-note">${EN ? 'Too few days in the period.' : 'För få dagar i perioden.'}</p>`; return; }
    nDraw(el, V, { invested: I, money: true });
    const d = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' });
    $('#n-axis').innerHTML = `<span>${esc(d(V[0][0]))}</span><span></span><span>${EN ? 'Today' : 'I dag'}</span>`;
    const hi = V.reduce((a, p) => (p[1] > a[1] ? p : a)), lo = V.reduce((a, p) => (p[1] < a[1] ? p : a));
    $('#c2-hilo').innerHTML = `<span>${EN ? 'High' : 'Högst'} <b class="num c2-money">${sekBig(hi[1])}</b> ${esc(d(hi[0]))}</span><span>${EN ? 'Low' : 'Lägst'} <b class="num c2-money">${sekBig(lo[1])}</b> ${esc(d(lo[0]))}</span>`;
  };
  $('.c2-bal').addEventListener('click', (e) => { const b = e.target.closest('[data-nper]'); if (!b) return; per = b.dataset.nper; $('.c2-bal').querySelectorAll('[data-nper]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); draw(); });
  draw(); serP.then((x) => { ser = x; draw(); });
}

// Största innehav: fyra kort med kurva för senaste månaden
async function c2Top(pd) {
  const el = $('#c2-top'); if (!el) return;
  const hv = pd.hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde).slice(0, 4); const tot = pd.tot || 0;
  if (!hv.length) { el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing right now.' : 'Kurserna saknas just nu.'}</p>`; return; }
  const card = (h, i, pts) => { const m1 = pts?.length > 1 ? pts[pts.length - 1][1] / pts[0][1] - 1 : null;
    return `<a class="b-card c2-hc ${i === 0 ? 'on' : ''}" href="/bolag/${encodeURIComponent(h.sym)}" data-link>
      <span class="c2-hn"><span class="n-av">${esc(short(h.sym))}${symFlag(h.sym, 'on-avatar')}</span><span><b>${esc(ovName(h.sym))}</b><span class="small faint num">${esc(short(h.sym))} · ${tot ? nf((h.varde / tot) * 100, 0) : '–'} %</span></span></span>
      <b class="num c2-hv c2-money">${sekBig(h.varde)}</b>
      <span class="c2-hs small num"><span class="${h.raknas && h.d1Dag != null ? tone(h.d1Dag) : 'faint'}">${h.raknas && h.d1Dag != null ? (EN ? 'Today ' : 'I dag ') + pct(h.d1Dag, 1) : (EN ? 'Not traded today' : 'Ingen handel i dag')}</span><span class="${tone(h.vinst)} c2-money">${h.vinst != null ? krDiff(h.vinst) : ''}</span></span>
      <span class="c2-hsp">${pts ? c2Spark(pts, 200, 38, m1 != null && m1 < 0 ? 'var(--down)' : 'var(--up)') : ''}</span></a>`; };
  el.innerHTML = hv.map((h, i) => card(h, i, null)).join('');
  const cs = await Promise.all(hv.map((h) => api(`/api/chart?s=${encodeURIComponent(h.sym)}&r=1m`, 30 * 60e3).catch(() => null)));
  if (!$('#c2-top')) return;
  el.innerHTML = hv.map((h, i) => card(h, i, closesByDay(cs[i]?.punkter))).join('');
}

// Snabb riskkoll: sök ett bolag eller tryck på ett av dina innehav
async function c2Quick(pd, quotes) {
  const box = $('#c2-qbox'); if (!box) return;
  const mine = pd ? pd.hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde) : [];
  const show = async (sym) => {
    box.innerHTML = loading();
    const [s, q] = await Promise.all([getStock(sym).catch(() => null), getQuotes([sym]).then((x) => x[sym]).catch(() => null)]);
    if (!$('#c2-qbox')) return;
    if (!s || s.error) { box.innerHTML = `<p class="b-note">${EN ? 'The company could not be fetched right now.' : 'Bolaget kunde inte hämtas just nu.'}</p>`; return; }
    const p = s.poang; const lv = p != null ? LV[lvlOf(p)] : null; const sp = c2Split(s);
    box.innerHTML = `<a class="c2-qco" href="/bolag/${encodeURIComponent(sym)}" data-link><span class="n-av">${esc(short(sym))}${symFlag(sym, 'on-avatar')}</span><span><b>${esc(ovName(sym))}</b><span class="small num"><span class="muted">${q?.kurs != null ? esc(kr(q.kurs)) + ' ' + esc(cur(q.valuta)) : ''}</span> <span class="${tone(q?.d1)}">${q?.d1 != null ? pct(q.d1) : ''}</span></span></span></a>
      <div class="c2-qarrow" aria-hidden="true">${svg('arrow', 12)}</div>
      <div class="c2-qres2 ${lv ? lv.c : ''}"><span class="small muted">${EN ? 'Risk check' : 'Riskkoll'}</span>
        ${p != null ? `<div class="c2-qsc"><b class="num">${p}</b><span class="muted">${EN ? 'of 10' : 'av 10'} · ${lv.t.toLowerCase()} risk</span></div>${c2Meter(p)}
        <span class="small muted">${EN ? 'Company' : 'Bolag'} ${sp.b ?? '–'} · ${EN ? 'Price' : 'Kurs'} ${sp.k ?? '–'}</span>` : `<p class="b-note">${EN ? 'Too few key figures for a risk check.' : 'För få nyckeltal för en riskkoll.'}</p>`}</div>
      <a class="btn c2-qbtn" href="/bolag/${encodeURIComponent(sym)}?flik=risk" data-link>${EN ? 'Open the full risk check' : 'Öppna hela riskkollen'}</a>`;
  };
  const mineEl = $('#c2-qmine');
  if (mine.length && mineEl) mineEl.innerHTML = `<span class="small muted">${EN ? 'Your holdings' : 'Dina innehav'}</span><div class="c2-qchips">${mine.slice(0, 5).map((h) => `<button type="button" data-c2qs="${esc(h.sym)}"><span>${esc(short(h.sym))}</span><b class="num ${h.poang != null ? LV[lvlOf(h.poang)].c : 'faint'}">${h.poang ?? '–'}</b></button>`).join('')}</div>`;
  mineEl?.addEventListener('click', (e) => { const b = e.target.closest('[data-c2qs]'); if (b) show(b.dataset.c2qs); });
  // Sök
  const inp = $('#c2-qin'); const res = $('#c2-qres'); let timer;
  const find = async () => { const t = inp.value.trim(); if (t.length < 2) { res.innerHTML = ''; return; }
    const r = await api('/api/search?q=' + encodeURIComponent(t), 60 * 60e3); if (t !== inp.value.trim()) return;
    res.innerHTML = (r?.results || []).slice(0, 5).map((x) => `<button type="button" data-c2qs="${esc(x.sym)}" data-namn="${esc(x.namn)}">${av(x.sym, null, x.namn)}<span>${esc(x.namn)}<span class="small faint"> ${esc(x.sym)}</span></span></button>`).join(''); };
  inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 300); });
  $('[data-c2q]').addEventListener('submit', (e) => { e.preventDefault(); res.querySelector('button')?.click(); });
  res.addEventListener('click', (e) => { const b = e.target.closest('[data-c2qs]'); if (!b) return; rememberName(b.dataset.c2qs, b.dataset.namn); inp.value = ''; res.innerHTML = ''; show(b.dataset.c2qs); });
  show(mine[0]?.sym || getWatch()[0] || 'VOLV-B.ST');
}

// Nästa händelse: den närmaste rapporten eller utdelningen i dina aktier, med nedräkning
async function c2Next(all, port) {
  const el = $('#c2-nextb'); if (!el) return;
  if (!all.length) { el.innerHTML = `<p class="b-note">${EN ? 'Watch some stocks or add your purchases, and their reports and dividends show up here.' : 'Bevaka några aktier eller lägg in dina köp, så visas deras rapporter och utdelningar här.'}</p>`; return; }
  const kal = await getKalender(all).catch(() => null); if (!$('#c2-nextb')) return;
  if (!kal) { el.innerHTML = `<p class="b-note">${EN ? 'The calendar could not be fetched right now.' : 'Kalendern kunde inte hämtas just nu.'}</p>`; return; }
  const owned = new Set(port.map((x) => x.sym));
  const ev = events(kal, 0, 120); const mineFirst = [...ev.filter((e) => owned.has(e.k.sym)), ...ev.filter((e) => !owned.has(e.k.sym))];
  if (!ev.length) { el.innerHTML = `<p class="b-note">${EN ? 'No reports or dividends in your stocks the next four months.' : 'Inga rapporter eller utdelningar i dina aktier de närmaste fyra månaderna.'}</p>`; return; }
  const e = mineFirst.slice(0, 6).sort((a, b) => a.dag.localeCompare(b.dag))[0]; const n = daysTo(e.dag); const nm = ovName(e.k.sym);
  const t = e.typ === 'rapport' ? (EN ? `${nm} reports` : `${nm} lämnar rapport`) : e.typ === 'ex' ? (EN ? `${nm} trades without dividend` : `${nm} handlas utan utdelning`) : (EN ? `${nm} pays the dividend` : `${nm} betalar ut utdelningen`);
  const sub = [new Date(e.dag + 'T12:00:00').toLocaleDateString(L, { day: 'numeric', month: 'long' }), e.typ !== 'rapport' && e.k.utdelningPerAktie ? `${bn(e.k.utdelningPerAktie, 2)} ${cur(e.k.valuta)} ${EN ? 'per share and year' : 'per aktie och år'}` : '', e.typ === 'rapport' && e.k.rapportUppskattad ? (EN ? 'preliminary date' : 'preliminärt datum') : '', owned.has(e.k.sym) ? (EN ? 'you own the stock' : 'du äger aktien') : (EN ? 'watched' : 'bevakad')].filter(Boolean).join(' · ');
  const rest = mineFirst.filter((x) => x !== e).sort((a, b) => a.dag.localeCompare(b.dag)).slice(0, 2);
  el.innerHTML = `<div class="c2-cd"><b class="num">${n}</b><span>${n === 0 ? (EN ? 'today' : 'i dag') : n === 1 ? (EN ? 'day left' : 'dag kvar') : (EN ? 'days left' : 'dagar kvar')}</span></div>
    <a class="c2-ev" href="/bolag/${encodeURIComponent(e.k.sym)}?flik=${e.typ === 'rapport' ? 'rapporter' : 'kalender'}" data-link><b>${esc(t)}</b><span class="small">${esc(sub)}</span></a>
    ${rest.length ? `<div class="c2-evr small">${rest.map((x) => `<span><span class="faint">${esc(new Date(x.dag + 'T12:00:00').toLocaleDateString(L, { day: 'numeric', month: 'short' }))}</span> ${esc(ovName(x.k.sym))} ${esc(x.typ === 'rapport' ? (EN ? 'report' : 'rapport') : x.typ === 'ex' ? (EN ? 'ex-date' : 'x-dag') : (EN ? 'dividend' : 'utdelning'))}</span>`).join('')}</div>` : ''}`;
}

// Nyheter om dina aktier som tre kort
async function c2News(newsP, all) {
  const el = $('#c2-news'); if (!el) return;
  let items = [];
  if (all.length) { const d = await newsP; if (!$('#c2-news')) return; if (d.ok === false && !d.items.length) { el.innerHTML = `<p class="b-note">${EN ? 'The news could not be fetched right now.' : 'Nyheterna kunde inte hämtas just nu.'}</p>`; return; } items = d.items.slice().sort((a, b) => b.poang - a.poang || String(b.datum).localeCompare(String(a.datum))); }
  else { const se = await getNews('se'); if (!$('#c2-news')) return; items = se.items.length ? se.items : (await getNews('world')).items; }
  if (!items.length) { el.innerHTML = `<p class="b-note">${EN ? 'No news about your stocks in the last two weeks.' : 'Inga nyheter om dina aktier de senaste två veckorna.'}</p>`; return; }
  el.innerHTML = items.slice(0, 3).map((n) => { const u = safeUrl(n.lank); return `<${u ? `a href="${esc(u)}" target="_blank" rel="noopener noreferrer"` : 'div'} class="c2-nc"><span class="c2-nch"><span class="small muted num">${esc(n.tidTxt)}</span>${n.min || n.bolagTxt ? `<span class="pill outline">${esc(n.min ? short(n.min) : n.bolagTxt)}</span>` : ''}</span><b class="c2-nt">${newsTitle(n)}</b><span class="small c2-ns">${esc(n.kalla || '')} ${u ? svg('ext', 11) : ''}</span></${u ? 'a' : 'div'}>`; }).join('');
}

/* ================= Översikt A2: portföljen överst, marknaden just nu, varför portföljen rörde sig och nyheter =================
   Allt räknas från riktiga kurser. Saknas något skrivs det ut. */
const A2_MK = [['sto', '^OMX', 'OMXS30'], ['fra', '^GDAXI', 'DAX'], ['lon', '^FTSE', 'FTSE 100'], ['nyc', '^GSPC', 'S&P 500'], ['nyc', '^IXIC', 'Nasdaq'], ['tyo', '^N225', 'Nikkei 225']];
const A2_PER = [['1d', EN ? 'Today' : 'I dag'], ['1w', EN ? '1 w' : '1 v'], ['1m', '1 m'], ['1y', EN ? '1 y' : '1 år'], ['all', EN ? 'All' : 'Allt']];
const a2Mk = (id) => W_MK.find((m) => m.id === id);
const a2Names = (arr) => { const n = arr.map((h) => ovName(h.sym)); const a = n.slice(0, 3); const more = n.length - a.length;
  const and = EN ? ' and ' : ' och '; return more > 0 ? `${a.join(', ')}${and}${more} ${EN ? 'more' : 'till'}` : a.length > 1 ? `${a.slice(0, -1).join(', ')}${and}${a[a.length - 1]}` : a[0] || ''; };
// En mening om läget just nu: Europa, New York och Asien
function a2Say(q) {
  const wd = wHm('Europe/Stockholm').wd;
  if (wd === 'Sat' || wd === 'Sun') return EN ? 'It is the weekend and the markets are closed. The figures are from the last trading day.' : 'Det är helg och börserna är stängda. Siffrorna är från senaste börsdagen.';
  const part = (id, sym, idx, area, areaOpen) => { const m = a2Mk(id); const s = wStatus(m, q[sym]); const d = q[sym]?.d1; const v = d != null ? pct(d) : '';
    if (s.open) return areaOpen(v);
    if (wHm(m.tz).hm < m.open) return EN ? `${area} opens ${s.seOpen}.` : `${area} öppnar ${s.seOpen}.`;
    return EN ? `${area} has closed for the day${v ? `, ${idx} ended ${v}` : ''}.` : `${area} har stängt för dagen${v ? `, ${idx} slutade ${v}` : ''}.`; };
  const eu = ['^OMX', '^GDAXI', '^FTSE'].map((s) => q[s]?.d1).filter((v) => v != null);
  const dir = eu.length && eu.every((v) => v > 0) ? (EN ? 'moving up' : 'går uppåt') : eu.length && eu.every((v) => v < 0) ? (EN ? 'moving down' : 'går nedåt') : (EN ? 'moving in different directions' : 'går åt olika håll');
  return [
    part('sto', '^OMX', 'OMXS30', EN ? 'Europe' : 'Europa', () => (EN ? `Stockholm and the rest of Europe are open and ${dir}.` : `Stockholm och resten av Europa är öppna och ${dir}.`)),
    part('nyc', '^GSPC', 'S&P 500', 'New York', (v) => (EN ? `New York is open, S&P 500 ${v}.` : `New York är öppet, S&P 500 ${v}.`)),
    part('tyo', '^N225', 'Nikkei', EN ? 'Asia' : 'Asien', (v) => (EN ? `Tokyo is open, Nikkei ${v}.` : `Tokyo är öppet, Nikkei ${v}.`))
  ].join(' ');
}
// Riskkollen sparas en gång per dag så att vi kan visa om den har ändrats sedan i går
function a2RiskHist(v) {
  const key = 'mk-risk-dag'; const today = sthlmDay(Date.now()); let o = readLS(key, null);
  if (!o || o.d !== today) o = { d: today, v, pd: o?.d || null, pv: o?.v ?? null }; else o.v = v;
  writeLS(key, o);
  if (o.pv == null) return '';
  const a = Math.round(v * 10) / 10, b = Math.round(o.pv * 10) / 10;
  const when = daysTo(o.pd) === -1 ? (EN ? 'yesterday' : 'i går') : new Date(o.pd + 'T12:00:00').toLocaleDateString(L, { day: 'numeric', month: 'short' });
  return a === b ? (EN ? `same as ${when}` : `samma som ${when}`) : a > b ? (EN ? `up from ${nf(b, 1)} ${when}` : `upp från ${nf(b, 1)} ${when}`) : (EN ? `down from ${nf(b, 1)} ${when}` : `ner från ${nf(b, 1)} ${when}`);
}

function viewOversiktA2() {
  return `
  ${topbar([['Översikt', '/oversikt']])}
  <div class="a2-top"><span class="small muted" id="market-status">${EN ? 'Fetching the market …' : 'Hämtar marknaden …'}</span>${locked() && isDemo() ? '<span class="pill outline">Exempel</span>' : ''}</div>
  ${guestBar()}
  ${installBanner()}
  <div class="a2">
    <section class="b-card a2-hero">
      <div class="a2-main">
        <div class="a2-h"><h1 class="b-lbl">${EN ? 'Your portfolio' : 'Din portfölj'}</h1><div class="b-segc" role="tablist" aria-label="Period">${A2_PER.map(([k, l]) => `<button type="button" role="tab" data-a2per="${k}" aria-selected="${k === '1d'}">${l}</button>`).join('')}</div></div>
        <div class="a2-val"><b class="num" id="a2-tot">–</b><span>${cur('SEK')}</span></div>
        <div class="a2-sub"><span class="num" id="a2-day">…</span><span class="num muted" id="a2-since"></span></div>
        <div id="a2-chart" class="n-chart a2-chart">${loading(EN ? 'Loading …' : 'Hämtar kurser …')}</div><div class="b-xt num" id="a2-axis"></div>
      </div>
      <div class="a2-side">
        <div class="a2-box" id="a2-risk"><span class="small muted">${EN ? 'Risk check' : 'Riskkoll'}${tip('Riskkoll')}</span><b class="num">–</b></div>
        <div class="a2-box" id="a2-cmp"><span class="small muted">${EN ? 'You vs OMXS30 today' : 'Du mot OMXS30 i dag'}</span><b class="num">…</b></div>
        <a class="a2-box" id="a2-next" href="/portfolj?flik=kalender" data-link><span class="small muted">${EN ? 'Next event' : 'Nästa händelse'}</span><b>…</b></a>
      </div>
    </section>
    <div class="a2-mh"><div><h2 class="b-lbl">${EN ? 'The market right now' : 'Marknaden just nu'}</h2><span class="small muted" id="a2-say"></span></div><a class="b-more" href="/varlden" data-link>${EN ? 'World' : 'Världen'}</a></div>
    <div class="a2-mk" id="a2-mk">${A2_MK.map(([id, s, n]) => `<a class="b-card a2-t" href="/bolag/${encodeURIComponent(s)}" data-link><span class="a2-tn"><b>${esc(n)}</b><b class="num" data-a2d="${esc(s)}"></b></span><span class="small muted a2-ts" data-a2s="${esc(s)}">${esc(a2Mk(id).city)}</span><span class="a2-tsp" data-a2sp="${esc(s)}"></span></a>`).join('')}</div>
    ${ACC.user ? `<section class="b-card a2-vakt"><div class="b-ch"><h2 class="b-lbl">Riskvakten${tip('Riskvakten')}<span class="pill a2-vn" id="a2-vn" hidden></span></h2><a class="b-more" href="/konto?flik=notiser" data-link>${EN ? 'Settings' : 'Ställ in'}</a></div><div id="a2-vakt">${loading()}</div></section>` : ''}
    <div class="a2-bot">
      <section class="b-card"><div class="b-ch"><h2 class="b-lbl" id="a2-whyh">${EN ? 'Why your portfolio moved today' : 'Därför rörde sig portföljen i dag'}</h2><a class="b-more" href="/portfolj?flik=dagen" data-link>${EN ? 'My portfolio' : 'Min portfölj'}</a></div><div id="a2-why">${loading()}</div></section>
      <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'News about your stocks' : 'Nyheter om dina aktier'}</h2><a class="b-more" href="/nyheter" data-link>${EN ? 'All' : 'Alla'}</a></div><div id="a2-news">${loading(EN ? 'Loading news …' : 'Hämtar nyheter …')}</div></section>
    </div>
  </div>
  ${footer()}`;
}

// Riskvakten på Översikt: det som ändrats i aktier man äger eller bevakar de senaste 14 dagarna
const VAKT_C = { risk: 'warn', insyn: 'info', blank: 'down', rapport: 'acc', utd: 'up' };
function drawVakt() {
  const el = $('#a2-vakt'); if (!el) return;
  const k = getKoll(); const from = Date.now() - 14 * dayMs; const seenTs = k.vaktSett || 0;
  const list = (Array.isArray(k.logg) ? k.logg : []).filter((x) => x.ts >= from).slice(0, 6);
  const nya = list.filter((x) => x.ts > seenTs).length; const b = $('#a2-vn'); if (b) { b.hidden = !nya; b.textContent = `${nya} ${EN ? 'new' : (nya === 1 ? 'ny' : 'nya')}`; }
  const ago = (t) => { const d = Math.floor((Date.now() - t) / dayMs); return d <= 0 ? `${EN ? 'today' : 'i dag'} ${clock(new Date(t).toISOString())}` : d === 1 ? (EN ? 'yesterday' : 'i går') : `${d} ${EN ? 'days ago' : 'dagar sedan'}`; };
  if (!mySyms().all.length) { el.innerHTML = `<p class="b-note">${EN ? 'Watch or buy a stock and Riskvakten starts keeping an eye on it.' : 'Bevaka eller lägg in en aktie, så börjar Riskvakten hålla koll på den.'}</p>`; return; }
  el.innerHTML = list.length ? `<div class="vakt">${list.map((x) => `<a class="vakt-r" href="${esc(x.href || '/oversikt')}" data-link><i class="vakt-d ${VAKT_C[x.typ] || ''}" aria-hidden="true"></i><span class="vakt-t"><b>${esc(x.rub)}</b><span class="small muted">${esc(x.txt)}</span></span><span class="small faint vakt-w">${x.ts > seenTs ? `<span class="pill vakt-ny">${EN ? 'New' : 'Ny'}</span>` : ''}${esc(ago(x.ts))}</span></a>`).join('')}</div>`
    : `<p class="b-note">${k.sett ? (EN ? 'Nothing has changed in your stocks in the last 14 days. Riskvakten checks the risk check, insider trades, short selling, reports and dividends.' : 'Inget har ändrats i dina aktier de senaste 14 dagarna. Riskvakten håller koll på riskkollen, insynsaffärer, blankning, rapporter och utdelningar.') : (EN ? 'Riskvakten is starting. The first time it saves how things are, then it tells you when something changes.' : 'Riskvakten startar nu. Första gången sparar den hur läget är, sedan säger den till när något ändras.')}</p>`;
  if (nya) setTimeout(() => { if ($('#a2-vakt')) writeLS(KKEY, { ...getKoll(), vaktSett: Date.now() }); }, 4000);
}
document.addEventListener('mk-vakt', drawVakt);

async function mountOversiktA2() {
  drawVakt(); checkKoll().catch(() => {});
  const port = getPort(); const { all } = mySyms();
  const mkSyms = A2_MK.map((m) => m[1]);
  const newsP = all.length ? getMyNews().catch(() => ({ ok: false, items: [] })) : Promise.resolve({ ok: true, items: [] });
  const quotes = await getQuotes(mkSyms);
  if (!$('.a2')) return;
  $('#market-status').textContent = quotes.__hamtad ? `${new Date().toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long' })} · ${EN ? 'updated' : 'uppdaterad'} ${clock(quotes.__hamtad)}` : errText(quotes.__error);

  /* ---- Marknaden just nu ---- */
  $('#a2-say').textContent = a2Say(quotes);
  for (const [id, s] of A2_MK) { const q = quotes[s]; const st = wStatus(a2Mk(id), q);
    const d = document.querySelector(`[data-a2d="${CSS.escape(s)}"]`); if (d) { d.textContent = q?.d1 != null ? pct(q.d1) : (EN ? 'missing' : 'saknas'); d.className = 'num ' + (q?.d1 != null ? tone(q.d1) : 'faint'); }
    const se = document.querySelector(`[data-a2s="${CSS.escape(s)}"]`); if (se) se.innerHTML = `<i class="a2-dot ${st.open ? 'on' : ''}"></i><span class="a2-city">${esc(a2Mk(id).city)}, </span>${st.open ? (EN ? 'open' : 'öppen') : (EN ? 'closed' : 'stängd')}`; }
  Promise.all(mkSyms.map((s) => api(`/api/chart?s=${encodeURIComponent(s)}&r=1d`, 5 * 60e3).catch(() => null))).then((cs) => mkSyms.forEach((s, i) => {
    const el = document.querySelector(`[data-a2sp="${CSS.escape(s)}"]`); const pts = cs[i]?.punkter || []; const q = quotes[s];
    if (el && pts.length > 1) el.innerHTML = c2Spark(pts, 200, 34, q?.d1 < 0 ? 'var(--down)' : 'var(--up)'); }));

  /* ---- Nyheter och nästa händelse ---- */
  a2News(newsP, all); a2Next(all, port);

  /* ---- Portföljen ---- */
  if (!port.length) {
    $('#a2-tot').textContent = '0'; $('#a2-day').textContent = EN ? 'No purchases yet' : 'Inga köp än';
    $('#a2-chart').innerHTML = `<p class="b-note">${EN ? 'The chart shows the value of your portfolio when you have added purchases.' : 'Kurvan visar värdet på din portfölj när du har lagt in köp.'}</p><div class="chips"><a class="btn small" href="/portfolj?flik=kop" data-link>${EN ? 'Add a purchase' : 'Lägg till ett köp'}</a>${locked() ? demoBtn() : ''}</div>`;
    $('#a2-why').innerHTML = `<p class="b-note">${EN ? 'Here you see which of your stocks moved your portfolio today.' : 'Här ser du vilka av dina aktier som flyttade portföljen i dag.'}</p>`;
    $('#a2-risk b').textContent = '–'; $('#a2-cmp b').textContent = '–'; return;
  }
  let pd; try { pd = await pfData(port); } catch { pd = null; }
  if (!$('.a2')) return;
  if (!pd) { $('#a2-chart').innerHTML = `<p class="b-note">${EN ? 'The prices could not be fetched right now. Try again in a while.' : 'Kurserna kunde inte hämtas just nu. Prova igen om en stund.'}</p>`; $('#a2-why').innerHTML = ''; return; }
  const items = pd.hold; const missing = items.filter((h) => h.missing); const allMissing = items.length && missing.length === items.length;
  const chg = pd.day.change; const dayLbl = pd.dagIdag ? (EN ? 'today' : 'i dag') : (EN ? 'last trading day' : 'senaste börsdagen');
  $('#a2-tot').textContent = pd.tot ? nf(pd.tot, 0) : '–';
  const dEl = $('#a2-day');
  if (allMissing || !pd.refDag) dEl.textContent = EN ? 'Prices missing' : 'Kurser saknas';
  else { dEl.className = 'num ' + tone(chg); dEl.textContent = `${Math.round(chg) ? krDiff(chg) : '0 ' + cur('SEK')}${pd.day.pct != null ? ` (${pctDiff(pd.day.pct)})` : ''} ${dayLbl}`; }
  if (pd.vinst != null) $('#a2-since').innerHTML = `${EN ? 'Total' : 'Totalt'} <b class="${tone(pd.vinst)}">${krDiff(pd.vinst)}${pd.insatt ? ` (${pctDiff((pd.vinst / pd.insatt) * 100)})` : ''}</b>`;

  // Riskkoll
  { const el = $('#a2-risk'); if (pd.risk != null) { const lv = LV[lvlOf(Math.round(pd.risk))]; const ch = a2RiskHist(pd.risk);
    el.innerHTML = `<span class="small muted">${EN ? 'Risk check' : 'Riskkoll'}${tip('Riskkoll')}</span><div class="a2-rk"><b class="num ${lv.c}">${nf(pd.risk, 1)}</b><span class="small muted">${EN ? 'of 10' : 'av 10'}, ${esc(lv.t.toLowerCase())} risk</span>${ch ? `<span class="small muted a2-rch">${esc(ch)}</span>` : ''}</div>${c2Meter(pd.risk)}`; }
    else el.innerHTML = `<span class="small muted">${EN ? 'Risk check' : 'Riskkoll'}</span><b class="faint">${EN ? 'Missing' : 'Saknas'}</b>`; }

  // Raderna: aktierna och valutan, hela kronor som summerar exakt till dagens resultat
  const stocks = items.filter((h) => h.idag != null && !h.missing);
  const fxRows = Object.entries(pd.day.fxEff || {}).map(([c, v]) => ({ fx: c, idag: v, pct: pd.fxD[c] ? (pd.fxD[c].F1 / pd.fxD[c].F0 - 1) * 100 : null }));
  const rows = [...stocks, ...fxRows].sort((a, b) => Math.abs(b.idag) - Math.abs(a.idag));
  { const target = Math.round(chg); const fl = rows.map((x) => Math.floor(x.idag)); let left = target - fl.reduce((a, v) => a + v, 0);
    const order = rows.map((x, i) => [x.idag - Math.floor(x.idag), i]).sort((a, b) => b[0] - a[0]);
    rows.forEach((x, i) => { x.kr = fl[i]; }); for (const [, i] of order) { if (left <= 0) break; rows[i].kr += 1; left -= 1; } }
  const notYet = items.filter((h) => h.idag == null && !h.missing);

  // Du mot OMXS30
  { const el = $('#a2-cmp'); const omx = quotes['^OMX'];
    const wait = notYet.filter((h) => borsStatus(h.sym, h.tid).kod === 'fore');
    const lbl = `<span class="a2-lg">${EN ? 'You vs ' : 'Du mot '}</span>OMXS30<span class="a2-lg">${pd.dagIdag ? (EN ? ' today' : ' i dag') : (EN ? ', last trading day' : ', senaste börsdagen')}</span>`;
    el.innerHTML = `<span class="small muted">${lbl}</span>${pd.day.pct != null && omx?.d1 != null ? `<div class="a2-rk"><b class="num">${pct(pd.day.pct)}</b><span class="small muted">${EN ? 'vs' : 'mot'} <b class="${tone(omx.d1)}">${pct(omx.d1)}</b></span></div>` : `<b class="faint">${EN ? 'Missing' : 'Saknas'}</b>`}${wait.length ? `<span class="small muted">${esc(a2Names(wait))} ${EN ? (wait.length === 1 ? 'has' : 'have') + ' not opened yet' : 'har inte öppnat än'}</span>` : ''}`; }

  // Därför rörde sig portföljen
  if (!pd.dagIdag) $('#a2-whyh').innerHTML = EN ? 'Why your portfolio moved<span class="a2-lg">&nbsp;on the last trading day</span>' : 'Därför rörde sig portföljen<span class="a2-lg">&nbsp;senaste börsdagen</span>';
  { const el = $('#a2-why');
    if (allMissing) el.innerHTML = `<p class="b-note">${EN ? 'Prices are missing right now.' : 'Kurserna saknas just nu.'}</p>`;
    else {
      const maxAbs = Math.max(1, ...rows.map((h) => Math.abs(h.idag)));
      const bar = (v) => { const w = (Math.abs(v) / maxAbs) * 50; const t = tone(v); return `<span class="a2-bar"><i class="z"></i>${v ? `<i class="${t}" style="left:${v >= 0 ? 50 : 50 - w}%;width:${w}%"></i>` : ''}</span>`; };
      const row = (h) => h.fx
        ? `<div class="a2-wr"><span><b>${EN ? 'Currency' : 'Valuta'} (${esc(h.fx)}/SEK)</b><span class="small muted">${h.pct != null ? (EN ? `the ${h.fx} ${h.pct >= 0 ? 'rose' : 'fell'} ${pct(Math.abs(h.pct), 2)}` : `${h.fx === 'USD' ? 'dollarn' : h.fx === 'EUR' ? 'euron' : h.fx} ${h.pct >= 0 ? 'steg' : 'föll'} ${pct(Math.abs(h.pct), 2).replace('+', '')}`) : ''}</span></span>${bar(h.idag)}<b class="num ${tone(h.kr)}">${krDiff(h.kr)}</b></div>`
        : `<a class="a2-wr" href="/bolag/${encodeURIComponent(h.sym)}" data-link><span><b>${esc(ovName(h.sym))}</b><span class="small ${tone(h.d1Dag)}">${h.d1Dag != null ? pct(h.d1Dag, 1) : (EN ? 'bought today' : 'köpt i dag')}</span></span>${bar(h.idag)}<b class="num ${tone(h.kr)}">${krDiff(h.kr)}</b></a>`;
      const st = notYet.length ? borsStatus(notYet[0].sym, notYet[0].tid) : null;
      const waitRow = notYet.length ? `<div class="a2-wr a2-wait"><span><b>${esc(a2Names(notYet))}</b><span class="small muted">${notYet.every((h) => borsStatus(h.sym, h.tid).kod === 'fore') ? esc(st.txt) : (EN ? 'No trading today' : 'Ingen handel i dag')}</span></span>${bar(0)}<b class="num faint">–</b></div>` : '';
      const shown = rows.slice(0, 5); const restN = rows.length - shown.length;
      el.innerHTML = (shown.length ? shown.map(row).join('') : '') + (restN > 0 ? `<a class="a2-wr a2-more" href="/portfolj?flik=dagen" data-link><span class="small muted">${EN ? `${restN} more holdings` : `${restN} innehav till`}</span></a>` : '') + waitRow
        + `<div class="a2-sum"><b>${EN ? (pd.dagIdag ? 'Total today' : 'Total last trading day') : (pd.dagIdag ? 'Summa i dag' : 'Summa senaste börsdagen')}</b><b class="num ${tone(chg)}">${Math.round(chg) ? krDiff(chg) : '0 ' + cur('SEK')}</b></div>`
        + (missing.length ? `<p class="small warn">${EN ? `${missing.length} of your stocks could not be fetched and are not included.` : `${missing.length} av dina aktier kunde inte hämtas och räknas inte med.`}</p>` : '');
    } }

  /* ---- Kurvan ---- */
  const m = { items: pd.hold, fx: pd.fxD, dag: pd.refDag, live: pd.dagIdag, ...pd.day };
  let per = '1d'; let ser = null; let curve = null;
  const msg = (t) => { const el = $('#a2-chart'); if (el) el.innerHTML = `<p class="b-note">${esc(t)}</p>`; $('#a2-axis').innerHTML = ''; };
  const draw = () => {
    const el = $('#a2-chart'); if (!el) return;
    if (per === '1d') {
      if (!curve) { el.innerHTML = loading(EN ? 'Loading the day …' : 'Hämtar dagens kurser …'); return; }
      if (curve.error) { msg(curve.error === 'none' ? (EN ? 'None of your stocks have traded yet, so there is no curve to show.' : 'Ingen av dina aktier har handlats än, så det finns ingen kurva att visa.') : (EN ? 'The curve for the day cannot be shown right now. The numbers are still correct.' : 'Dagens kurva kan inte visas just nu. Siffrorna stämmer ändå.')); return; }
      const pts = curve.pts; nDraw(el, pts, { base: 0, money: false });
      const hm = (t) => HMF.format(new Date(t * 1000));
      $('#a2-axis').innerHTML = `<span>${hm(pts[0][0])}</span><span>${pd.dagIdag ? '' : esc(dayShort(pd.refDag + 'T12:00:00'))}</span><span>${pd.dagIdag ? (EN ? 'now' : 'nu') : hm(pts[pts.length - 1][0])}</span>`; return;
    }
    if (!ser) { el.innerHTML = loading(EN ? 'Loading the history …' : 'Hämtar historiken …'); return; }
    if (ser.error) { msg(ser.error === 'nobuys' ? (EN ? 'The chart needs purchases with a date.' : 'Kurvan kräver köp med datum.') : ser.error === 'fetch' ? (EN ? 'The prices for the chart could not be fetched right now.' : 'Kurserna för kurvan kunde inte hämtas just nu.') : (EN ? 'The chart appears when there are at least two days of prices.' : 'Kurvan visas när det finns minst två dagars kurser.')); return; }
    const V = rangeCut(ser.value, per, ser.tNow); const I = rangeCut(ser.invested, per, ser.tNow);
    if (V.length < 2) { msg(EN ? 'Too few days in the period.' : 'För få dagar i perioden.'); return; }
    nDraw(el, V, { invested: I, money: true });
    const d = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' });
    $('#a2-axis').innerHTML = `<span>${esc(d(V[0][0]))}</span><span></span><span>${EN ? 'Today' : 'I dag'}</span>`;
  };
  $('.a2-hero').addEventListener('click', (e) => { const b = e.target.closest('[data-a2per]'); if (!b) return; per = b.dataset.a2per;
    $('.a2-hero').querySelectorAll('[data-a2per]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    if (per !== '1d' && !ser) pfSeries({ buys: pd.buys, valOf: pd.valOf, quotes: pd.quotes, fxNow: pd.fxNow, tot: pd.tot, insatt: pd.insatt }).then((x) => { ser = x; draw(); }).catch(() => { ser = { error: 'fetch' }; draw(); });
    draw(); });
  if (allMissing) msg(EN ? 'The prices could not be fetched right now.' : 'Kurserna kunde inte hämtas just nu.');
  else { draw(); dayCurve(m).then((c) => { curve = c; if (per === '1d') draw(); }).catch(() => { curve = { error: 'fetch' }; if (per === '1d') draw(); }); }
}

/* ================= Översikt F1: allt i en kolumn i mitten =================
   Marknaden i en tunn rad överst. Sedan totalt värde, dagens utveckling, sedan köp, grafen,
   innehaven med störst rörelse först och vinnare och förlorare bland aktier man äger eller bevakar.
   Allt räknas från riktiga kurser, och det som saknas skrivs ut som saknat. */
const OVF_MK = [['^OMX', 'OMXS30'], ['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['USDSEK=X', 'USD/SEK'], ['GC=F', EN ? 'Gold' : 'Guld']];
const OVF_PER = [['1d', EN ? '1 day' : '1 dag'], ['1w', EN ? '1 week' : '1 vecka'], ['1m', EN ? '1 month' : '1 månad'], ['1y', EN ? '1 year' : '1 år'], ['all', EN ? 'Since start' : 'Sedan start']];
const ovfAdd = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Börsens läge i ord, med svensk tid: "Stockholm öppen, stänger 17:30" eller "New York stängd, öppnar i morgon 15:30"
function ovfStatus(id, q) {
  const m = a2Mk(id); const s = wStatus(m, q); const { hm, wd, ymd } = wHm(m.tz);
  const city = EN ? m.id === 'sto' ? 'Stockholm' : 'New York' : m.city;
  if (s.open) return { open: true, txt: EN ? `${city} open, closes ${s.seClose}` : `${city} öppen, stänger ${s.seClose}` };
  let day = ymd;
  if (wd === 'Sat' || wd === 'Sun' || hm >= m.open) { day = ovfAdd(ymd, 1); while ([0, 6].includes(new Date(day + 'T12:00:00Z').getUTCDay())) day = ovfAdd(day, 1); }
  const today = wHm('Europe/Stockholm').ymd;
  const when = day === today ? '' : day === ovfAdd(today, 1) ? (EN ? 'tomorrow ' : 'i morgon ') : new Date(day + 'T12:00:00Z').toLocaleDateString(L, { weekday: 'long', timeZone: 'UTC' }) + ' ';
  return { open: false, txt: EN ? `${city} closed, opens ${when}${s.seOpen}` : `${city} stängd, öppnar ${when}${s.seOpen}` };
}
const ovfPrice = (v, c) => (v == null ? '–' : c === 'SEK' ? `${kr(v)} ${cur('SEK')}` : c === 'USD' ? `${kr(v)} $` : `${kr(v)} ${esc(c || '')}`);

function viewOversiktF() {
  return `
  ${topbar([['Översikt', '/oversikt']])}
  ${guestBar()}
  ${installBanner()}
  <div class="ovf">
    <div class="b-card ovf-tick" aria-label="${EN ? 'The market' : 'Marknaden'}">
      <div class="ovf-sts"><span class="ovf-st" data-ovfst="sto"><i class="ovf-dot"></i><span>Stockholm</span></span><span class="ovf-st" data-ovfst="nyc"><i class="ovf-dot"></i><span>New York</span></span></div>
      <i class="ovf-sep" aria-hidden="true"></i>
      <div class="ovf-tks">${OVF_MK.map(([s, n]) => `<a class="ovf-tk" href="/bolag/${encodeURIComponent(s)}" data-link><span class="muted">${esc(n)}</span><b class="num" data-ovfq="${esc(s)}">…</b></a>`).join('')}</div>
    </div>
    <div class="ovf-col">
      <section class="ovf-hero" aria-label="${EN ? 'Your portfolio' : 'Din portfölj'}">
        <h1 class="ovf-lbl">${EN ? 'Total value' : 'Totalt värde'}${locked() && isDemo() ? ` <span class="pill outline">${EN ? 'Example' : 'Exempel'}</span>` : ''}</h1>
        <div class="ovf-val"><b class="num" id="ovf-tot">–</b><span>${cur('SEK')}</span></div>
        <div class="ovf-day"><span class="ovf-pill num" id="ovf-day">…</span><span class="muted" id="ovf-dayl"></span></div>
        <div class="ovf-since" id="ovf-since"></div>
        <div class="ovf-chart"><div id="ovf-chart" class="n-chart">${loading(EN ? 'Loading …' : 'Hämtar kurser …')}</div><div class="b-xt num" id="ovf-axis"></div></div>
        <div class="ovf-per" role="tablist" aria-label="${EN ? 'Period' : 'Period'}">${OVF_PER.map(([k, l]) => `<button type="button" role="tab" data-ovfper="${k}" aria-selected="${k === '1d'}">${l}</button>`).join('')}</div>
        <span class="small faint ovf-upd" id="market-status"></span>
      </section>
      <section class="b-card ovf-hold"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Your holdings' : 'Dina innehav'}</h2><span class="small muted" id="ovf-holds">${EN ? 'biggest move first' : 'störst rörelse först'}</span></div><div id="ovf-rows">${loading()}</div></section>
      <div class="ovf-wl">
        <section class="b-card"><div class="b-ch"><h2 class="b-lbl up" id="ovf-uph">${EN ? 'Up the most today' : 'Upp mest i dag'}</h2><span class="small muted">${EN ? 'owned and watched' : 'äger och bevakar'}</span></div><div id="ovf-up">${loading()}</div></section>
        <section class="b-card"><div class="b-ch"><h2 class="b-lbl down" id="ovf-dnh">${EN ? 'Down the most today' : 'Ner mest i dag'}</h2><span class="small muted">${EN ? 'owned and watched' : 'äger och bevakar'}</span></div><div id="ovf-dn">${loading()}</div></section>
      </div>
    </div>
  </div>
  ${footer()}`;
}

async function mountOversiktF() {
  // Riskvakten jämför och sparar i bakgrunden även om listan inte visas här
  checkKoll().catch(() => {});
  const port = getPort(); const { all } = mySyms(); const owned = new Set(port.map((x) => x.sym));
  const mkSyms = OVF_MK.map((m) => m[0]);
  const [quotes, pd] = await Promise.all([getQuotes([...new Set([...mkSyms, ...all])]), pfData(port).catch(() => null)]);
  if (!$('.ovf')) return;
  $('#market-status').textContent = quotes.__hamtad ? `${EN ? 'Updated' : 'Uppdaterad'} ${clock(quotes.__hamtad)}` : errText(quotes.__error);

  /* ---- Marknadsraden ---- */
  for (const id of ['sto', 'nyc']) { const el = document.querySelector(`[data-ovfst="${id}"]`); const st = ovfStatus(id, quotes[id === 'sto' ? '^OMX' : '^GSPC']);
    el.classList.toggle('on', st.open); el.querySelector('span').textContent = st.txt; }
  for (const s of mkSyms) { const el = document.querySelector(`[data-ovfq="${CSS.escape(s)}"]`); const q = quotes[s];
    el.textContent = q?.d1 != null ? pct(q.d1) : (EN ? 'missing' : 'saknas'); el.className = 'num ' + (q?.d1 != null ? tone(q.d1) : 'faint');
    if (q?.kurs != null) el.closest('a').title = `${kr(q.kurs)}${s === 'GC=F' ? ' $' : s === 'USDSEK=X' ? ' kr' : ''}`; }

  /* ---- Vinnare och förlorare bland aktier man äger eller bevakar, samma börsdag ---- */
  { const qs = all.map((s) => ({ s, q: quotes[s] })).filter((x) => x.q?.d1 != null && x.q.tid);
    const days = qs.map((x) => sthlmDay(x.q.tid)).sort(); const ref = days.includes(sthlmDay(Date.now())) ? sthlmDay(Date.now()) : days[days.length - 1];
    const list = qs.filter((x) => sthlmDay(x.q.tid) === ref);
    const live = ref === sthlmDay(Date.now());
    if (!live && ref) { $('#ovf-uph').textContent = EN ? 'Up the most, last trading day' : 'Upp mest senaste börsdagen'; $('#ovf-dnh').textContent = EN ? 'Down the most, last trading day' : 'Ner mest senaste börsdagen'; }
    const row = (x) => `<a class="ovf-wr" href="/bolag/${encodeURIComponent(x.s)}" data-link><b>${esc(ovName(x.s))}</b><span class="pill">${owned.has(x.s) ? (EN ? 'owned' : 'äger') : (EN ? 'watched' : 'bevakar')}</span><b class="num ${tone(x.q.d1)}">${pct(x.q.d1, 1)}</b></a>`;
    const up = list.filter((x) => x.q.d1 > 0).sort((a, b) => b.q.d1 - a.q.d1).slice(0, 3);
    const dn = list.filter((x) => x.q.d1 < 0).sort((a, b) => a.q.d1 - b.q.d1).slice(0, 3);
    const none = (t) => `<p class="b-note">${t}</p>`;
    if (!all.length) { const t = EN ? 'Buy or watch stocks and the ones that moved the most show up here.' : 'Lägg in köp eller bevaka aktier, så syns de som rört sig mest här.'; $('#ovf-up').innerHTML = none(t); $('#ovf-dn').innerHTML = none(t); }
    else if (!list.length) { const t = EN ? 'The prices could not be fetched right now.' : 'Kurserna kunde inte hämtas just nu.'; $('#ovf-up').innerHTML = none(t); $('#ovf-dn').innerHTML = none(t); }
    else {
      $('#ovf-up').innerHTML = up.length ? up.map(row).join('') : none(EN ? 'None of your stocks are up.' : 'Ingen av dina aktier har gått upp.');
      $('#ovf-dn').innerHTML = dn.length ? dn.map(row).join('') : none(EN ? 'None of your stocks are down.' : 'Ingen av dina aktier har gått ner.');
    } }

  /* ---- Portföljen ---- */
  const msg = (t) => { const el = $('#ovf-chart'); if (el) el.innerHTML = `<p class="b-note">${esc(t)}</p>`; $('#ovf-axis').innerHTML = ''; };
  if (!pd) { $('#ovf-day').textContent = EN ? 'Prices missing' : 'Kurser saknas'; msg(EN ? 'The prices could not be fetched right now. Try again in a while.' : 'Kurserna kunde inte hämtas just nu. Prova igen om en stund.'); $('#ovf-rows').innerHTML = ''; return; }
  const items = pd.hold; const missing = items.filter((h) => h.missing); const allMissing = items.length && missing.length === items.length;
  const chg = pd.day.change;
  $('#ovf-tot').textContent = pd.tot ? nf(pd.tot, 0) : '–';
  { const el = $('#ovf-day');
    if (allMissing || !pd.refDag) { el.textContent = EN ? 'Prices missing' : 'Kurser saknas'; el.className = 'ovf-pill faint'; }
    else { el.className = 'ovf-pill num ' + tone(Math.round(chg) ? chg : 0); el.innerHTML = `${Math.round(chg) ? krDiff(chg) : '0 ' + cur('SEK')}${pd.day.pct != null ? ` <span>(${pct(pd.day.pct)})</span>` : ''}`;
      $('#ovf-dayl').textContent = pd.dagIdag ? (EN ? 'today' : 'i dag') : (EN ? 'last trading day' : 'senaste börsdagen'); } }
  $('#ovf-since').innerHTML = pd.vinst != null
    ? `${EN ? 'Total since purchase' : 'Totalt sedan köp'} <b class="num ${tone(pd.vinst)}">${krDiff(pd.vinst)}${pd.insatt ? ` (${pctDiff((pd.vinst / pd.insatt) * 100)})` : ''}</b>${pd.okanda ? `<span class="small muted"> · ${EN ? `${pd.okanda} purchases without a price are not included` : `${pd.okanda} köp utan pris räknas inte med`}</span>` : ''}`
    : `${EN ? 'Total since purchase' : 'Totalt sedan köp'} <b class="faint">${EN ? 'missing' : 'saknas'}</b>`;

  /* ---- Innehaven: störst rörelse först. Kronorna är hela kronor som summerar exakt till dagens resultat. ---- */
  { const traded = items.filter((h) => h.idag != null && !h.missing);
    const fxRows = Object.entries(pd.day.fxEff || {}).map(([c, v]) => ({ fx: c, idag: v, pct: pd.fxD[c] ? (pd.fxD[c].F1 / pd.fxD[c].F0 - 1) * 100 : null, kurs: pd.fxD[c]?.F1 ?? null }));
    const rows = [...traded, ...fxRows];
    const target = Math.round(chg); const fl = rows.map((x) => Math.floor(x.idag)); let left = target - fl.reduce((a, v) => a + v, 0);
    const order = rows.map((x, i) => [x.idag - Math.floor(x.idag), i]).sort((a, b) => b[0] - a[0]);
    rows.forEach((x, i) => { x.kr = fl[i]; }); for (const [, i] of order) { if (left <= 0) break; rows[i].kr += 1; left -= 1; }
    const p = (x) => (x.fx ? x.pct : x.d1Dag);
    rows.sort((a, b) => Math.abs(p(b) ?? 0) - Math.abs(p(a) ?? 0) || Math.abs(b.kr) - Math.abs(a.kr));
    const waiting = items.filter((h) => h.idag == null && !h.missing);
    const maxP = Math.max(0.1, ...rows.map((x) => Math.abs(p(x) ?? 0)));
    const ini = (n) => n.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    const bar = (v) => { if (v == null) return '<span class="ovf-bar"><i class="z"></i></span>'; const w = Math.max(2, (Math.abs(v) / maxP) * 50); return `<span class="ovf-bar"><i class="z"></i><i class="${tone(v)}" style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${w.toFixed(1)}%"></i></span>`; };
    const fxName = (c) => (EN ? `Currency ${c}/SEK` : `Valuta ${c}/SEK`);
    const line = (x) => x.fx
      ? `<div class="ovf-r"><span class="ovf-av">${esc(x.fx === 'USD' ? '$' : x.fx === 'EUR' ? '€' : x.fx.slice(0, 2))}</span><span class="ovf-n"><b>${fxName(x.fx)}</b><span class="small muted num">${x.kurs != null ? `${kr(x.kurs)} ${cur('SEK')}` : ''}</span></span>${bar(x.pct)}<span class="num ovf-kr ${tone(x.kr)}">${krDiff(x.kr)}</span><b class="num ovf-p ${tone(x.pct)}">${x.pct != null ? pct(x.pct) : '–'}</b></div>`
      : `<a class="ovf-r" href="/bolag/${encodeURIComponent(x.sym)}" data-link><span class="ovf-av">${esc(ini(ovName(x.sym)) || '?')}</span><span class="ovf-n"><b>${esc(ovName(x.sym))}</b><span class="small muted num">${ovfPrice(x.kurs, x.valuta)}</span></span>${bar(x.d1Dag)}<span class="num ovf-kr ${tone(x.kr)}">${krDiff(x.kr)}</span><b class="num ovf-p ${tone(x.d1Dag)}">${x.d1Dag != null ? pct(x.d1Dag, 1) : (EN ? 'bought today' : 'köpt i dag')}</b></a>`;
    const wait = (h) => { const st = borsStatus(h.sym, h.tid); return `<a class="ovf-r ovf-wait" href="/bolag/${encodeURIComponent(h.sym)}" data-link><span class="ovf-av">${esc(ini(ovName(h.sym)) || '?')}</span><span class="ovf-n"><b>${esc(ovName(h.sym))}</b><span class="small muted num">${ovfPrice(h.kurs, h.valuta)}</span></span>${bar(null)}<span class="num ovf-kr faint">–</span><span class="small muted ovf-p">${esc(st.txt)}</span></a>`; };
    const miss = (h) => `<a class="ovf-r ovf-wait" href="/bolag/${encodeURIComponent(h.sym)}" data-link><span class="ovf-av">${esc(ini(ovName(h.sym)) || '?')}</span><span class="ovf-n"><b>${esc(ovName(h.sym))}</b><span class="small faint">${EN ? 'price missing' : 'kurs saknas'}</span></span>${bar(null)}<span class="num ovf-kr faint">–</span><span class="small faint ovf-p">${EN ? 'missing' : 'saknas'}</span></a>`;
    const SHOW = 8; const all2 = [...rows.map(line), ...waiting.map(wait), ...missing.map(miss)];
    $('#ovf-rows').innerHTML = all2.slice(0, SHOW).join('') + (all2.length > SHOW ? `<a class="ovf-more" href="/portfolj?flik=dagen" data-link>${EN ? `${all2.length - SHOW} more in My portfolio` : `${all2.length - SHOW} till i Min portfölj`}</a>` : `<a class="ovf-more" href="/portfolj" data-link>${EN ? 'My portfolio' : 'Min portfölj'}</a>`);
    if (!pd.dagIdag && pd.refDag) $('#ovf-holds').textContent = EN ? 'last trading day, biggest move first' : 'senaste börsdagen, störst rörelse först';
  }

  /* ---- Grafen ---- */
  const m = { items: pd.hold, fx: pd.fxD, dag: pd.refDag, live: pd.dagIdag, ...pd.day };
  let per = '1d'; let ser = null; let curve = null;
  const draw = () => {
    const el = $('#ovf-chart'); if (!el) return;
    if (per === '1d') {
      if (!curve) { el.innerHTML = loading(EN ? 'Loading the day …' : 'Hämtar dagens kurser …'); return; }
      if (curve.error) { msg(curve.error === 'none' ? (EN ? 'None of your stocks have traded yet, so there is no curve to show.' : 'Ingen av dina aktier har handlats än, så det finns ingen kurva att visa.') : (EN ? 'The curve for the day cannot be shown right now. The numbers are still correct.' : 'Dagens kurva kan inte visas just nu. Siffrorna stämmer ändå.')); return; }
      const pts = curve.pts; nDraw(el, pts, { base: 0, money: false, color: 'var(--acc)' });
      const hm = (t) => HMF.format(new Date(t * 1000));
      $('#ovf-axis').innerHTML = `<span>${hm(pts[0][0])}</span><span>${pd.dagIdag ? '' : esc(dayShort(pd.refDag + 'T12:00:00'))}</span><span>${pd.dagIdag ? (EN ? 'now' : 'nu') : hm(pts[pts.length - 1][0])}</span>`; return;
    }
    if (!ser) { el.innerHTML = loading(EN ? 'Loading the history …' : 'Hämtar historiken …'); return; }
    if (ser.error) { msg(ser.error === 'nobuys' ? (EN ? 'The chart needs purchases with a date.' : 'Kurvan kräver köp med datum.') : ser.error === 'fetch' ? (EN ? 'The prices for the chart could not be fetched right now.' : 'Kurserna för kurvan kunde inte hämtas just nu.') : (EN ? 'The chart appears when there are at least two days of prices.' : 'Kurvan visas när det finns minst två dagars kurser.')); return; }
    const V = rangeCut(ser.value, per, ser.tNow); const I = rangeCut(ser.invested, per, ser.tNow);
    if (V.length < 2) { msg(EN ? 'Too few days in the period.' : 'För få dagar i perioden.'); return; }
    nDraw(el, V, { invested: I, money: true, color: 'var(--acc)' });
    const d = (t) => new Date(t * 1000).toLocaleDateString(L, { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' });
    $('#ovf-axis').innerHTML = `<span>${esc(d(V[0][0]))}</span><span class="ovf-inv">${EN ? 'Dashed line: money put in' : 'Streckad linje: insatta pengar'}</span><span>${EN ? 'Today' : 'I dag'}</span>`;
  };
  $('.ovf-per').addEventListener('click', (e) => { const b = e.target.closest('[data-ovfper]'); if (!b) return; per = b.dataset.ovfper;
    $('.ovf-per').querySelectorAll('[data-ovfper]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    if (per !== '1d' && !ser) pfSeries({ buys: pd.buys, valOf: pd.valOf, quotes: pd.quotes, fxNow: pd.fxNow, tot: pd.tot, insatt: pd.insatt }).then((x) => { ser = x; draw(); }).catch(() => { ser = { error: 'fetch' }; draw(); });
    draw(); });
  if (allMissing) msg(EN ? 'The prices could not be fetched right now.' : 'Kurserna kunde inte hämtas just nu.');
  else { draw(); dayCurve(m).then((c) => { curve = c; if (per === '1d') draw(); }).catch(() => { curve = { error: 'fetch' }; if (per === '1d') draw(); }); }
}

// Nästa händelse i kort form
async function a2Next(all, port) {
  const el = $('#a2-next'); if (!el) return;
  const set = (t, s) => { el.innerHTML = `<span class="small muted">${EN ? 'Next<span class="a2-lg"> event</span>' : 'Nästa<span class="a2-lg"> händelse</span>'}</span><b>${esc(t)}</b>${s ? `<span class="small muted">${esc(s)}</span>` : ''}`; };
  if (!all.length) { set(EN ? 'Nothing yet' : 'Inget än', EN ? 'Watch stocks or add purchases' : 'Bevaka aktier eller lägg in köp'); return; }
  const kal = await getKalender(all).catch(() => null); if (!$('#a2-next')) return;
  if (!kal) { set(EN ? 'Missing' : 'Saknas', EN ? 'The calendar could not be fetched' : 'Kalendern kunde inte hämtas'); return; }
  const owned = new Set(port.map((x) => x.sym)); const ev = events(kal, 0, 120);
  if (!ev.length) { set(EN ? 'Nothing the next four months' : 'Inget de närmaste fyra månaderna', ''); return; }
  const pick = [...ev.filter((e) => owned.has(e.k.sym)), ...ev.filter((e) => !owned.has(e.k.sym))].slice(0, 6).sort((a, b) => a.dag.localeCompare(b.dag))[0];
  const n = daysTo(pick.dag); const nm = ovName(pick.k.sym);
  const what = pick.typ === 'rapport' ? (EN ? `${nm} reports` : `${nm} lämnar rapport`) : pick.typ === 'ex' ? (EN ? `${nm} goes ex-dividend` : `${nm} handlas utan utdelning`) : (EN ? `${nm} pays dividend` : `${nm} betalar utdelning`);
  const when = n === 0 ? (EN ? 'today' : 'i dag') : n === 1 ? (EN ? 'tomorrow' : 'i morgon') : (EN ? `in ${n} days` : `om ${n} dagar`);
  el.href = `/bolag/${encodeURIComponent(pick.k.sym)}?flik=${pick.typ === 'rapport' ? 'rapporter' : 'kalender'}`;
  set(`${what} ${when}`, new Date(pick.dag + 'T12:00:00').toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long' }) + (pick.typ === 'rapport' && pick.k.rapportUppskattad ? (EN ? ', preliminary' : ', preliminärt') : ''));
}

// Nyheter om dina aktier, tre rader
async function a2News(newsP, all) {
  const el = $('#a2-news'); if (!el) return;
  let items = [];
  if (all.length) { const d = await newsP; if (!$('#a2-news')) return; if (d.ok === false && !d.items.length) { el.innerHTML = `<p class="b-note">${EN ? 'The news could not be fetched right now.' : 'Nyheterna kunde inte hämtas just nu.'}</p>`; return; } items = d.items.slice().sort((a, b) => String(b.datum).localeCompare(String(a.datum))); }
  else { const se = await getNews('se'); if (!$('#a2-news')) return; items = se.items.length ? se.items : (await getNews('world')).items; }
  if (!items.length) { el.innerHTML = `<p class="b-note">${EN ? 'No news about your stocks in the last two weeks.' : 'Inga nyheter om dina aktier de senaste två veckorna.'}</p>`; return; }
  el.innerHTML = items.slice(0, 3).map((n) => { const tag = n.min ? short(n.min) : n.bolagTxt || '';
    return `<div class="a2-nr"><span class="small muted num">${esc(n.tidTxt)}</span><b>${newsTitle(n)}</b>${tag ? `<span class="pill outline">${esc(tag)}</span>` : '<span></span>'}</div>`; }).join('');
}

/* ================= Min portfölj: Risk och analys (E) =================
   Betyg och riskens delar överst, sedan ett kort per sak. Siffrorna räknas med dagens innehav
   på det senaste årets dagliga kurser, så att de finns även om portföljen är ny. */
function paGauge(v, size = 150) {
  const r = size / 2 - 10, cx = size / 2, cy = size / 2 + 4; const pt = (f, rr) => { const a = Math.PI + Math.PI * f; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
  let segs = '';
  for (let i = 0; i < 30; i++) { const f0 = i / 30, f1 = (i + 0.78) / 30; const [x0, y0] = pt(f0, r), [x1, y1] = pt(f1, r); const c = f0 < 0.3 ? 'var(--up)' : f0 < 0.63 ? 'var(--warn)' : 'var(--down)';
    segs += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${c}" stroke-opacity="${v != null && f0 <= (v - 1) / 9 ? 1 : 0.22}" stroke-width="10" fill="none"/>`; }
  const [nx, ny] = pt(((v ?? 1) - 1) / 9, r - 22);
  return `<svg width="${size}" height="${Math.round(size / 2 + 18)}" viewBox="0 0 ${size} ${Math.round(size / 2 + 18)}" class="pa-gauge" aria-hidden="true">${segs}${v != null ? `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="var(--ink)"/>` : ''}</svg>`;
}
// Hela portföljen med dagens vikter, ett år bakåt: svängningar, fall från toppen, värsta dag och jämförelse med OMXS30
async function pfHypo(hold) {
  const hv = hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde).slice(0, 12); if (!hv.length) return null;
  const [cs, oc] = await Promise.all([Promise.all(hv.map((h) => api(`/api/chart?s=${encodeURIComponent(h.sym)}&r=1y`, 60 * 60e3).catch(() => null))), api(`/api/chart?s=${encodeURIComponent('^OMX')}&r=1y`, 60 * 60e3).catch(() => null)]);
  const ok = hv.map((h, i) => [h, new Map(closesByDay(cs[i]?.punkter))]).filter(([, m]) => m.size > 60); if (!ok.length) return null;
  const om = new Map(closesByDay(oc?.punkter));
  const days = [...ok[0][1].keys()].filter((d) => ok.every(([, m]) => m.has(d))).sort(); if (days.length < 60) return null;
  const tw = ok.reduce((a, [h]) => a + h.varde, 0); const w = ok.map(([h]) => h.varde / tw);
  const pr = days.slice(1).map((d, i) => ok.reduce((s, [, m], k) => s + w[k] * (m.get(d) / m.get(days[i]) - 1), 0));
  let v = 1, pk = 1, mdd = 0, mddDay = null, worst = 0, worstDay = null; const dd = [];
  pr.forEach((r, i) => { v *= 1 + r; pk = Math.max(pk, v); const d = (v / pk - 1) * 100; dd.push([days[i + 1], d]); if (d < mdd) { mdd = d; mddDay = days[i + 1]; } if (r < worst) { worst = r; worstDay = days[i + 1]; } });
  // OMXS30 samma dagar (senaste kända stängning om en dag saknas)
  let ol = null, ov = 1, opk = 1, omdd = 0; const odd = []; const ofirst = (() => { for (const d of days) if (om.has(d)) return om.get(d); return null; })();
  if (ofirst) { ol = ofirst; for (const d of days.slice(1)) { const c = om.get(d) ?? ol; ov *= c / ol; ol = c; opk = Math.max(opk, ov); const x = (ov / opk - 1) * 100; odd.push([d, x]); omdd = Math.min(omdd, x); } }
  const ors = []; { let prev = null; for (const d of days) { const c = om.get(d); if (c != null && prev != null) ors.push(c / prev - 1); if (c != null) prev = c; } }
  return { days: days.length, from: days[0], vol: pfSd(pr) * Math.sqrt(252) * 100, ret: (v - 1) * 100, mdd, mddDay, worst: worst * 100, worstDay, dd, odd,
    omx: ofirst ? { ret: (ov - 1) * 100, mdd: omdd, vol: ors.length > 40 ? pfSd(ors) * Math.sqrt(252) * 100 : null } : null, covered: tw };
}
// Hur nära en del är att byta nivå. a och b är gränserna för Medel.
function paNear(v, a, b) {
  if (v == null) return null;
  if (v <= a) return { f: Math.max(0, v / a), to: 2, lim: a };
  if (v > b) return { f: Math.max(0, 1 - (v - b) / b), to: 2, lim: b };
  const dDown = v - a, dUp = b - v; return dDown < dUp ? { f: 1 - dDown / (b - a), to: 1, lim: a } : { f: 1 - dUp / (b - a), to: 3, lim: b };
}
function paSticky() {
  const head = $('#pa-head'); const bar = $('#pa-sticky'); if (!head || !bar || bar.dataset.on || !('IntersectionObserver' in window)) return; bar.dataset.on = '1';
  const io = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', String(!on)); bar.querySelectorAll('button,a').forEach((x) => { x.tabIndex = on ? 0 : -1; }); }, { threshold: 0 });
  io.observe(head);
  const sb = $('#sidebar'); const fix = () => { const r = sb?.getBoundingClientRect(); bar.style.setProperty('--b2-left', ((r && r.width > 10 ? r.right : 0) + 14) + 'px'); }; fix(); window.addEventListener('resize', fix);
  document.addEventListener('mk-navigate', () => { io.disconnect(); window.removeEventListener('resize', fix); }, { once: true });
}
function pfRiskE(pd, st, cov, hy, plan, kal) {
  const { hold, tot, risk, S, valOf } = pd;
  const hv = hold.filter((h) => h.varde).sort((a, b) => b.varde - a.varde);
  if (!hv.length || !tot) return `<p class="b-note">${EN ? 'Prices are missing, so the risk cannot be calculated right now.' : 'Kurserna saknas, så risken kan inte räknas just nu.'}</p>`;
  const share = (x) => (x / tot) * 100; const miss = `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`;
  const grp = (f) => { const m = {}; for (const h of hv) { const k = f(h) || (EN ? 'Other' : 'Övrigt'); m[k] = (m[k] || 0) + h.varde; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const br = grp((h) => h.bransch); const la = grp((h) => h.land); const va = grp((h) => valOf(h.sym));
  const foreign = va.filter(([k]) => k !== 'SEK').reduce((a, x) => a + x[1], 0); const usd = va.find(([k]) => k === 'USD')?.[1] || 0;
  const topShare = share(hv[0].varde); const brS = share(br[0][1]); const fShare = share(foreign);
  const effN = 1 / hv.reduce((a, h) => a + (h.varde / tot) ** 2, 0);
  const vol = st?.vol ?? hy?.vol ?? null; const omxVol = st?.omxVol ?? hy?.omx?.vol ?? null; const volHypo = st?.vol == null && hy?.vol != null;
  const volA = (omxVol || 18) * 1.1;
  // Bolagsrisk och kursrisk vägt efter värde
  const sp = (k) => { const xs = hv.map((h) => [h, c2Split(S[h.sym])[k]]).filter(([, x]) => x != null); const W = xs.reduce((a, [h]) => a + h.varde, 0); return W ? xs.reduce((a, [h, x]) => a + x * h.varde, 0) / W : null; };
  const sB = sp('b'), sK = sp('k');
  const L = (l) => ({ 1: [EN ? 'Low' : 'Låg', 'up'], 2: [EN ? 'Medium' : 'Medel', 'warn'], 3: [EN ? 'High' : 'Hög', 'down'] }[l]);
  const parts = [
    { n: 'Spridning', ic: 'pie', m: `${EN ? 'Largest' : 'Störst'} ${nf(topShare, 1)} %`, l: hv.length < 5 || topShare > 30 ? 3 : topShare > 20 || effN < 5 ? 2 : 1, v: topShare, a: 20, b: 30, u: '%' },
    { n: 'Bransch', ic: 'build', m: `${br[0][0]} ${nf(brS, 0)} %`, l: brS > 50 ? 3 : brS > 35 ? 2 : 1, v: brS, a: 35, b: 50, u: '%' },
    { n: 'Valuta', ic: 'globe', m: `${EN ? 'Foreign' : 'Utländsk'} ${nf(fShare, 1)} %`, l: fShare > 60 ? 3 : fShare > 25 ? 2 : 1, v: fShare, a: 25, b: 60, u: '%' },
    { n: 'Svängningar', ic: 'line', m: vol != null ? `${nf(vol, 1)} % ${EN ? 'per year' : 'per år'}${volHypo ? (EN ? ', today\'s holdings' : ', dagens innehav') : ''}` : (EN ? 'Missing' : 'Saknas'), l: vol == null ? null : vol > 30 ? 3 : vol > volA ? 2 : 1, v: vol, a: volA, b: 30, u: '%' },
    { n: 'Enskilda bolag', ic: 'star', m: risk != null ? `${EN ? 'Risk check' : 'Riskkoll'} ${nf(risk, 1)}` : '–', l: risk == null ? null : lvlOf(Math.round(risk)), v: risk, a: 3.5, b: 6.5, u: '' }
  ];
  const lv = risk != null ? lvlOf(Math.round(risk)) : null;
  const rc = cov ? cov.syms.map((s, i) => ({ s, p: cov.contr[i], m: share(hold.find((h) => h.sym === s).varde) })).sort((a, b) => b.p - a.p) : null;
  const pairs = []; if (cov) for (let i = 0; i < cov.syms.length; i++) for (let j = i + 1; j < cov.syms.length; j++) pairs.push([cov.syms[i], cov.syms[j], cov.corr[i][j]]);
  pairs.sort((a, b) => b[2] - a[2]);
  const why = rc && rc.length > 1 ? (() => { const t2 = rc.slice(0, 2); const p = t2.reduce((a, x) => a + x.p, 0), m = t2.reduce((a, x) => a + x.m, 0); return p > m * 1.2 ? `${EN ? 'Most risk in' : 'Mest risk i'} ${ovName(t2[0].s)} ${EN ? 'and' : 'och'} ${ovName(t2[1].s)}: ${nf(p, 0)} % ${EN ? 'of the swings' : 'av svängningarna'}, ${nf(m, 0)} % ${EN ? 'of the money' : 'av pengarna'}` : (EN ? 'The risk is spread fairly evenly' : 'Risken är ganska jämnt fördelad'); })() : '';
  // Närmast en förändring
  const near = parts.filter((p) => p.l != null && p.v != null).map((p) => ({ p, x: paNear(p.v, p.a, p.b) })).filter((o) => o.x && !(o.p.n === 'Spridning' && o.x.to === 1 && (hv.length < 5 || effN < 5))).sort((a, b) => b.x.f - a.x.f).slice(0, 3);
  const fmtV = (p, v) => (p.u ? `${nf(v, 1)} ${p.u}` : nf(v, 1));
  // Scenarier
  const usdLoss = -0.1 * usd; const vM = vol; const badMonth = vM != null ? -1.2816 * (vM / Math.sqrt(12)) / 100 * tot : null;
  const pr0 = pairs[0]; const pairLoss = pr0 ? -0.3 * (hold.find((h) => h.sym === pr0[0]).varde + hold.find((h) => h.sym === pr0[1]).varde) : null;
  const worstKr = hy?.worst != null ? hy.worst / 100 * tot : null;
  const sc = [
    [EN ? 'A normal bad month' : 'En vanlig dålig månad', badMonth], [EN ? 'The dollar falls 10 %' : 'Dollarn faller 10 %', usd ? usdLoss : 0],
    [pr0 ? `${ovName(pr0[0])} ${EN ? 'and' : 'och'} ${ovName(pr0[1])} −30 %` : (EN ? 'Two largest −30 %' : 'Två största −30 %'), pairLoss ?? (hv.length > 1 ? -0.3 * (hv[0].varde + hv[1].varde) : null)],
    [EN ? 'The worst day again' : 'Värsta dagen igen', worstKr]];
  // Kommande
  const owned = new Set(hold.map((h) => h.sym)); const ev = kal ? events(kal.filter((k) => owned.has(k.sym)), 0, 120).slice(0, 4) : [];
  const evLbl = (e) => (e.typ === 'rapport' ? (EN ? 'Report' : 'Rapport') + (e.k.rapportUppskattad ? (EN ? ' (preliminary)' : ' (preliminärt)') : '') : e.typ === 'ex' ? (EN ? 'Ex-dividend' : 'X-dag') : (EN ? 'Dividend paid' : 'Utdelning betalas'));
  const PAL = ['#FF7A33', '#FFB27A', '#C2561F', '#8A3A12', 'var(--ink-2)', '#5F6570'];
  const expo = (title, list) => `<div class="pa-expo"><span class="small muted">${esc(title)}</span><span class="pa-ebar">${list.slice(0, 6).map(([k, v], i) => `<i style="flex:${share(v).toFixed(2)};background:${PAL[i]}" title="${esc(k)}"></i>`).join('')}</span><span class="pa-eleg">${list.slice(0, 6).map(([k, v], i) => `<span><i style="background:${PAL[i]}"></i>${esc(k)} ${nf(share(v), 0)} %</span>`).join('')}</span></div>`;
  const tile = (p) => `<div class="pa-tile"><span class="pa-tn">${svg(p.ic, 15)}<b>${esc(p.n)}</b></span><span class="small muted">${esc(p.m)}</span><span class="pa-tl">${p.l ? `${bSeg(p.l)}<span class="${L(p.l)[1]}">${L(p.l)[0]}</span>` : '<span class="faint small">–</span>'}</span></div>`;
  const top2 = rc ? rc.slice(0, 2) : []; const rest = rc ? rc.slice(2, 5) : [];
  return `
  <section class="b-card pa-hero">
    <div class="pa-score">${paGauge(risk)}<div><div class="pa-sv"><b class="num ${lv ? LV[lv].c : ''}">${risk != null ? nf(risk, 1) : '–'}</b><span class="muted">${EN ? 'of 10' : 'av 10'}</span></div>${lv ? `<span class="pill ${LV[lv].c}">${LV[lv].t} risk</span>` : ''}
      <div class="pa-bk small"><span><span class="muted">${EN ? 'Company' : 'Bolag'}</span> <b class="num ${sB != null ? LV[lvlOf(Math.round(sB))].c : ''}">${sB != null ? nf(sB, 1) : '–'}</b></span><span><span class="muted">${EN ? 'Price' : 'Kurs'}</span> <b class="num ${sK != null ? LV[lvlOf(Math.round(sK))].c : ''}">${sK != null ? nf(sK, 1) : '–'}</b></span></div></div></div>
    <div class="pa-parts"><div class="b-ch"><h2 class="b-lbl">${EN ? 'The parts of the risk' : 'Riskens delar'}${tip('Riskkoll')}</h2><span class="small muted">${esc(why)}</span></div><div class="pa-tiles">${parts.map(tile).join('')}</div></div>
  </section>
  <div class="pa-grid">
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Where the risk sits' : 'Var sitter risken'}</h2><span class="small muted">${EN ? 'share of the swings' : 'andel av svängningarna'}</span></div>
      ${rc ? `<div class="pa-tm"><div class="pa-tr1">${top2.map((x) => `<a class="pa-tb hi" href="/bolag/${encodeURIComponent(x.s)}" data-link style="flex:${Math.max(1, x.p).toFixed(1)}"><b>${esc(ovName(x.s))}</b><span class="num">${nf(x.p, 0)} %</span><span class="small muted">${nf(x.m, 0)} % ${EN ? 'of the money' : 'av pengarna'}</span></a>`).join('')}</div>
        ${rest.length ? `<div class="pa-tr2">${rest.map((x) => `<a class="pa-tb" href="/bolag/${encodeURIComponent(x.s)}" data-link><b>${esc(ovName(x.s))}</b><span class="num">${nf(x.p, 0)} %</span><span class="small muted">${nf(x.m, 0)} % ${EN ? 'money' : 'pengar'}</span></a>`).join('')}</div>` : ''}</div>
        ${pr0 ? `<div class="b-kv"><span>${EN ? 'Move most alike' : 'Mest ihop'}${tip('Korrelation')}</span><b class="num">${esc(ovName(pr0[0]))} ${EN ? 'and' : 'och'} ${esc(ovName(pr0[1]))} ${nf(pr0[2], 2)}</b></div>` : ''}`
      : `<p class="b-note">${EN ? 'Needs at least two holdings with a year of prices.' : 'Kräver minst två innehav med ett års kurser.'}</p>`}</section>
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'If the market falls' : 'Om börsen faller'}${tip('Stresstest')}</h2><div class="b-segc" role="tablist" aria-label="Börsfall">${[-10, -20, -30].map((f) => `<button type="button" role="tab" data-pfsp="${f}" aria-selected="${f === -20}">−${Math.abs(f)} %</button>`).join('')}</div></div><div id="pf-stress"></div></section>
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Closest to a change' : 'Närmast en förändring'}</h2></div>
      ${near.length ? near.map(({ p, x }, i) => `<div class="pa-near ${i ? '' : 'first'}"><div class="pa-nh"><b>${esc(p.n)}</b><span class="pill ${L(x.to)[1]}">${EN ? 'becomes' : 'blir'} ${L(x.to)[0]}</span></div>
        <div class="pa-nh small"><span><b class="num">${fmtV(p, p.v)}</b> <span class="muted">→ ${fmtV(p, x.lim)}</span></span><span class="muted num">${nf(Math.min(99, x.f * 100), 0)} % ${EN ? 'of the way' : 'av vägen'}</span></div>
        <span class="pa-nbar"><i style="width:${Math.min(100, x.f * 100).toFixed(0)}%"></i></span></div>`).join('') : `<p class="b-note">${EN ? 'Missing' : 'Saknas'}</p>`}</section>
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Exposure' : 'Exponering'}</h2></div>${expo(EN ? 'Sector' : 'Bransch', br)}${expo(EN ? 'Country' : 'Land', la)}${expo(EN ? 'Currency' : 'Valuta', va)}</section>
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'More scenarios' : 'Fler scenarier'}</h2><span class="small muted">${EN ? 'in kronor' : 'i kronor'}</span></div>
      <div class="pa-sc">${sc.map(([q, v]) => `<div><span class="small muted">${esc(q)}</span><b class="num ${v != null && v < 0 ? 'down' : ''}">${v == null ? miss : krDiff(v)}</b></div>`).join('')}</div>
      <span class="b-src">${EN ? 'A normal bad month: about one month in ten, estimated from the swings. A simple calculation, not a forecast.' : 'En vanlig dålig månad: ungefär var tionde månad, räknat från svängningarna. En enkel räkning, ingen prognos.'}</span></section>
    <section class="b-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Fall from peak' : 'Fall från toppen'}${tip('Fall från toppen')}</h2><span class="small muted pa-leg"><span><i class="d"></i>${EN ? 'You' : 'Du'}</span><span><i class="o"></i>OMXS30</span></span></div>
      ${hy ? `<div class="pa-dds"><div><span class="small muted">${EN ? 'Largest fall' : 'Största fall'}</span><b class="num down">${bSign(hy.mdd)}</b></div><div><span class="small muted">${EN ? 'Worst day' : 'Värsta dag'}</span><b class="num down">${bSign(hy.worst)}</b></div><div><span class="small muted">${EN ? 'One year' : 'Ett år'}</span><b class="num ${tone(hy.ret)}">${bSign(hy.ret)}</b></div></div><div id="pf-dd"></div>
        <span class="b-src">${EN ? `With today's holdings, ${hy.days} trading days back.` : `Med dagens innehav, ${hy.days} börsdagar bakåt.`}${hy.omx ? ` OMXS30: ${EN ? 'largest fall' : 'största fall'} ${bSign(hy.omx.mdd)}, ${EN ? 'one year' : 'ett år'} ${bSign(hy.omx.ret)}.` : ''}</span>` : `<p class="b-note">${EN ? 'Needs a year of prices.' : 'Kräver ett års kurser.'}</p>`}</section>
  </div>
  <section class="b-card pa-ev"><div><h2 class="b-lbl">${EN ? 'Coming up' : 'Kommande'}</h2><button type="button" class="b-more linkbtn" data-pfgo="kalender">${EN ? 'Calendar' : 'Kalender'}</button></div>
    ${ev.length ? ev.map((e) => { const d = new Date(e.dag + 'T12:00:00'); return `<a class="pa-evc" href="/bolag/${encodeURIComponent(e.k.sym)}?flik=${e.typ === 'rapport' ? 'rapporter' : 'kalender'}" data-link><span class="n-date"><span>${esc(bMon(d.getMonth()))}</span><b class="num">${d.getDate()}</b></span><span><b>${esc(ovName(e.k.sym))}</b><span class="small muted">${esc(evLbl(e))} · ${esc(whenTxt(e.dag).toLowerCase())}</span></span></a>`; }).join('') : `<p class="b-note">${kal ? (EN ? 'No reports or dividends the next four months.' : 'Inga rapporter eller utdelningar de närmaste fyra månaderna.') : (EN ? 'The calendar could not be fetched right now.' : 'Kalendern kunde inte hämtas just nu.')}</p>`}</section>`;
}
function paDD(el, hy) {
  if (!el || !hy?.dd?.length) return;
  const W = 600, H = 120; const n = hy.dd.length; const lo = Math.min(-1, ...hy.dd.map((p) => p[1]), ...hy.odd.map((p) => p[1])) * 1.1;
  const X = (i) => (i / (n - 1)) * W, Y = (v) => (v / lo) * (H - 4) + 2;
  const om = new Map(hy.odd); const line = hy.dd.map(([, v], i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const oline = hy.dd.map(([d], i) => (om.has(d) ? `${X(i).toFixed(1)},${Y(om.get(d)).toFixed(1)}` : null)).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + p).join('');
  const mi = hy.dd.findIndex(([d]) => d === hy.mddDay);
  const dt = (d) => new Date(d + 'T12:00:00').toLocaleDateString(L, { month: 'short', year: 'numeric' });
  el.innerHTML = `<div class="p-dd pa-ddc"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${EN ? 'Fall from peak' : 'Fall från toppen'}">
    <path d="${line}L${W},2L0,2Z" fill="var(--down)" opacity=".16"/>${oline ? `<path d="${oline}" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>` : ''}<path d="${line}" fill="none" stroke="var(--down)" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>
    ${mi >= 0 ? `<span class="pa-ddm" style="left:${(X(mi) / W * 100).toFixed(1)}%;top:${(Y(hy.mdd) / H * 100).toFixed(1)}%"></span><span class="pa-ddl num" style="left:${Math.min(80, X(mi) / W * 100).toFixed(1)}%">${bSign(hy.mdd)} ${esc(new Date(hy.mddDay + 'T12:00:00').toLocaleDateString(L, { day: 'numeric', month: 'short' }))}</span>` : ''}
    <span class="p-dd-y t num">0 %</span><span class="p-dd-y b num">${bSign(lo, 0)}</span></div>
    <div class="dd-axis small num"><span>${esc(dt(hy.dd[0][0]))}</span><span>${esc(dt(hy.dd[n - 1][0]))}</span></div>`;
}

/* ================= Världen: ett jordklot med världens börser =================
   Dra för att snurra, klicka på en marknad. Kurserna är riktiga, öppettiderna räknas i varje börs egen tid.
   Länderna ritas som prickar ur en karta med 1,5 graders rutor (Natural Earth via world-atlas). */
const W_LAND = '240;240;240;240;94,10,136;59,17,2,27,3,3,129;56,6,3,8,2,32,25,6,13,2,28,5,54;45,1,4,3,1,2,1,4,1,7,4,34,21,5,54,3,50;40,2,19,6,7,33,22,3,56,2,50;42,4,1,2,3,3,3,2,4,1,15,27,52,4,19,14,16,4,24;37,3,42,24,51,2,19,15,47;37,4,1,3,1,1,1,2,2,3,1,2,2,6,17,22,50,2,9,2,6,32,7,2,25;0,2,13,1,22,1,3,8,6,2,2,12,13,20,50,3,7,3,1,37,2,13,18,1;11,15,6,4,2,1,3,11,1,1,1,2,5,1,4,7,9,20,29,9,18,1,4,3,1,57,7,5,2;0,2,7,35,4,2,4,2,1,4,2,2,6,4,10,15,30,16,3,2,3,2,1,8,1,3,1,70;0,3,1,2,6,53,6,8,5,13,32,18,3,18,1,71;3,2,4,53,1,1,4,7,2,1,7,8,12,6,17,6,3,6,4,93;13,47,2,2,1,2,5,5,9,7,13,2,18,7,2,104,1;10,48,6,1,3,3,3,2,11,5,32,8,2,95,1,8,2;10,11,1,35,11,6,15,2,32,9,2,90,5,5,6;12,5,10,30,11,6,2,2,46,8,4,80,2,1,2,2,4,2,11;15,1,1,1,13,27,11,10,37,1,11,3,5,77,12,3,12;13,1,18,30,7,10,37,2,7,2,1,3,3,78,12,5,11;10,1,22,32,2,15,33,1,1,2,7,1,4,1,1,77,14,4,12;31,1,2,31,2,16,31,2,1,3,3,92,9,3,13;35,31,1,15,35,4,2,92,9,1,15;35,41,2,2,36,2,3,93,1,1,24;36,38,1,2,4,3,33,1,1,94,27;37,40,7,1,33,95,27;37,43,39,21,2,1,2,7,3,57,28;37,37,2,1,42,9,2,9,7,5,3,57,3,2,24;37,36,41,8,5,2,3,7,9,4,3,53,5,3,24;37,35,42,7,8,2,2,6,2,4,2,6,3,50,34;37,34,43,6,10,1,2,2,3,15,3,44,1,1,1,2,8,2,25;38,32,44,6,10,1,3,2,2,15,3,43,4,3,7,1,26;39,30,47,3,3,1,1,3,11,63,3,2,5,3,26;39,30,47,2,1,8,9,2,4,1,1,56,4,2,2,6,26;41,27,47,12,17,56,8,3,29;42,24,48,16,3,2,8,58,6,1,32;43,1,1,21,48,18,1,68,39;43,1,1,12,2,1,5,1,47,39,2,47,39;43,2,1,9,10,1,45,31,2,9,2,46,39;45,1,1,8,10,2,1,1,41,33,1,9,4,43,40;45,1,2,7,55,33,2,9,2,2,7,34,41;49,6,54,35,2,13,7,32,2,1,39;50,5,12,1,41,36,1,14,6,13,2,14,45;50,5,5,2,6,3,38,36,2,12,10,9,4,9,49;51,5,3,3,10,2,35,36,2,11,11,7,7,8,1,2,46;53,8,48,37,2,9,12,6,8,8,9,2,38;55,1,2,6,45,37,2,7,14,5,9,1,1,7,8,1,39;59,6,44,39,1,4,17,3,12,8,7,1,39;62,2,45,41,20,3,13,7,9,1,37;63,1,7,1,1,1,36,39,3,2,17,2,16,3,9,1,1,1,36;64,1,5,2,1,6,32,43,17,2,17,1,49;65,1,2,12,31,42,20,1,11,2,15,2,36;68,13,31,41,20,1,13,1,15,1,36;68,17,29,6,3,29,32,1,2,2,8,2,41;69,17,40,26,32,2,1,2,7,2,42;68,18,40,25,34,2,1,1,5,5,41;67,20,39,23,37,3,4,6,1,3,2,1,34;66,23,37,22,39,2,4,5,7,1,2,1,31;66,24,36,21,40,3,3,5,1,2,8,1,1,2,27;66,28,33,20,41,3,5,1,4,1,2,1,4,7,24;66,30,32,18,43,2,21,5,23;66,31,31,18,44,2,2,1,14,1,2,6,6,1,15;67,30,32,17,48,3,15,4,1,2,7,1,13;68,28,33,18,55,1,15,2,20;68,27,34,18,93;69,26,34,18,60,4,4,1,24;69,25,34,19,5,1,51,1,1,5,3,2,24;70,24,34,19,4,3,49,8,3,3,23;72,22,34,17,4,4,49,11,1,3,23;73,21,34,16,5,4,48,17,22;73,20,36,14,7,2,47,20,10,1,10;73,20,36,15,5,3,45,23,10,1,9;73,18,39,14,5,3,44,25,19;73,15,42,13,6,2,45,26,18;73,15,42,12,54,26,18;73,15,42,12,54,26,18;72,15,44,10,56,25,18;72,14,46,8,57,25,18;72,13,47,7,58,8,4,13,18;72,12,48,5,60,6,7,1,1,9,19;72,10,130,8,15,1,4;71,11,131,7,16,1,3;71,10,133,2,1,1,18,3,1;71,8,157,2,2;71,6,140,2,17,1,3;71,6,140,2,15,2,4;70,6,156,2,6;70,5,156,3,6;70,6,164;70,5,165;70,4,166;70,4,5,2,159;71,4,165;72,5,163;240;240;240;240;240;80,2,158;77,1,162;75,2,77,4,20,1,8,4,2,5,3,10,29;75,1,73,17,7,46,21;72,6,63,25,4,56,14;71,3,1,4,36,1,2,2,1,45,2,65,7;60,1,14,4,32,123,6;41,4,8,26,31,121,9;22,53,31,123,11;14,1,1,2,2,50,30,129,11;11,2,3,52,19,4,5,135,9;22,48,9,1,4,6,11,126,13;17,61,9,2,3,136,12;18,214,8;0,10,15,215;0,240;0,240;0,240';
// stad, land, region, lat, lon, tidszon, öppnar, stänger, huvudindex, namn, fler index
const W_MK = [
  ['sto', 'Stockholm', 'Sverige', 'Europa', 59.33, 18.07, 'Europe/Stockholm', '09:00', '17:30', '^OMX', 'OMXS30', []],
  ['osl', 'Oslo', 'Norge', 'Europa', 59.91, 10.75, 'Europe/Oslo', '09:00', '16:20', 'OBX.OL', 'OBX', []],
  ['cph', 'Köpenhamn', 'Danmark', 'Europa', 55.68, 12.57, 'Europe/Copenhagen', '09:00', '17:00', '^OMXC25', 'OMXC25', []],
  ['hel', 'Helsingfors', 'Finland', 'Europa', 60.17, 24.94, 'Europe/Helsinki', '10:00', '18:30', '^OMXH25', 'OMXH25', []],
  ['lon', 'London', 'Storbritannien', 'Europa', 51.51, -0.13, 'Europe/London', '08:00', '16:30', '^FTSE', 'FTSE 100', []],
  ['fra', 'Frankfurt', 'Tyskland', 'Europa', 50.11, 8.68, 'Europe/Berlin', '09:00', '17:30', '^GDAXI', 'DAX', [['^STOXX50E', 'Euro Stoxx 50']]],
  ['par', 'Paris', 'Frankrike', 'Europa', 48.86, 2.35, 'Europe/Paris', '09:00', '17:30', '^FCHI', 'CAC 40', []],
  ['nyc', 'New York', 'USA', 'Nordamerika', 40.71, -74.01, 'America/New_York', '09:30', '16:00', '^GSPC', 'S&P 500', [['^IXIC', 'Nasdaq'], ['^DJI', 'Dow Jones']]],
  ['tor', 'Toronto', 'Kanada', 'Nordamerika', 43.65, -79.38, 'America/Toronto', '09:30', '16:00', '^GSPTSE', 'TSX', []],
  ['mex', 'Mexico City', 'Mexiko', 'Latinamerika', 19.43, -99.13, 'America/Mexico_City', '08:30', '15:00', '^MXX', 'IPC', []],
  ['sao', 'São Paulo', 'Brasilien', 'Latinamerika', -23.55, -46.63, 'America/Sao_Paulo', '10:00', '17:00', '^BVSP', 'Bovespa', []],
  ['tyo', 'Tokyo', 'Japan', 'Asien och Oceanien', 35.68, 139.69, 'Asia/Tokyo', '09:00', '15:30', '^N225', 'Nikkei 225', []],
  ['sel', 'Seoul', 'Sydkorea', 'Asien och Oceanien', 37.57, 126.98, 'Asia/Seoul', '09:00', '15:30', '^KS11', 'KOSPI', []],
  ['hkg', 'Hongkong', 'Hongkong', 'Asien och Oceanien', 22.32, 114.17, 'Asia/Hong_Kong', '09:30', '16:00', '^HSI', 'Hang Seng', []],
  ['sha', 'Shanghai', 'Kina', 'Asien och Oceanien', 31.23, 121.47, 'Asia/Shanghai', '09:30', '15:00', '000001.SS', 'Shanghai Composite', []],
  ['bom', 'Mumbai', 'Indien', 'Asien och Oceanien', 19.08, 72.88, 'Asia/Kolkata', '09:15', '15:30', '^BSESN', 'Sensex', []],
  ['syd', 'Sydney', 'Australien', 'Asien och Oceanien', -33.87, 151.21, 'Australia/Sydney', '10:00', '16:00', '^AXJO', 'ASX 200', []]
].map(([id, city, land, region, lat, lon, tz, open, close, sym, index, more]) => ({ id, city, land, region, lat, lon, tz, open, close, sym, index, more }));
const W_REG = ['Europa', 'Nordamerika', 'Latinamerika', 'Asien och Oceanien'];
// Kortare handelsdagar i New York (stänger 13.00)
const W_HALF = { nyc: ['2026-11-27', '2026-12-24', '2027-11-26', '2027-12-24'] };
let W_DOTS = null;
const wDots = () => { if (W_DOTS) return W_DOTS; const out = [];
  W_LAND.split(';').forEach((r, j) => { let x = 0, on = 0; for (const n of r.split(',').map(Number)) { if (on) for (let i = x; i < x + n; i++) { const la = 90 - 0.75 - j * 1.5, lo = -180 + 0.75 + i * 1.5; const step = Math.max(1, Math.round(1 / Math.max(0.12, Math.cos(la * Math.PI / 180)))); if (i % step === 0) out.push([la, lo]); } x += n; on ^= 1; } });
  return (W_DOTS = out); };
const wHm = (tz, d = new Date()) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour12: false }).formatToParts(d); const g = (t) => p.find((x) => x.type === t)?.value;
  return { hm: `${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`, wd: g('weekday'), ymd: `${g('year')}-${g('month')}-${g('day')}` }; };
function wStatus(m, q) {
  const { hm, wd, ymd } = wHm(m.tz); const close = W_HALF[m.id]?.includes(ymd) ? '13:00' : m.close;
  const se = (t) => toSthlm(m.tz, t);
  const helg = wd === 'Sat' || wd === 'Sun';
  let open = !helg && hm >= m.open && hm < close;
  // Helgdag: inom öppettiden men ingen kurs från i dag på flera timmar
  if (open && q?.tid && Date.now() - new Date(q.tid).getTime() > 3 * 3600e3 && wHm(m.tz, new Date(q.tid)).ymd !== ymd) open = false;
  const txt = open ? `${EN ? 'Open · closes' : 'Öppen · stänger'} ${se(close)}` : helg ? (EN ? 'Closed today' : 'Stängd i dag') : hm < m.open ? `${EN ? 'Closed · opens' : 'Stängd · öppnar'} ${se(m.open)}` : (EN ? 'Closed for the day' : 'Stängd för dagen');
  return { open, local: hm, seOpen: se(m.open), seClose: se(close), half: close !== m.close, txt };
}
const wLight = () => document.documentElement.dataset.theme === 'light';
const wCol = (v) => { const L = wLight(); return v == null || v === 0 ? (L ? '#6B6F78' : '#8B919B') : v > 0 ? (L ? '#13844F' : '#4CC38A') : (L ? '#D1453B' : '#F07167'); };

function viewVarlden() {
  return `${topbar([['Världen', '/varlden']])}
  <div class="w-head"><div><h1>${EN ? 'World markets' : 'Världsmarknaden'}</h1><span class="small muted" id="w-sub">${EN ? 'Fetching the markets …' : 'Hämtar marknaderna …'}</span></div></div>
  <section class="b-card w-stage" aria-label="${EN ? 'Globe with the world\'s stock markets' : 'Jordklot med världens börser'}">
    <canvas class="w-globe" id="w-globe" aria-hidden="true"></canvas>
    <div class="w-left" id="w-left">${loading()}</div>
    <div class="w-det" id="w-det"></div>
    <div class="w-ctl"><button type="button" data-wz="1" aria-label="${EN ? 'Zoom in' : 'Zooma in'}">+</button><button type="button" data-wz="-1" aria-label="${EN ? 'Zoom out' : 'Zooma ut'}">−</button><button type="button" data-wz="0" aria-label="${EN ? 'Reset' : 'Återställ'}">⟲</button></div>
    <div class="w-hint small"><span>${EN ? 'Drag to spin' : 'Dra för att snurra'}</span><span><i style="background:#4CC38A"></i>${EN ? 'up' : 'upp'}</span><span><i style="background:#F07167"></i>${EN ? 'down' : 'ner'}</span><span>${EN ? 'pulsing = open' : 'pulserar = öppen'}</span></div>
    <div class="w-reg" id="w-reg"></div>
  </section>
  <section class="b-card w-list" aria-label="${EN ? 'All markets' : 'Alla marknader'}"><div class="b-ch"><h2 class="b-lbl">${EN ? 'All markets' : 'Alla marknader'}</h2><span class="small muted">${EN ? 'Tap to show on the globe' : 'Tryck för att visa på klotet'}</span></div><div id="w-rows">${loading()}</div></section>
  ${footer(EN ? 'Index levels from Yahoo Finance, change since the previous close. Opening hours without holidays except when the market has no trading today.' : 'Indexnivåer från Yahoo Finance, förändring sedan föregående stängning. Öppettider utan helgdagar, utom när börsen inte har handlats i dag.')}`;
}

async function mountVarlden() {
  const syms = W_MK.flatMap((m) => [m.sym, ...m.more.map((x) => x[0])]);
  const q = await getQuotes(syms); if (!$('#w-globe')) return;
  W_MK.forEach((m) => { const x = q[m.sym]; m.v = x?.kurs ?? null; m.chg = x?.d1 ?? null; m.cur = x?.valuta || ''; m.tid = x?.tid; m.st = wStatus(m, x); m.moreQ = m.more.map(([s, n]) => ({ s, n, v: q[s]?.kurs ?? null, chg: q[s]?.d1 ?? null })); });
  $('#w-sub').textContent = q.__hamtad ? `${new Date().toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long' })} · ${clock(new Date().toISOString())} ${EN ? 'Swedish time' : 'svensk tid'}` : errText(q.__error);
  const charts = {};
  const sel = { m: W_MK[0] };
  const glass = '';
  const pctOrMiss = (v) => (v == null ? `<span class="faint">${EN ? 'missing' : 'saknas'}</span>` : pct(v));
  const drawLeft = () => {
    const open = W_MK.filter((m) => m.st.open); const known = W_MK.filter((m) => m.chg != null); const up = known.filter((m) => m.chg > 0).length;
    const best = known.slice().sort((a, b) => b.chg - a.chg)[0], worst = known.slice().sort((a, b) => a.chg - b.chg)[0];
    const next = W_MK.filter((m) => !m.st.open && /öppnar|opens/.test(m.st.txt)).sort((a, b) => a.st.seOpen.localeCompare(b.st.seOpen))[0];
    const top = known.slice().sort((a, b) => Math.abs(b.chg) - Math.abs(a.chg)).slice(0, 4);
    $('#w-left').innerHTML = `<div class="w-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Right now' : 'Just nu'}</h2><span class="small muted">${esc(clock(new Date().toISOString()))}</span></div>
      <div class="w-k"><div><span>${EN ? 'Open markets' : 'Öppna börser'}</span><b class="num">${open.length} ${EN ? 'of' : 'av'} ${W_MK.length}</b></div><div><span>${EN ? 'Up today' : 'Upp i dag'}</span><b class="num up">${up} ${EN ? 'of' : 'av'} ${known.length}</b></div>
        <div><span>${EN ? 'Best' : 'Bäst'}</span><b class="up">${best ? esc(best.index) : '–'}</b></div><div><span>${EN ? 'Worst' : 'Sämst'}</span><b class="down">${worst ? esc(worst.index) : '–'}</b></div></div>
      <div class="w-open">${open.map((m) => `<button type="button" data-wsel="${m.id}">${esc(m.city)}</button>`).join('') || `<span class="small muted">${EN ? 'No market is open right now.' : 'Ingen börs är öppen just nu.'}</span>`}</div>
      ${next ? `<span class="small muted">${EN ? 'Next' : 'Nästa'}: ${esc(next.city)} ${EN ? 'opens' : 'öppnar'} ${esc(next.st.seOpen)}</span>` : ''}</div>
      <div class="w-card"><div class="b-ch"><h2 class="b-lbl">${EN ? 'Biggest moves' : 'Störst rörelse'}</h2><span class="small muted">${EN ? 'today' : 'i dag'}</span></div>
      ${top.map((m) => `<button type="button" class="w-tr" data-wsel="${m.id}"><span><b>${esc(m.index)}</b> <span class="muted">${esc(m.city)}</span></span><b class="num ${tone(m.chg)}">${pct(m.chg)}</b></button>`).join('')}</div>`;
  };
  const drawReg = () => { $('#w-reg').innerHTML = W_REG.map((r) => { const ms = W_MK.filter((m) => m.region === r); const k = ms.filter((m) => m.chg != null); const av = k.length ? k.reduce((s, m) => s + m.chg, 0) / k.length : null; const o = ms.filter((m) => m.st.open).length;
    return `<button type="button" class="w-card w-rc" data-wsel="${ms[0].id}"><span class="w-rh"><b>${esc(r)}</b><b class="num ${tone(av)}">${av != null ? pct(av) : '–'}</b></span><span class="w-rb">${ms.map((m) => `<i title="${esc(m.city)}" style="background:${wCol(m.chg)};opacity:${m.st.open ? 1 : 0.45}"></i>`).join('')}</span><span class="small muted">${ms.length} ${EN ? 'markets' : 'marknader'} · ${o ? `${o} ${EN ? 'open' : 'öppna'}` : (EN ? 'all closed' : 'alla stängda')}</span></button>`; }).join(''); };
  const drawRows = () => { $('#w-rows').innerHTML = W_REG.map((r) => `<div class="w-rg"><span class="small muted">${esc(r)}</span>${W_MK.filter((m) => m.region === r).map((m) => `<button type="button" class="w-row ${sel.m === m ? 'on' : ''}" data-wsel="${m.id}"><i class="w-dot ${m.st.open ? 'on' : ''}"></i><span><b>${esc(m.city)}</b> <span class="muted">${esc(m.index)}</span></span><span class="w-rsp" data-wsp="${m.id}">${charts[m.id] ? c2Spark(charts[m.id], 80, 22, wCol(m.chg), false) : ''}</span><span class="num r">${m.v != null ? esc(kr(m.v)) : ''}</span><b class="num r ${tone(m.chg)}">${pctOrMiss(m.chg)}</b></button>`).join('')}</div>`).join(''); };
  const drawDet = async () => {
    const m = sel.m; const el = $('#w-det'); if (!el) return;
    const pts = charts[m.id]; const m1 = pts?.length > 1 ? (pts[pts.length - 1][1] / pts[0][1] - 1) * 100 : null;
    el.innerHTML = `<div class="w-card w-dcard"><div class="b-ch"><span class="small muted">${esc(m.land)} · ${esc(m.region)}</span><span class="pill ${m.st.open ? 'up' : ''}">${m.st.open ? (EN ? 'Open' : 'Öppen') : (EN ? 'Closed' : 'Stängd')}</span></div>
      <h2 class="w-city">${esc(m.city)}</h2><span class="small muted">${esc(m.index)}${m.cur ? ' · ' + esc(m.cur) : ''}</span>
      <b class="num w-v">${m.v != null ? esc(kr(m.v)) : `<span class="faint">${EN ? 'Missing' : 'Saknas'}</span>`}</b>
      <span class="w-bd"><span class="pill ${tone(m.chg)}">${m.chg != null ? pct(m.chg) + (EN ? ' today' : ' i dag') : (EN ? 'Change missing' : 'Förändring saknas')}</span>${m1 != null ? `<span class="pill outline ${tone(m1)}">${pct(m1)} 1 ${EN ? 'mo' : 'mån'}</span>` : ''}</span>
      <div class="w-ch">${pts ? c2Spark(pts, 260, 84, wCol(m1)) : loading()}</div>
      <div class="dd-axis small num"><span>${EN ? 'a month ago' : 'för en månad sedan'}</span><span>${EN ? 'today' : 'i dag'}</span></div>
      <div class="b-kv"><span>${EN ? 'Local time' : 'Lokal tid'}</span><b class="num">${esc(m.st.local)}</b></div>
      <div class="b-kv"><span>${EN ? 'Open (Swedish time)' : 'Öppet (svensk tid)'}</span><b class="num">${esc(m.st.seOpen)}–${esc(m.st.seClose)}</b></div>
      <div class="b-kv"><span>Status</span><b class="${m.st.open ? 'up' : ''}">${esc(m.st.txt)}</b></div>
      ${m.moreQ.map((x) => `<div class="b-kv"><span>${esc(x.n)}</span><b class="num">${x.v != null ? esc(kr(x.v)) : ''} <span class="${tone(x.chg)}">${x.chg != null ? pct(x.chg) : ''}</span></b></div>`).join('')}
      ${m.st.half ? `<span class="b-src">${EN ? 'Shorter trading day today.' : 'Kortare handelsdag i dag.'}</span>` : ''}
      <a class="btn w-btn" href="/bolag/${encodeURIComponent(m.sym)}" data-link>${EN ? 'Show' : 'Visa'} ${esc(m.index)}</a></div>`;
    if (!pts) { const c = await api(`/api/chart?s=${encodeURIComponent(m.sym)}&r=1m`, 30 * 60e3).catch(() => null); charts[m.id] = closesByDay(c?.punkter); if (sel.m === m && charts[m.id].length > 1) drawDet(); }
  };
  const pick = (m, fly = true) => { sel.m = m; globe.select(m, fly); drawDet(); drawRows(); };
  drawLeft(); drawReg(); drawRows();
  const globe = wGlobe($('#w-globe'), { onSelect: (m) => { sel.m = m; drawDet(); drawRows(); } });
  pick(W_MK[0], false);
  $('.w-stage').addEventListener('click', (e) => { const b = e.target.closest('[data-wsel]'); if (b) { pick(W_MK.find((m) => m.id === b.dataset.wsel)); return; } const z = e.target.closest('[data-wz]'); if (z) globe.zoom(Number(z.dataset.wz)); });
  $('#w-rows').addEventListener('click', (e) => { const b = e.target.closest('[data-wsel]'); if (!b) return; pick(W_MK.find((m) => m.id === b.dataset.wsel)); $('.w-stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  // Kurvor för listan, en månad
  Promise.all(W_MK.map((m) => api(`/api/chart?s=${encodeURIComponent(m.sym)}&r=1m`, 30 * 60e3).catch(() => null))).then((cs) => { W_MK.forEach((m, i) => { charts[m.id] = closesByDay(cs[i]?.punkter); }); if ($('#w-rows')) { drawRows(); drawDet(); } });
}

function wGlobe(canvas, opt) {
  const ctx = canvas.getContext('2d'); const dpr = Math.min(2, window.devicePixelRatio || 1); const dots = wDots();
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, zoom = 1, rotLon = -12, rotLat = 26, drag = null, idle = 0, target = null, hover = null, sel = null, alive = true, raf = 0, t0 = performance.now();
  const size = () => { const b = canvas.getBoundingClientRect(); W = b.width; H = b.height; canvas.width = W * dpr; canvas.height = H * dpr; R = (W < 700 ? Math.min(W, H) * 0.42 : Math.min(W * 0.27, H * 0.4)) * zoom; cx = W / 2; cy = H / 2 - (W < 700 ? 0 : 30); };
  size(); const ro = new ResizeObserver(size); ro.observe(canvas);
  const rad = Math.PI / 180;
  const proj = (lat, lon) => { const l = (lon + rotLon) * rad, p = lat * rad, c = rotLat * rad;
    const x = Math.cos(p) * Math.sin(l), y = Math.cos(c) * Math.sin(p) - Math.sin(c) * Math.cos(p) * Math.cos(l), z = Math.sin(c) * Math.sin(p) + Math.cos(c) * Math.cos(p) * Math.cos(l); return [cx + x * R, cy - y * R, z]; };
  const draw = (t) => {
    if (!alive) return; const dt = Math.min(50, t - t0); t0 = t;
    if (target) { const dl = ((target[0] - rotLon + 540) % 360) - 180, da = target[1] - rotLat; rotLon += dl * 0.08; rotLat += da * 0.08; if (Math.abs(dl) < 0.1 && Math.abs(da) < 0.1) target = null; }
    else if (!drag && !still && !document.hidden) { idle += dt; if (idle > 3000) rotLon += dt * 0.004; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const L = wLight(); // ljust tema: vitt klot med orange länder och mörk text
    let g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35); g.addColorStop(0, L ? 'rgba(232,89,12,.16)' : 'rgba(255,122,51,.2)'); g.addColorStop(1, 'rgba(255,122,51,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, 7); ctx.fill();
    g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R); g.addColorStop(0, L ? '#FFFFFF' : '#1B1712'); g.addColorStop(1, L ? '#EEEFF2' : '#0B0C10'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.strokeStyle = L ? 'rgba(232,89,12,.4)' : 'rgba(255,122,51,.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.35); ctx.strokeStyle = L ? 'rgba(232,89,12,.28)' : 'rgba(255,154,92,.2)'; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.22, R * 0.38, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    ctx.strokeStyle = document.documentElement.dataset.theme === 'light' ? 'rgba(30,32,40,.06)' : 'rgba(255,255,255,.04)';
    for (let la = -60; la <= 60; la += 30) { ctx.beginPath(); let f = true; for (let lo = -180; lo <= 180; lo += 4) { const [x, y, z] = proj(la, lo); if (z < 0) { f = true; continue; } if (f) ctx.moveTo(x, y); else ctx.lineTo(x, y); f = false; } ctx.stroke(); }
    for (let lo = -180; lo < 180; lo += 30) { ctx.beginPath(); let f = true; for (let la = -90; la <= 90; la += 4) { const [x, y, z] = proj(la, lo); if (z < 0) { f = true; continue; } if (f) ctx.moveTo(x, y); else ctx.lineTo(x, y); f = false; } ctx.stroke(); }
    const ds = Math.max(1, R / 190);
    for (let i = 0; i < dots.length; i++) { const [x, y, z] = proj(dots[i][0], dots[i][1]); if (z <= 0) continue; ctx.fillStyle = L ? `rgba(${(225 - z * 10) | 0},${(95 + z * 25) | 0},${(30 + z * 20) | 0},${(0.18 + z * 0.62).toFixed(2)})` : `rgba(255,${(150 + z * 40) | 0},${(90 + z * 50) | 0},${(0.12 + z * 0.55).toFixed(2)})`; ctx.fillRect(x - ds * 0.75, y - ds * 0.75, ds * 1.5, ds * 1.5); }
    const pulse = (t / 1000) % 1; const labs = [];
    if (sel) { const p = proj(sel.lat, sel.lon); if (p[2] > 0.05) labs.push(p); }
    for (const m of W_MK) { const p = proj(m.lat, m.lon); m._p = p; const [x, y, z] = p; if (z <= 0.05) continue; const c = wCol(m.chg);
      if (m.st?.open && !still) { ctx.strokeStyle = c; ctx.globalAlpha = (1 - pulse) * 0.8 * z; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6 + pulse * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.fillStyle = c; ctx.globalAlpha = m.st?.open ? 1 : 0.55; ctx.beginPath(); ctx.arc(x, y, m === sel ? 6.5 : 4.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      if (m === sel || m === hover) { ctx.strokeStyle = L ? '#16171B' : '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke(); }
      const near = labs.some((q) => q !== p && Math.abs(q[0] - x) < 70 && Math.abs(q[1] - y) < 14);
      if (z > 0.35 && (m === sel || m === hover || !near)) { if (m !== sel) labs.push(p); ctx.font = `${m === sel ? '600 13px' : '500 11.5px'} Onest, Arial, sans-serif`; ctx.fillStyle = m === sel ? (L ? '#16171B' : '#fff') : L ? `rgba(22,23,27,${(0.4 + z * 0.5).toFixed(2)})` : `rgba(232,234,237,${(0.35 + z * 0.55).toFixed(2)})`; ctx.fillText(m.city, x + 10, y + 4); } }
    raf = requestAnimationFrame(draw);
  };
  const pickAt = (e) => { const b = canvas.getBoundingClientRect(); const px = e.clientX - b.left, py = e.clientY - b.top; let best = null, bd = 18; for (const m of W_MK) { if (!m._p || m._p[2] <= 0.05) continue; const d = Math.hypot(m._p[0] - px, m._p[1] - py); if (d < bd) { bd = d; best = m; } } return best; };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lon: rotLon, lat: rotLat, moved: false }; canvas.setPointerCapture(e.pointerId); target = null; });
  canvas.addEventListener('pointermove', (e) => { if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; const k = 0.35 / zoom; rotLon = drag.lon + dx * k; rotLat = Math.max(-70, Math.min(70, drag.lat + dy * k)); idle = 0; } else { hover = pickAt(e); canvas.style.cursor = hover ? 'pointer' : 'grab'; } });
  canvas.addEventListener('pointerup', (e) => { if (drag && !drag.moved) { const m = pickAt(e); if (m) { api.select(m); opt.onSelect?.(m); } } drag = null; idle = 0; });
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); api.zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  const api = { select(m, fly = true) { sel = m; if (fly) target = [-m.lon, Math.max(-50, Math.min(50, m.lat * 0.8))]; else { rotLon = -m.lon; rotLat = Math.max(-50, Math.min(50, m.lat * 0.8)); } idle = 0; },
    zoom(d) { zoom = d === 0 ? 1 : Math.max(0.7, Math.min(2.2, zoom * (d > 0 ? 1.2 : 1 / 1.2))); if (d === 0) { rotLon = -12; rotLat = 26; } size(); } };
  raf = requestAnimationFrame(draw);
  document.addEventListener('mk-navigate', () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); }, { once: true });
  return api;
}

window.addEventListener('popstate', render);
// När man pekar på en bolagslänk hämtas bolagsdatan i förväg, så att sidan öppnas direkt vid klick
{ let last = '';
  const warm = (e) => { const a = e.target.closest?.('a[href^="/bolag/"]'); if (!a) return; const sym = decodeURIComponent(a.getAttribute('href').split('/')[2].split('?')[0] || ''); if (!sym || sym === last) return; last = sym; api('/api/stock?s=' + encodeURIComponent(sym), 10 * 60e3); };
  document.addEventListener('pointerover', warm, { passive: true }); document.addEventListener('touchstart', warm, { passive: true }); }
// Kolla inloggningen först så att ingenting av sidan syns innan
(async () => {
  document.body.classList.add('booting');
  $('#main').innerHTML = loading(EN ? 'Loading …' : 'Laddar …');
  await startI18n();
  await bootAccount().catch(() => {});
  await accCfg().catch(() => {});
  document.body.classList.remove('booting');
  render();
  // Kom man in via bekräftelselänken i mejlet: välkomna och gå vidare
  if (ACC.user && ACC.fromLink) { toast(`Välkommen${firstName() ? ', ' + firstName() : ''}!`, ACC.viaGoogle ? 'Du är inloggad med Google.' : 'Din e-post är bekräftad och du är inloggad.'); goAfterLogin(); }
})();
setTimeout(checkAlarms, 5000);
setTimeout(checkKoll, 12000);
setInterval(checkKoll, 30 * 60e3);
setInterval(checkAlarms, 60e3);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
