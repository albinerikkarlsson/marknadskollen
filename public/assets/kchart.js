// Kursdiagrammet: linje eller staplar, valfri period och tid per stapel, indikatorer, ritverktyg och händelser.
// Laddas bara när ett diagram visas. Ritningar och val sparas via funktionerna som skickas in (på kontot när man är inloggad).
// Allt ritas som SVG i lager: grunden ritas om när data eller skala ändras, hårkorset för sig vid varje musrörelse.

const NS = 'http://www.w3.org/2000/svg';
const DAYS = ['sön', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const AXW = 72; const XAH = 24; const PANE_H = 110;

// ---------- Tid per stapel och perioder ----------
const RES = {
  '1m': { sv: '1 minut', en: '1 minute', s: '1 min', api: '1m' }, '5m': { sv: '5 minuter', en: '5 minutes', s: '5 min', api: '5m' },
  '15m': { sv: '15 minuter', en: '15 minutes', s: '15 min', api: '15m' }, '30m': { sv: '30 minuter', en: '30 minutes', s: '30 min', api: '30m' },
  '60m': { sv: '1 timme', en: '1 hour', s: '1 tim', api: '60m' }, '120m': { sv: '2 timmar', en: '2 hours', s: '2 tim', api: '60m', agg: 120 },
  '240m': { sv: '4 timmar', en: '4 hours', s: '4 tim', api: '60m', agg: 240 }, 'd': { sv: '1 dag', en: '1 day', s: '1 dag', api: '1d' },
  'w': { sv: '1 vecka', en: '1 week', s: '1 v', api: '1wk' }, 'mo': { sv: '1 månad', en: '1 month', s: '1 mån', api: '1mo' }
};
const PER = [
  { k: '1D', sv: '1 dag', en: '1 day', res: ['1m', '5m', '15m', '30m', '60m'], def: '5m', days: 1 },
  { k: '1V', sv: '1 vecka', en: '1 week', res: ['5m', '15m', '30m', '60m', '120m', '240m', 'd'], def: '60m', days: 5 },
  { k: '1M', sv: '1 månad', en: '1 month', res: ['15m', '30m', '60m', '120m', '240m', 'd'], def: '60m', months: 1 },
  { k: '3M', sv: '3 månader', en: '3 months', res: ['60m', '120m', '240m', 'd', 'w'], def: 'd', months: 3 },
  { k: '6M', sv: '6 månader', en: '6 months', res: ['60m', '240m', 'd', 'w'], def: 'd', months: 6 },
  { k: 'YTD', sv: 'I år', en: 'Year to date', res: ['240m', 'd', 'w'], def: 'd', ytd: true },
  { k: '1Y', sv: '1 år', en: '1 year', res: ['240m', 'd', 'w'], def: 'd', months: 12 },
  { k: '3Y', sv: '3 år', en: '3 years', res: ['d', 'w', 'mo'], def: 'd', months: 36 },
  { k: '5Y', sv: '5 år', en: '5 years', res: ['d', 'w', 'mo'], def: 'w', months: 60 },
  { k: 'MAX', sv: 'Max', en: 'Max', res: ['w', 'mo'], def: 'w', max: true }
];
const SHORT = ['1D', '1V', '1M'];

// ---------- Indikatorer ----------
// kind: ov = i grafen, pane = egen ruta under. need: vad som behövs från källan. intra: bara för kurser under dagen.
const IND = {
  sma1: { kind: 'ov', sv: 'SMA', sub: 'Glidande medelvärde', col: '#F2C14E', par: [20] },
  sma2: { kind: 'ov', sv: 'SMA', sub: 'Glidande medelvärde', col: '#FF7A33', par: [50] },
  sma3: { kind: 'ov', sv: 'SMA', sub: 'Glidande medelvärde', col: '#B48CFF', par: [200] },
  ema1: { kind: 'ov', sv: 'EMA', sub: 'Exponentiellt medelvärde', col: '#7FB2FF', par: [9] },
  ema2: { kind: 'ov', sv: 'EMA', sub: 'Exponentiellt medelvärde', col: '#5ED3C9', par: [21] },
  bb: { kind: 'ov', sv: 'Bollinger', sub: 'Band, standardavvikelser', col: '#9AA1AC', par: [20, 2] },
  vwap: { kind: 'ov', sv: 'VWAP', sub: 'Snittpris vägt med omsättning, per dag', col: '#E58FD1', par: [], intra: true },
  ich: { kind: 'ov', sv: 'Ichimoku', sub: 'Moln, bas- och vändlinje', col: '#5ED3C9', par: [9, 26, 52] },
  vol: { kind: 'pane', sv: 'Volym', sub: 'Omsatta aktier per stapel', col: '#7FB2FF', par: [20] },
  rsi: { kind: 'pane', sv: 'RSI', sub: 'Styrka 0–100', col: '#B48CFF', par: [14] },
  macd: { kind: 'pane', sv: 'MACD', sub: 'Linje, signal och histogram', col: '#7FB2FF', par: [12, 26, 9] },
  stoch: { kind: 'pane', sv: 'Stokastisk', sub: '%K och %D, 0–100', col: '#5ED3C9', par: [14, 3, 3] },
  willr: { kind: 'pane', sv: 'Williams %R', sub: '−100 till 0', col: '#F2C14E', par: [14] },
  cci: { kind: 'pane', sv: 'CCI', sub: 'Avvikelse från snittet', col: '#7FB2FF', par: [20] },
  atr: { kind: 'pane', sv: 'ATR', sub: 'Snittrörelse per stapel', col: '#F07167', par: [14] },
  adx: { kind: 'pane', sv: 'ADX', sub: 'Trendstyrka med +DI och −DI', col: '#F2C14E', par: [14] },
  obv: { kind: 'pane', sv: 'OBV', sub: 'Omsättning upp minus ned', col: '#5ED3C9', par: [] },
  mfi: { kind: 'pane', sv: 'MFI', sub: 'RSI med omsättning, 0–100', col: '#E58FD1', par: [14] },
  mom: { kind: 'pane', sv: 'Momentum', sub: 'Förändring i kronor', col: '#F2C14E', par: [10] },
  roc: { kind: 'pane', sv: 'ROC', sub: 'Förändring i procent', col: '#7FB2FF', par: [12] },
  dd: { kind: 'pane', sv: 'Under toppen', sub: 'Fall från högsta kursen i perioden', col: '#F07167', par: [] }
};
const IND_GROUPS = [['Trend i grafen', 'Trend in the chart', ['sma1', 'sma2', 'sma3', 'ema1', 'ema2', 'bb', 'vwap', 'ich']],
  ['Momentum', 'Momentum', ['rsi', 'macd', 'stoch', 'willr', 'cci', 'mom', 'roc']],
  ['Volym och svängningar', 'Volume and volatility', ['vol', 'obv', 'mfi', 'atr', 'adx', 'dd']]];
const indLabel = (k, par) => { const d = IND[k]; return par && par.length ? `${d.sv} ${par.join(', ')}` : d.sv; };

const sma = (a, n) => { const o = Array(a.length).fill(null); let s = 0, c = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (v != null) { s += v; c++; } if (i >= n) { const w = a[i - n]; if (w != null) { s -= w; c--; } } if (i >= n - 1 && c === n) o[i] = s / n; } return o; };
const emaA = (a, n) => { const k = 2 / (n + 1); const o = Array(a.length).fill(null); let e = null, seen = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (v == null) continue; seen++; e = e == null ? v : v * k + e * (1 - k); if (seen >= n) o[i] = e; } return o; };
const wilder = (a, n) => { const o = Array(a.length).fill(null); let s = null, cnt = 0, sum = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (v == null) continue; if (s == null) { sum += v; cnt++; if (cnt === n) { s = sum / n; o[i] = s; } } else { s = (s * (n - 1) + v) / n; o[i] = s; } } return o; };
const hiLo = (H, L, i, n) => { let h = -Infinity, l = Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) { if (H[j] > h) h = H[j]; if (L[j] < l) l = L[j]; } return [h, l]; };

function calc(key, par, S) {
  const { o: O, h: H, l: L, c: C, v: V } = S; const N = C.length;
  switch (key) {
    case 'sma1': case 'sma2': case 'sma3': return { a: sma(C, par[0]) };
    case 'ema1': case 'ema2': return { a: emaA(C, par[0]) };
    case 'bb': { const m = sma(C, par[0]); const up = Array(N).fill(null), dn = Array(N).fill(null);
      for (let i = par[0] - 1; i < N; i++) { if (m[i] == null) continue; let s = 0; for (let j = i - par[0] + 1; j <= i; j++) s += (C[j] - m[i]) ** 2; const sd = Math.sqrt(s / par[0]); up[i] = m[i] + par[1] * sd; dn[i] = m[i] - par[1] * sd; }
      return { a: m, up, dn }; }
    case 'vwap': { const a = Array(N).fill(null); let pv = 0, vv = 0, day = null;
      for (let i = 0; i < N; i++) { const d = S.day[i]; if (d !== day) { day = d; pv = 0; vv = 0; } const tp = (H[i] + L[i] + C[i]) / 3; if (V[i]) { pv += tp * V[i]; vv += V[i]; } a[i] = vv ? pv / vv : null; } return { a }; }
    case 'ich': { const [p1, p2, p3] = par; const mid = (n, i) => { const [h, l] = hiLo(H, L, i, n); return (h + l) / 2; };
      const tk = C.map((_, i) => (i >= p1 - 1 ? mid(p1, i) : null)); const kj = C.map((_, i) => (i >= p2 - 1 ? mid(p2, i) : null));
      const sa = Array(N).fill(null), sb = Array(N).fill(null);
      for (let i = 0; i < N; i++) { const j = i - p2; if (j >= 0) { if (tk[j] != null && kj[j] != null) sa[i] = (tk[j] + kj[j]) / 2; if (j >= p3 - 1) sb[i] = mid(p3, j); } }
      return { tk, kj, sa, sb }; }
    case 'vol': return { a: V.map((x) => x ?? 0), m: sma(V.map((x) => x ?? 0), par[0]) };
    case 'rsi': { const up = C.map((v, i) => (i ? Math.max(v - C[i - 1], 0) : null)); const dn = C.map((v, i) => (i ? Math.max(C[i - 1] - v, 0) : null));
      const au = wilder(up, par[0]), ad = wilder(dn, par[0]); return { a: au.map((u, i) => (u == null || ad[i] == null ? null : ad[i] === 0 ? 100 : 100 - 100 / (1 + u / ad[i]))) }; }
    case 'macd': { const e1 = emaA(C, par[0]), e2 = emaA(C, par[1]); const m = C.map((_, i) => (e1[i] == null || e2[i] == null ? null : e1[i] - e2[i])); const s = emaA(m, par[2]);
      return { a: m, s, h: m.map((v, i) => (v == null || s[i] == null ? null : v - s[i])) }; }
    case 'stoch': { const raw = C.map((v, i) => { if (i < par[0] - 1) return null; const [h, l] = hiLo(H, L, i, par[0]); return h === l ? 50 : ((v - l) / (h - l)) * 100; }); const k = sma(raw, par[1]); return { a: k, s: sma(k, par[2]) }; }
    case 'willr': return { a: C.map((v, i) => { if (i < par[0] - 1) return null; const [h, l] = hiLo(H, L, i, par[0]); return h === l ? -50 : ((h - v) / (h - l)) * -100; }) };
    case 'cci': { const tp = C.map((v, i) => (H[i] + L[i] + v) / 3); const m = sma(tp, par[0]);
      return { a: tp.map((v, i) => { if (m[i] == null) return null; let md = 0; for (let j = i - par[0] + 1; j <= i; j++) md += Math.abs(tp[j] - m[i]); md /= par[0]; return md ? (v - m[i]) / (0.015 * md) : 0; }) }; }
    case 'atr': { const tr = C.map((_, i) => (i ? Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1])) : H[i] - L[i])); return { a: wilder(tr, par[0]) }; }
    case 'adx': { const n = par[0]; const tr = [], pdm = [], ndm = [];
      for (let i = 0; i < N; i++) { if (!i) { tr.push(null); pdm.push(null); ndm.push(null); continue; } const up = H[i] - H[i - 1], dw = L[i - 1] - L[i];
        pdm.push(up > dw && up > 0 ? up : 0); ndm.push(dw > up && dw > 0 ? dw : 0); tr.push(Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]))); }
      const atr = wilder(tr, n), ap = wilder(pdm, n), an = wilder(ndm, n);
      const pdi = atr.map((t, i) => (t ? (ap[i] / t) * 100 : null)), ndi = atr.map((t, i) => (t ? (an[i] / t) * 100 : null));
      const dx = pdi.map((p, i) => (p == null || ndi[i] == null || p + ndi[i] === 0 ? null : (Math.abs(p - ndi[i]) / (p + ndi[i])) * 100));
      return { a: wilder(dx, n), p: pdi, m: ndi }; }
    case 'obv': { const a = Array(N).fill(0); for (let i = 1; i < N; i++) a[i] = a[i - 1] + (C[i] > C[i - 1] ? V[i] || 0 : C[i] < C[i - 1] ? -(V[i] || 0) : 0); return { a }; }
    case 'mfi': { const tp = C.map((v, i) => (H[i] + L[i] + v) / 3); const a = Array(N).fill(null);
      for (let i = par[0]; i < N; i++) { let pos = 0, neg = 0; for (let j = i - par[0] + 1; j <= i; j++) { const f = tp[j] * (V[j] || 0); if (tp[j] > tp[j - 1]) pos += f; else if (tp[j] < tp[j - 1]) neg += f; } a[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg); } return { a }; }
    case 'mom': return { a: C.map((v, i) => (i >= par[0] ? v - C[i - par[0]] : null)) };
    case 'roc': return { a: C.map((v, i) => (i >= par[0] ? (v / C[i - par[0]] - 1) * 100 : null)) };
    case 'dd': return { a: null }; // räknas för det som syns, i ritningen
    default: return {};
  }
}

// ---------- Ritverktyg ----------
const TOOLS = {
  cursor: { sv: 'Markör', en: 'Cursor', n: 0 }, cross: { sv: 'Hårkors', en: 'Crosshair', n: 0 },
  trend: { sv: 'Trendlinje', en: 'Trend line', n: 2 }, ray: { sv: 'Stråle', en: 'Ray', n: 2 }, ext: { sv: 'Förlängd linje', en: 'Extended line', n: 2 },
  hline: { sv: 'Horisontell linje', en: 'Horizontal line', n: 1 }, hray: { sv: 'Horisontell stråle', en: 'Horizontal ray', n: 1 }, vline: { sv: 'Vertikal linje', en: 'Vertical line', n: 1 },
  chan: { sv: 'Parallell kanal', en: 'Parallel channel', n: 3 },
  fib: { sv: 'Fibonacci-retracement', en: 'Fib retracement', n: 2 }, fibext: { sv: 'Fibonacci-förlängning', en: 'Fib extension', n: 3 }, fibfan: { sv: 'Fibonacci-solfjäder', en: 'Fib fan', n: 2 },
  rect: { sv: 'Rektangel', en: 'Rectangle', n: 2 }, tri: { sv: 'Triangel', en: 'Triangle', n: 3 }, range: { sv: 'Prisintervall', en: 'Price range', n: 2 },
  pencil: { sv: 'Rita fritt', en: 'Free draw', n: -1 }, marker: { sv: 'Överstrykningspenna', en: 'Highlighter', n: -1 }, arrow: { sv: 'Pil', en: 'Arrow', n: 2 },
  text: { sv: 'Text', en: 'Text', n: 1 }, note: { sv: 'Anteckning', en: 'Note', n: 1 }, measure: { sv: 'Mät pris och tid', en: 'Measure', n: 2 }
};
const TB = [
  { id: 'cur', sv: 'Markör', en: 'Cursor', items: ['cursor', 'cross'], d: 'M5 3v13l3.6-3.4 2.6 5.2 2-1-2.6-5.1H16z' },
  { id: 'lines', sv: 'Linjer', en: 'Lines', items: ['trend', 'ray', 'ext', 'hline', 'hray', 'vline', 'chan'], d: 'M3 17L17 3M3 17h0M17 3h0', sep: true },
  { id: 'fib', sv: 'Fibonacci', en: 'Fibonacci', items: ['fib', 'fibext', 'fibfan'], d: 'M2 3h16M2 7.5h16M2 11h16M2 16h16' },
  { id: 'shapes', sv: 'Former', en: 'Shapes', items: ['rect', 'tri', 'range'], d: 'M3 5h14v10H3z' },
  { id: 'pens', sv: 'Penna', en: 'Pen', items: ['pencil', 'marker', 'arrow'], d: 'M3 16c2-6 4-1 6-5s3-6 8-8' },
  { id: 'txt', sv: 'Text', en: 'Text', items: ['text', 'note'], d: 'M4 4h12M10 4v13' },
  { id: 'meas', sv: 'Mät', en: 'Measure', items: ['measure'], d: 'M2 10h16M2 7v6M18 7v6M6 9v2M10 8.5v3M14 9v2' },
  { id: 'magnet', sv: 'Magnet: fäst vid kursen', en: 'Magnet: snap to price', toggle: 'magnet', d: 'M5 3v7a5 5 0 0 0 10 0V3M5 6h3M12 6h3', sep: true },
  { id: 'lock', sv: 'Lås ritningar', en: 'Lock drawings', toggle: 'lock', d: 'M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9' },
  { id: 'hide', sv: 'Dölj ritningar', en: 'Hide drawings', toggle: 'hide', d: 'M2 10s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6zM10 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z' },
  { id: 'clear', sv: 'Radera alla ritningar', en: 'Delete all drawings', action: 'clear', d: 'M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11' }
];
const COLS = { trend: 'currentColor', ray: 'currentColor', ext: 'currentColor', arrow: 'currentColor', hline: '#7FB2FF', hray: '#7FB2FF', vline: '#9AA1AC', chan: '#5ED3C9', fib: '#F2C14E', fibext: '#F2C14E', fibfan: '#F2C14E', rect: '#B48CFF', tri: '#B48CFF', range: '#7FB2FF', pencil: 'currentColor', marker: '#F2C14E', text: 'currentColor', note: '#F2C14E', measure: '#4CC38A' };
const EVK = { kop: { col: '#4CC38A', l: 'K', sv: 'Ledningen köper', en: 'Insider buys' }, salj: { col: '#F07167', l: 'S', sv: 'Ledningen säljer', en: 'Insider sells' }, opt: { col: '#9AA1AC', l: 'O', sv: 'Optionsprogram', en: 'Option programs' }, blank: { col: '#7FB2FF', l: 'B', sv: 'Blankning', en: 'Short selling' }, utd: { col: '#F2C14E', l: 'U', sv: 'Utdelning', en: 'Dividend' } };

// ---------- Hämtning ----------
const MEM = new Map();
// Börsens tidsskillnad mot UTC för varje dag, så att sommartid blir rätt även för gamla kurser
function tzOffset(tz, fallback) {
  let f = null; try { if (tz) f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); } catch { f = null; }
  if (!f) return () => fallback;
  const cache = new Map();
  return (t) => { const d = Math.floor(t / 86400); let v = cache.get(d); if (v == null) { const at = d * 86400 + 43200; const p = {}; for (const x of f.formatToParts(new Date(at * 1000))) p[x.type] = x.value;
    v = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) / 1000 - at; cache.set(d, v); } return v; };
}
async function load(sym, api) {
  const key = sym + '|' + api; const hit = MEM.get(key);
  if (hit && Date.now() - hit.at < (api === '1d' || api === '1wk' || api === '1mo' ? 20 * 60e3 : 90e3)) return hit.p;
  const p = fetch(`/api/ohlc?s=${encodeURIComponent(sym)}&i=${api}`).then(async (r) => { const j = await r.json().catch(() => null); if (!r.ok || !j || j.error) throw Object.assign(new Error('ohlc'), { code: j?.error || 'upstream' }); return j; });
  MEM.set(key, { at: Date.now(), p }); p.catch(() => MEM.delete(key)); return p;
}

export function mountChart(root, o) {
  const EN = !!o.EN; const pro = o.mode === 'pro';
  const T = (sv, en) => (EN ? en : sv);
  // Talformat skapas en gång per antal decimaler. toLocaleString med inställningar är långsamt när det körs vid varje musrörelse.
  const NFC = new Map(); const nf = (v, d) => { if (v == null || !Number.isFinite(v)) return '–'; let f = NFC.get(d); if (!f) { f = new Intl.NumberFormat(EN ? 'en-GB' : 'sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d }); NFC.set(d, f); } return f.format(v); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const U = o.unit || '';
  // Ny nyckel: alla börjar utan indikatorer, även de som provade diagrammet innan
  const pkey = pro ? 'kd2' : 'kdl2';
  const saved = { ...(o.getPrefs?.()?.[pkey] || {}) };
  const defInd = {};
  const st = {
    per: PER.some((p) => p.k === saved.per) ? saved.per : '1Y', resBy: saved.resBy || {}, type: saved.type === 'bars' ? 'bars' : 'line',
    ind: saved.ind && typeof saved.ind === 'object' ? saved.ind : defInd, par: saved.par || {}, ev: saved.ev || { salj: true, kop: true, blank: true, opt: false, utd: true },
    tool: 'cursor', open: null, pending: [], hover: null, drag: null, ax: null, view: null, yAuto: true, yScale: 1, yShift: 0, magnet: true, lock: false, hide: false, sel: -1
  };
  const save = () => o.setPrefs?.({ [pkey]: { per: st.per, resBy: st.resBy, type: st.type, ind: st.ind, par: st.par, ev: st.ev } });
  const per = () => PER.find((p) => p.k === st.per);
  const res = () => { const p = per(); const r = st.resBy[st.per]; return p.res.includes(r) ? r : p.def; };
  const parOf = (k) => (Array.isArray(st.par[k]) && st.par[k].length === IND[k].par.length ? st.par[k] : IND[k].par);
  let S = null; let err = null; let loadingRes = null; let events = []; let dims = { W: 600 };

  if (!root.id) root.id = 'kc' + Math.random().toString(36).slice(2, 8);
  root.classList.add('kc', pro ? 'kc-pro' : 'kc-lite');
  root.innerHTML = `
    <div class="kc-top">
      <div class="kc-read"><b class="num kc-px">–</b><span class="num kc-chg"></span><span class="kc-when"></span></div>
      <div class="kc-ctrl">
        <div class="kc-dd"><button type="button" class="kc-btn" data-open="per" aria-haspopup="menu" aria-expanded="false"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="12" rx="2"/><path d="M1.5 6.5h13M5 1v3M11 1v3"/></svg><span class="kc-perl"></span><i class="kc-chev"></i></button><div class="kc-menu kc-permenu" role="menu" hidden></div></div>
        <div class="kc-dd"><button type="button" class="kc-btn" data-open="res" aria-haspopup="menu" aria-expanded="false" title="${T('Tid per stapel', 'Time per bar')}"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg><span class="kc-resl"></span><i class="kc-chev"></i></button><div class="kc-menu kc-resmenu" role="menu" hidden></div></div>
        <div class="kc-seg" role="group" aria-label="${T('Typ av diagram', 'Chart type')}"><button type="button" data-type="line">${T('Linje', 'Line')}</button><button type="button" data-type="bars">${T('Staplar', 'Bars')}</button></div>
        <div class="kc-dd"><button type="button" class="kc-btn" data-open="ind" aria-haspopup="dialog" aria-expanded="false"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 12 5 7.5 8 10l6.5-6.5M1.5 14.5h13"/></svg>${pro ? T('Indikatorer', 'Indicators') : T('Visa', 'Show')}<span class="kc-cnt"></span><i class="kc-chev"></i></button><div class="kc-menu kc-indmenu" role="dialog" aria-label="${T('Indikatorer', 'Indicators')}" hidden></div></div>
        ${pro ? `<button type="button" class="kc-ib" data-act="undo" aria-label="${T('Ångra senaste ritningen', 'Undo last drawing')}" title="${T('Ångra', 'Undo')}"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3 2 6l3 3M2 6h7.5a4.5 4.5 0 0 1 0 9H6"/></svg></button>` : ''}
      </div>
    </div>
    <div class="kc-body">
      ${pro ? `<div class="kc-tools" role="toolbar" aria-label="${T('Ritverktyg', 'Drawing tools')}"></div>` : ''}
      <div class="kc-col">
        <div class="kc-legend"><span class="kc-leg"></span><span class="kc-hint"></span><span class="kc-grow"></span>
          <span class="kc-scale"><span class="kc-st"></span>
            <span class="kc-sg"><span>${T('Lodrätt', 'Vertical')}</span><button type="button" data-act="yout" aria-label="${T('Mindre höjd', 'Compress')}">−</button><button type="button" data-act="yin" aria-label="${T('Sträck ut höjden', 'Stretch')}">+</button></span>
            <span class="kc-sg"><span>${T('Vågrätt', 'Horizontal')}</span><button type="button" data-act="xout" aria-label="${T('Visa fler staplar', 'Show more bars')}">−</button><button type="button" data-act="xin" aria-label="${T('Visa färre staplar', 'Show fewer bars')}">+</button></span>
            <button type="button" class="kc-auto" data-act="auto" aria-pressed="true">Auto</button><button type="button" class="kc-reset" data-act="reset">${T('Återställ', 'Reset')}</button></span></div>
        <div class="kc-plot"><svg class="kc-svg" role="img" aria-label="${T('Kursdiagram', 'Price chart')}"><defs><clipPath id="${(root.id || 'kc') + '-clip'}"><rect class="kc-cliprect" x="0" y="0" width="10" height="10"/></clipPath></defs>
          <g class="kc-base"></g><g class="kc-main" clip-path="url(#${(root.id || 'kc') + '-clip'})"></g><g class="kc-draw" clip-path="url(#${(root.id || 'kc') + '-clip'})"></g><g class="kc-ev"></g><g class="kc-tag"></g><g class="kc-x"></g>
          <rect class="kc-hit kc-hit-plot" fill="transparent"/><rect class="kc-hit kc-hit-y" fill="transparent"><title>${T('Dra upp eller ner för att sträcka höjden. Dubbelklicka för automatisk höjd.', 'Drag up or down to stretch. Double-click for auto.')}</title></rect><rect class="kc-hit kc-hit-x" fill="transparent"><title>${T('Dra åt sidan för fler eller färre staplar. Dubbelklicka för hela perioden.', 'Drag sideways for more or fewer bars. Double-click for the whole period.')}</title></rect>
        </svg><div class="kc-ovl" aria-hidden="true" hidden><i class="kc-vl"></i><i class="kc-hl"></i><b class="kc-yl num"></b></div><div class="kc-tip" hidden></div><input class="kc-textin" type="text" maxlength="60" hidden aria-label="${T('Text i diagrammet', 'Text in the chart')}"><div class="kc-state"></div></div>
        <div class="kc-panes"></div>
      </div>
    </div>
    <p class="kc-src small faint"></p>`;
  const $ = (s) => root.querySelector(s);
  const svg = $('.kc-svg'); const gBase = $('.kc-base'), gMain = $('.kc-main'), gDraw = $('.kc-draw'), gEv = $('.kc-ev'), gTag = $('.kc-tag'), gX = $('.kc-x');
  const tip = $('.kc-tip'); const stateEl = $('.kc-state');

  // ---------- Data ----------
  const toDay = (t) => { const d = new Date((t + (S ? S.O(t) : 0)) * 1000); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
  function build(j, r) {
    const O = tzOffset(j.tz, j.gmtoffset ?? 0); const n = j.t.length;
    let pts = []; for (let i = 0; i < n; i++) pts.push({ t: j.t[i], o: j.o[i], h: j.h[i], l: j.l[i], c: j.c[i], v: j.v[i] });
    const B = RES[r].agg;
    if (B) { // 2 och 4 timmar byggs av timstaplar, räknat från börsens öppning varje dag
      const out = []; let cur = null; let dayKey = null; let open = 0; let close = 0; const byDay = new Map();
      for (const p of pts) { const off = O(p.t); const lm = ((p.t + off) % 86400) / 60; const dk = Math.floor((p.t + off) / 86400); const x = byDay.get(dk) || [Infinity, 0]; byDay.set(dk, [Math.min(x[0], lm), Math.max(x[1], lm + 60)]); }
      for (const p of pts) {
        const off = O(p.t); const lm = ((p.t + off) % 86400) / 60; const dk = Math.floor((p.t + off) / 86400);
        if (dk !== dayKey) { dayKey = dk; [open, close] = byDay.get(dk); }
        let b = Math.floor((lm - open) / B); const lastB = Math.floor((close - open - 1) / B); const lb = (lastB * B > close - open - B / 2) ? lastB - 1 : lastB; b = Math.min(b, Math.max(0, lb));
        const key = dk + ':' + b;
        if (!cur || cur.key !== key) { if (cur) out.push(cur); cur = { key, t: p.t, o: p.o, h: p.h, l: p.l, c: p.c, v: p.v || 0 }; }
        else { cur.h = Math.max(cur.h, p.h); cur.l = Math.min(cur.l, p.l); cur.c = p.c; cur.v += p.v || 0; }
      }
      if (cur) out.push(cur); pts = out;
    }
    const s = { r, O, valuta: j.valuta, src: j.kalla, intra: !['d', 'w', 'mo'].includes(r), t: pts.map((p) => p.t), o: pts.map((p) => p.o), h: pts.map((p) => p.h), l: pts.map((p) => p.l), c: pts.map((p) => p.c), v: pts.map((p) => p.v), divs: j.utdelningar || [], calc: {} };
    s.day = s.t.map((t) => { const d = new Date((t + O(t)) * 1000); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); });
    s.hasVol = s.v.some((x) => x > 0);
    return s;
  }
  const setState = (h) => { stateEl.innerHTML = h; $('.kc-plot').classList.toggle('kc-busy', !!h); };
  async function fetchRes() {
    const r = res(); loadingRes = r; err = null;
    if (!S || S.r !== r) setState(`<span class="kc-load">${T('Hämtar kurser …', 'Loading prices …')}</span>`);
    try { const j = await load(o.sym, RES[r].api); if (loadingRes !== r) return; S = build(j, r); setState(''); }
    catch (e) { if (loadingRes !== r) return; err = e; S = null; setState(`<p class="kc-err">${T('Kurserna kunde inte hämtas just nu. Försök igen om en stund.', 'Prices could not be loaded right now. Try again shortly.')}</p>`); }
    draw();
  }
  const ind = (k) => { const par = parOf(k); const key = k + ':' + par.join(','); return (S.calc[key] ||= calc(k, par, S)); };

  // ---------- Fönster och skala ----------
  function windowStart() {
    const p = per(); const N = S.t.length; if (p.max) return 0;
    if (p.days) { const days = []; for (let i = N - 1; i >= 0 && days.length <= p.days; i--) if (!days.length || S.day[i] !== days[days.length - 1]) days.push(S.day[i]);
      const want = days[Math.min(p.days, days.length) - 1]; const i0 = S.day.findIndex((d) => d >= want); return Math.max(0, i0); }
    const off = S.O(S.t[N - 1]); const last = new Date((S.t[N - 1] + off) * 1000); let cut;
    if (p.ytd) cut = Date.UTC(last.getUTCFullYear(), 0, 1) / 1000 - off;
    else { const d = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - p.months, last.getUTCDate())); cut = d.getTime() / 1000 - off; }
    const i0 = S.t.findIndex((t) => t >= cut); return i0 < 0 ? 0 : i0;
  }
  let G = null; // geometri för senaste ritningen
  function geo() {
    const N = S.t.length; const pa = Math.min(windowStart(), N - 2);
    let g0 = st.view ? Math.max(pa, st.view[0]) : pa; const g1 = st.view ? Math.min(N - 1, st.view[1]) : N - 1; if (g1 - g0 < 2) g0 = Math.max(pa, g1 - 2);
    const n = g1 - g0 + 1; const W = dims.W - AXW; const H = pro ? 400 : 250;
    let lo = Infinity, hi = -Infinity; for (let i = g0; i <= g1; i++) { const a = st.type === 'bars' ? S.l[i] : S.c[i], b = st.type === 'bars' ? S.h[i] : S.c[i]; if (a < lo) lo = a; if (b > hi) hi = b; }
    const pad = Math.max((hi - lo) * 0.08, hi * 0.002); lo -= pad; hi += pad;
    if (!st.yAuto) { const mid = (lo + hi) / 2 + st.yShift; const half = ((hi - lo) / 2) * st.yScale; lo = mid - half; hi = mid + half; }
    const PT = 12, PB = 12;
    // Marginal i kanterna så att första och sista stapeln syns hela
    const M = Math.max(5, Math.min(16, (W / Math.max(n, 1)) * 0.5));
    const X = (i) => (n < 2 ? W / 2 : ((i - g0) / (n - 1)) * (W - 2 * M) + M); const Y = (v) => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB);
    const I = (x) => g0 + ((x - M) / (W - 2 * M)) * (n - 1); const P = (y) => lo + (1 - (y - PT) / (H - PT - PB)) * (hi - lo);
    return { N, pa, g0, g1, n, W, H, lo, hi, X, Y, I, P };
  }
  // Tid till plats: bråkdel av stapelindex, så att ritningar hamnar rätt även mellan staplar och när tiden per stapel ändras
  const fidx = (t) => { const tt = S.t, N = tt.length; if (t <= tt[0]) return (t - tt[0]) / ((tt[1] - tt[0]) || 1); if (t >= tt[N - 1]) return N - 1 + (t - tt[N - 1]) / ((tt[N - 1] - tt[N - 2]) || 1);
    let a = 0, b = N - 1; while (b - a > 1) { const m = (a + b) >> 1; if (tt[m] <= t) a = m; else b = m; } return a + (t - tt[a]) / ((tt[b] - tt[a]) || 1); };
  const tOf = (fi) => { const tt = S.t, N = tt.length; if (fi <= 0) return tt[0] + fi * (tt[1] - tt[0]); if (fi >= N - 1) return tt[N - 1] + (fi - N + 1) * (tt[N - 1] - tt[N - 2]); const a = Math.floor(fi); return tt[a] + (fi - a) * (tt[a + 1] - tt[a]); };

  // ---------- Text ----------
  const loc = (t) => new Date((t + (S ? S.O(t) : 0)) * 1000);
  const hm = (t) => { const d = loc(t); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  const dayName = (d) => (EN ? DAYS_EN : DAYS)[d.getUTCDay()]; const monName = (d) => (EN ? MON_EN : MON)[d.getUTCMonth()];
  const fmtWhen = (t) => { const d = loc(t); const base = `${dayName(d)} ${d.getUTCDate()} ${monName(d)} ${d.getUTCFullYear()}`; return S.intra ? base + ' ' + hm(t) : st.per === 'MAX' && S.r === 'mo' ? `${monName(d)} ${d.getUTCFullYear()}` : base; };
  const pfmt = (v) => nf(v, Math.abs(v) < 10 ? 3 : Math.abs(v) < 1000 ? 2 : 1);

  // ---------- Ritning ----------
  function draw(quick) {
    if (!quick) renderControls(); ovl.hidden = true; lastI = -1;
    if (!S) { gBase.innerHTML = gMain.innerHTML = gDraw.innerHTML = gEv.innerHTML = gTag.innerHTML = gX.innerHTML = ''; $('.kc-panes').innerHTML = ''; return; }
    dims.W = Math.max(320, $('.kc-plot').clientWidth || 600);
    G = geo(); const { g0, g1, n, W, H, X, Y, lo, hi } = G;
    const tot = H + XAH; svg.setAttribute('viewBox', `0 0 ${dims.W} ${tot}`); svg.setAttribute('width', dims.W); svg.setAttribute('height', tot);
    const cr = $('.kc-cliprect'); cr.setAttribute('width', W); cr.setAttribute('height', H);
    const hp = $('.kc-hit-plot'), hy = $('.kc-hit-y'), hx = $('.kc-hit-x');
    hp.setAttribute('width', W); hp.setAttribute('height', H); hy.setAttribute('x', W); hy.setAttribute('width', AXW); hy.setAttribute('height', H); hx.setAttribute('y', H); hx.setAttribute('width', W); hx.setAttribute('height', XAH);
    hp.style.cursor = st.ax ? 'grabbing' : !pro || TOOLS[st.tool].n === 0 ? 'grab' : 'crosshair';
    // Rutnät och skalor
    const raw = (hi - lo) / (pro ? 7 : 5); const pw = Math.pow(10, Math.floor(Math.log10(raw))); const step = [1, 2, 2.5, 5, 10].map((m) => m * pw).find((m) => m >= raw);
    let b = ''; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = Y(v).toFixed(1); b += `<line class="kc-grid" x1="0" x2="${W}" y1="${y}" y2="${y}"/><text class="kc-axt" x="${W + 8}" y="${(+y + 4).toFixed(1)}">${nf(v, step < 1 ? 2 : step < 10 && hi < 100 ? 1 : 0)}</text>`; }
    // Datum: en etikett per jämnt steg, men helst vid dagens eller månadens början
    const want = Math.max(3, Math.floor(W / 120)); const xs = [];
    for (let j = 0; j < want; j++) { const i = Math.round(g0 + (j / (want - 1)) * (n - 1)); if (!xs.includes(i)) xs.push(i); }
    const span = (S.t[g1] - S.t[g0]) / 86400;
    let xl = ''; for (const i of xs) { const t = S.t[i]; const d = loc(t); const x = Math.min(W - 30, Math.max(30, X(i)));
      const lab = S.intra && span < 1.2 ? hm(t) : S.intra && span < 15 ? `${dayName(d)} ${d.getUTCDate()} ${hm(t)}` : span < 200 ? `${d.getUTCDate()} ${monName(d)}` : `${monName(d)} ${String(d.getUTCFullYear()).slice(2)}`;
      xl += `<line class="kc-vgrid" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="0" y2="${H}"/><text class="kc-axt" x="${x.toFixed(1)}" y="${H + 16}" text-anchor="middle">${esc(lab)}</text>`; }
    gBase.innerHTML = b; gX.innerHTML = `<line class="kc-axis" x1="0" x2="${W}" y1="${H}" y2="${H}"/><line class="kc-axis" x1="${W}" x2="${W}" y1="0" y2="${H}"/>` + xl;
    // Kursen
    let m = '';
    for (const k of Object.keys(IND)) if (st.ind[k] && IND[k].kind === 'ov') m += overlay(k);
    const up = S.c[g1] >= S.c[g0];
    if (st.type === 'line') { let d = ''; for (let i = g0; i <= g1; i++) d += (i === g0 ? 'M' : 'L') + X(i).toFixed(1) + ' ' + Y(S.c[i]).toFixed(1);
      m += `<path class="kc-glow" d="${d}"/><path class="kc-line ${up ? 'up' : 'dn'}" d="${d}"/>`; }
    else { const bw = Math.max(1, Math.min(14, ((W - 10) / n) * 0.66)); let u = '', w = '', bu = '', bd = '';
      for (let i = g0; i <= g1; i++) { const x = X(i); const isUp = S.c[i] >= S.o[i]; const yt = Y(Math.max(S.o[i], S.c[i])), yb = Y(Math.min(S.o[i], S.c[i]));
        const wick = `M${x.toFixed(1)} ${Y(S.h[i]).toFixed(1)}V${Y(S.l[i]).toFixed(1)}`; const body = `M${(x - bw / 2).toFixed(1)} ${yt.toFixed(1)}h${bw.toFixed(1)}v${Math.max(1, yb - yt).toFixed(1)}h${(-bw).toFixed(1)}z`;
        if (isUp) { u += wick; bu += body; } else { w += wick; bd += body; } }
      m += `<path class="kc-wick up" d="${u}"/><path class="kc-wick dn" d="${w}"/><path class="kc-body up" d="${bu}"/><path class="kc-body dn" d="${bd}"/>`; }
    gMain.innerHTML = m;
    // Senaste kursen
    const lastY = Y(S.c[S.c.length - 1]);
    gTag.innerHTML = lastY > -5 && lastY < H + 5 ? `<line class="kc-lastl ${up ? 'up' : 'dn'}" x1="0" x2="${W}" y1="${lastY.toFixed(1)}" y2="${lastY.toFixed(1)}"/><rect class="kc-lastr ${up ? 'up' : 'dn'}" x="${W + 2}" y="${(lastY - 10).toFixed(1)}" width="${AXW - 4}" height="20" rx="4"/><text class="kc-lastt" x="${W + AXW / 2}" y="${(lastY + 4).toFixed(1)}" text-anchor="middle">${pfmt(S.c[S.c.length - 1])}</text>` : '';
    drawEvents(); drawDrawings(); drawPanes(); legend(); readout(null); scaleText();
    $('.kc-src').textContent = `${T('Källa', 'Source')}: ${S.src || 'Yahoo Finance'}${events.length ? `, ${T('insyn och blankning från Finansinspektionen', 'insider trades and short positions from Finansinspektionen')}` : ''}. ${S.intra ? T('Kurser under dagen, fördröjda.', 'Intraday prices, delayed.') : ''} ${T('Indikatorerna räknas av Finanskollen. Inga köp- eller säljsignaler.', 'Indicators calculated by Finanskollen. No buy or sell signals.')}${pro ? ' ' + T('Håll Ctrl eller ⌘ och rulla för att zooma.', 'Hold Ctrl or ⌘ and scroll to zoom.') : ''}`;
  }
  function overlay(k) {
    const { g0, g1, X, Y } = G; const r = ind(k); const col = IND[k].col;
    const path = (a) => { let d = '', on = false; for (let i = g0; i <= g1; i++) { const v = a?.[i]; if (v == null) { on = false; continue; } d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; } return d; };
    if (k === 'bb') { let up = '', dn = []; for (let i = g0; i <= g1; i++) { if (r.up[i] == null) continue; up += (up ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(r.up[i]).toFixed(1); dn.unshift(X(i).toFixed(1) + ' ' + Y(r.dn[i]).toFixed(1)); }
      return up ? `<path d="${up}L${dn.join('L')}Z" fill="${col}" fill-opacity=".07"/><path class="kc-ov" d="${path(r.up)}" stroke="${col}"/><path class="kc-ov" d="${path(r.dn)}" stroke="${col}"/><path class="kc-ov" d="${path(r.a)}" stroke="${col}" stroke-dasharray="4 3"/>` : ''; }
    if (k === 'vwap') return S.intra && S.hasVol ? `<path class="kc-ov" d="${path(r.a)}" stroke="${col}"/>` : '';
    if (k === 'ich') { let cloud = ''; for (let i = g0 + 1; i <= g1; i++) { const a1 = r.sa[i - 1], b1 = r.sb[i - 1], a2 = r.sa[i], b2 = r.sb[i]; if ([a1, b1, a2, b2].some((x) => x == null)) continue;
        cloud += `<path d="M${X(i - 1).toFixed(1)} ${Y(a1).toFixed(1)}L${X(i).toFixed(1)} ${Y(a2).toFixed(1)}L${X(i).toFixed(1)} ${Y(b2).toFixed(1)}L${X(i - 1).toFixed(1)} ${Y(b1).toFixed(1)}Z" fill="${a2 >= b2 ? '#4CC38A' : '#F07167'}" fill-opacity=".1"/>`; }
      return cloud + `<path class="kc-ov" d="${path(r.tk)}" stroke="#7FB2FF"/><path class="kc-ov" d="${path(r.kj)}" stroke="#F07167"/><path class="kc-ov" d="${path(r.sa)}" stroke="#4CC38A" stroke-opacity=".6"/><path class="kc-ov" d="${path(r.sb)}" stroke="#F07167" stroke-opacity=".6"/>`; }
    return `<path class="kc-ov" d="${path(r.a)}" stroke="${col}"/>`;
  }
  function evList() {
    const out = []; for (const e of events) if (st.ev[e.k]) out.push(e);
    if (st.ev.utd && S.divs?.length) for (const [t, a] of S.divs) out.push({ k: 'utd', t, text: `${T('Utdelning', 'Dividend')} ${nf(a, 2)} ${U}`, sub: T('X-dag', 'Ex-dividend date') });
    return out;
  }
  let evAt = new Map();
  function drawEvents() {
    const { g0, g1, X, Y, H } = G; evAt = new Map(); let s = '';
    for (const e of evList()) { const fi = Math.round(fidx(e.t)); if (fi < g0 || fi > g1) continue; (evAt.get(fi) || evAt.set(fi, []).get(fi)).push(e); }
    for (const [i, list] of evAt) { const x = X(i); const base = Math.min(Y(S.h[i]), Y(S.c[i])) - 14;
      list.forEach((e, j) => { const K = EVK[e.k]; const y = Math.max(10, base - j * 19); s += `<g class="kc-mk"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${(y + 8).toFixed(1)}" y2="${H}" stroke="${K.col}" stroke-opacity=".28"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" style="fill:var(--kc-bg)" stroke="${K.col}" stroke-width="1.8"/><text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" fill="${K.col}">${K.l}</text></g>`; }); }
    gEv.innerHTML = s;
  }

  // ---------- Ritningar ----------
  const getDr = () => (o.getDrawings?.() || []).map(normDr).filter(Boolean);
  const setDr = (list) => o.setDrawings?.(list.slice(-200));
  function normDr(d) { // äldre sparade ritningar har ett annat format
    if (!d || typeof d !== 'object') return null;
    if (d.typ === 'linje' && d.a && d.b) return { typ: 'trend', p: [d.a, d.b] };
    if (d.typ === 'h' && d.v != null) return { typ: 'hline', p: [[0, d.v]] };
    if (d.typ === 'fri' && Array.isArray(d.p)) return { typ: 'pencil', p: d.p };
    return TOOLS[d.typ] && Array.isArray(d.p) ? d : null;
  }
  const FIBL = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  function shapes(d, opt = {}) {
    const { W, H, X, Y, N } = { ...G, N: S.t.length }; const col = COLS[d.typ] || 'currentColor';
    const q = d.p.map(([t, v]) => [X(fidx(t)), Y(v)]); const out = []; const sel = opt.sel ? ' kc-sel' : ''; const ghost = opt.ghost ? ' kc-ghost' : '';
    const L = (x1, y1, x2, y2, extra = '') => out.push(`<line class="kc-d${sel}${ghost}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" ${extra}/>`);
    const Tx = (x, y, s, anchor = 'start', cls = '') => out.push(`<text class="kc-dt ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${col}" text-anchor="${anchor}">${esc(s)}</text>`);
    const ext = (x1, y1, x2, y2, both) => { if (Math.abs(x2 - x1) < 0.01) return [x1, 0, x1, H]; const m = (y2 - y1) / (x2 - x1); const xs = both ? 0 : x1; const xe = x2 >= x1 ? W : 0; return [both ? 0 : x1, y1 + m * ((both ? 0 : x1) - x1), xe, y1 + m * (xe - x1)]; };
    const t = d.typ;
    if ((t === 'trend' || t === 'arrow') && q[1]) { L(...q[0], ...q[1]); if (t === 'arrow') { const [x1, y1] = q[0], [x2, y2] = q[1]; const a = Math.atan2(y2 - y1, x2 - x1), s = 12; out.push(`<path class="kc-d${sel}" d="M${x2 - s * Math.cos(a - 0.45)} ${y2 - s * Math.sin(a - 0.45)}L${x2} ${y2}L${x2 - s * Math.cos(a + 0.45)} ${y2 - s * Math.sin(a + 0.45)}" stroke="${col}" fill="none"/>`); } }
    if ((t === 'ray' || t === 'ext') && q[1]) L(...ext(...q[0], ...q[1], t === 'ext'));
    if (t === 'hline' && q[0]) { L(0, q[0][1], W, q[0][1]); out.push(`<rect x="${W + 2}" y="${(q[0][1] - 10).toFixed(1)}" width="${AXW - 4}" height="20" rx="4" fill="${col}"/><text class="kc-lastt" x="${W + AXW / 2}" y="${(q[0][1] + 4).toFixed(1)}" text-anchor="middle">${pfmt(d.p[0][1])}</text>`); }
    if (t === 'hray' && q[0]) { L(q[0][0], q[0][1], W, q[0][1]); Tx(W - 6, q[0][1] - 6, pfmt(d.p[0][1]), 'end'); }
    if (t === 'vline' && q[0]) L(q[0][0], 0, q[0][0], H);
    if (t === 'chan' && q[1]) { L(...q[0], ...q[1]); if (q[2]) { const dy = q[2][1] - (q[0][1] + ((q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) / ((q[1][0] - q[0][0]) || 1)); L(q[0][0], q[0][1] + dy, q[1][0], q[1][1] + dy);
      out.push(`<path d="M${q[0][0]} ${q[0][1]}L${q[1][0]} ${q[1][1]}L${q[1][0]} ${q[1][1] + dy}L${q[0][0]} ${q[0][1] + dy}Z" fill="${col}" fill-opacity=".08"/>`); } }
    if ((t === 'fib' || t === 'fibext') && q[1]) { const p1 = d.p[0][1], p2 = d.p[1][1]; const span = p2 - p1; const base = t === 'fibext' && d.p[2] ? d.p[2][1] : p2; const lv = t === 'fib' ? FIBL : [0, 0.618, 1, 1.272, 1.618, 2.618];
      const x0 = Math.min(q[0][0], q[1][0]); for (const f of lv) { const v = t === 'fib' ? p2 - span * f : base + span * f; const y = Y(v); L(x0, y, W, y, f === 0 || f === 1 ? '' : 'stroke-dasharray="4 3"'); Tx(x0 + 4, y - 4, `${nf(f * 100, f * 100 % 1 ? 1 : 0)} %  ${pfmt(v)}`); }
      L(...q[0], ...q[1], 'stroke-dasharray="2 3"'); }
    if (t === 'fibfan' && q[1]) { for (const f of [0.382, 0.5, 0.618]) { const y = q[1][1] + (q[0][1] - q[1][1]) * f; L(...ext(q[0][0], q[0][1], q[1][0], y, false), 'stroke-dasharray="4 3"'); } L(...q[0], ...q[1]); }
    if ((t === 'rect' || t === 'range' || t === 'measure') && q[1]) { const x = Math.min(q[0][0], q[1][0]), y = Math.min(q[0][1], q[1][1]), w = Math.abs(q[1][0] - q[0][0]), h = Math.abs(q[1][1] - q[0][1]);
      const upv = d.p[1][1] >= d.p[0][1]; const c2 = t === 'measure' ? (upv ? '#4CC38A' : '#F07167') : col;
      out.push(`<rect class="kc-d${sel}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" stroke="${c2}" fill="${c2}" fill-opacity=".1"/>`);
      if (t !== 'rect') { const ch = (d.p[1][1] / d.p[0][1] - 1) * 100; const dt = Math.abs(d.p[1][0] - d.p[0][0]); const bars = Math.round(Math.abs(fidx(d.p[1][0]) - fidx(d.p[0][0])));
        const dur = dt >= 86400 ? `${Math.round(dt / 86400)} ${T('dagar', 'days')}` : `${Math.max(1, Math.round(dt / 3600))} ${T('tim', 'h')}`;
        out.push(`<text class="kc-dt kc-meas" x="${(x + w / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" fill="${c2}" text-anchor="middle">${esc(`${ch >= 0 ? '+' : '−'}${nf(Math.abs(ch), 2)} % · ${d.p[1][1] - d.p[0][1] >= 0 ? '+' : '−'}${pfmt(Math.abs(d.p[1][1] - d.p[0][1]))} ${U}${t === 'measure' ? ` · ${dur} · ${bars} ${T('staplar', 'bars')}` : ''}`)}</text>`); } }
    if (t === 'tri' && q[1]) out.push(`<path class="kc-d${sel}" d="M${q.map((z) => z[0].toFixed(1) + ' ' + z[1].toFixed(1)).join('L')}${q[2] ? 'Z' : ''}" stroke="${col}" fill="${col}" fill-opacity="${q[2] ? 0.08 : 0}"/>`);
    if ((t === 'pencil' || t === 'marker') && q.length > 1) out.push(`<path class="kc-d${sel} ${t === 'marker' ? 'kc-hl' : ''}" d="M${q.map((z) => z[0].toFixed(1) + ' ' + z[1].toFixed(1)).join('L')}" stroke="${col}" fill="none"/>`);
    if (t === 'text' && q[0]) Tx(q[0][0], q[0][1], d.s || T('Text', 'Text'), 'start', 'kc-big');
    if (t === 'note' && q[0]) { const w = Math.max(70, (d.s || '').length * 7 + 20); out.push(`<rect x="${q[0][0].toFixed(1)}" y="${(q[0][1] - 18).toFixed(1)}" width="${w}" height="24" rx="5" fill="${col}" fill-opacity=".18" stroke="${col}"/>`); Tx(q[0][0] + 8, q[0][1] - 2, d.s || T('Anteckning', 'Note')); }
    if ((opt.sel || opt.handles) && !['pencil', 'marker', 'text', 'note'].includes(t)) q.forEach(([x, y]) => out.push(`<circle class="kc-hd" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" stroke="${col}"/>`));
    return out.join('');
  }
  function drawDrawings() {
    if (!pro) { gDraw.innerHTML = ''; return; }
    if (st.hide) { gDraw.innerHTML = ''; return; }
    const list = getDr(); let s = list.map((d, i) => shapes(d, { sel: i === st.sel })).join('');
    if (st.pending.length && st.hover) s += shapes({ typ: st.tool, p: [...st.pending, [st.hover.t, st.hover.v]] }, { ghost: true, handles: true });
    if (st.drag?.length > 1) s += shapes({ typ: st.tool, p: st.drag }, { ghost: true });
    gDraw.innerHTML = s;
  }
  function hit(x, y) { // vilken ritning ligger närmast muspekaren
    const list = getDr(); const { X, Y, W, H } = G; let best = -1, bd = 8;
    const segD = (px, py, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; const l = dx * dx + dy * dy; let tt = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0; tt = Math.max(0, Math.min(1, tt)); return Math.hypot(px - (x1 + tt * dx), py - (y1 + tt * dy)); };
    list.forEach((d, i) => { const q = d.p.map(([t, v]) => [X(fidx(t)), Y(v)]); let dist = Infinity;
      if (d.typ === 'hline') dist = Math.abs(y - q[0][1]); else if (d.typ === 'vline') dist = Math.abs(x - q[0][0]); else if (d.typ === 'hray') dist = x >= q[0][0] ? Math.abs(y - q[0][1]) : Infinity;
      else if (['rect', 'range', 'measure'].includes(d.typ) && q[1]) { const x1 = Math.min(q[0][0], q[1][0]), x2 = Math.max(q[0][0], q[1][0]), y1 = Math.min(q[0][1], q[1][1]), y2 = Math.max(q[0][1], q[1][1]); dist = x >= x1 && x <= x2 && y >= y1 && y <= y2 ? 0 : Infinity; }
      else if (['text', 'note'].includes(d.typ)) dist = Math.hypot(x - q[0][0] - 20, y - q[0][1] + 6) < 30 ? 0 : Infinity;
      else for (let k = 1; k < q.length; k++) dist = Math.min(dist, segD(x, y, ...q[k - 1], ...q[k]));
      if (['ray', 'ext'].includes(d.typ) && q[1]) { const m = (q[1][1] - q[0][1]) / ((q[1][0] - q[0][0]) || 1e-9); dist = Math.min(dist, Math.abs(y - (q[0][1] + m * (x - q[0][0]))) / Math.sqrt(1 + m * m)); }
      if (dist < bd) { bd = dist; best = i; } });
    return best;
  }

  // ---------- Rutor under diagrammet ----------
  function drawPanes() {
    const box = $('.kc-panes'); const { g0, g1, W, X } = G; let html = '';
    for (const k of Object.keys(IND)) { if (!st.ind[k] || IND[k].kind !== 'pane') continue;
      if (['vol', 'obv', 'mfi'].includes(k) && !S.hasVol) { html += `<div class="kc-pane" data-pane="${k}"><div class="kc-ph"><b>${esc(indLabel(k, parOf(k)))}</b><span class="faint">${T('Omsättning saknas för det här värdepappret', 'No volume for this security')}</span></div></div>`; continue; }
      const r = k === 'dd' ? ddCalc() : ind(k); const Hh = PANE_H; const series = [];
      const add = (a, col, cls = '') => series.push({ a, col, cls });
      let refs = [], zone = null, hist = null, lo, hi;
      if (k === 'rsi' || k === 'mfi') { lo = 0; hi = 100; refs = [70, 50, 30]; zone = [70, 30]; add(r.a, IND[k].col); }
      else if (k === 'stoch') { lo = 0; hi = 100; refs = [80, 20]; add(r.a, '#5ED3C9'); add(r.s, '#FF7A33'); }
      else if (k === 'willr') { lo = -100; hi = 0; refs = [-20, -80]; add(r.a, IND[k].col); }
      else if (k === 'adx') { lo = 0; hi = Math.max(50, ...[r.a, r.p, r.m].flatMap((a) => a.slice(g0, g1 + 1).filter((v) => v != null))); refs = [25]; add(r.a, '#F2C14E'); add(r.p, '#4CC38A'); add(r.m, '#F07167'); }
      else if (k === 'macd') { hist = r.h; add(r.a, '#7FB2FF'); add(r.s, '#FF7A33'); }
      else if (k === 'vol') { hist = r.a; add(r.m, '#F2C14E'); }
      else if (k === 'dd') { lo = Math.min(-1, ...r.a.slice(g0, g1 + 1).filter((v) => v != null)) * 1.08; hi = 0; refs = [0]; add(r.a, IND[k].col, 'kc-area'); }
      else { add(r.a, IND[k].col); if (['mom', 'roc', 'cci'].includes(k)) refs = [0]; if (k === 'cci') refs = [100, 0, -100]; }
      if (lo == null) { const vals = [...series.flatMap((s) => s.a.slice(g0, g1 + 1)), ...(hist ? hist.slice(g0, g1 + 1) : [])].filter((v) => v != null && Number.isFinite(v));
        if (!vals.length) { html += `<div class="kc-pane"><div class="kc-ph"><b>${esc(indLabel(k, parOf(k)))}</b><span class="faint">${T('För få staplar för att räkna', 'Too few bars to calculate')}</span></div></div>`; continue; }
        lo = Math.min(...vals); hi = Math.max(...vals); if (k === 'vol') lo = 0; if (refs.includes(0) || k === 'macd') { const m = Math.max(Math.abs(lo), Math.abs(hi)); lo = -m; hi = m; } const p = (hi - lo) * 0.08 || 1; if (k !== 'vol') lo -= p; hi += p; }
      const Y = (v) => 6 + (1 - (v - lo) / ((hi - lo) || 1)) * (Hh - 12);
      let s = '';
      if (zone) s += `<rect x="0" y="${Y(zone[0]).toFixed(1)}" width="${W}" height="${(Y(zone[1]) - Y(zone[0])).toFixed(1)}" fill="${IND[k].col}" fill-opacity=".06"/>`;
      for (const v of refs) s += `<line class="kc-grid" x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" ${v === 0 || v === 50 ? '' : 'stroke-dasharray="4 3"'}/><text class="kc-axt" x="${W + 8}" y="${(Y(v) + 4).toFixed(1)}">${nf(v, 0)}</text>`;
      if (hist) { const bw = Math.max(1, ((W - 10) / G.n) * 0.66); let pu = '', pd = '';
        for (let i = g0; i <= g1; i++) { const v = hist[i]; if (v == null) continue; const y0 = k === 'vol' ? Y(0) : Y(0); const y1 = Y(v); const rr = `M${(X(i) - bw / 2).toFixed(1)} ${Math.min(y0, y1).toFixed(1)}h${bw.toFixed(1)}v${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}h${(-bw).toFixed(1)}z`;
          if (k === 'vol' ? S.c[i] >= S.o[i] : v >= 0) pu += rr; else pd += rr; }
        s += `<path d="${pu}" class="kc-hist up"/><path d="${pd}" class="kc-hist dn"/>`; if (k === 'vol') s += `<text class="kc-axt" x="${W + 8}" y="16">${nfBig(hi)}</text>`; }
      for (const se of series) { let d = '', on = false; for (let i = g0; i <= g1; i++) { const v = se.a?.[i]; if (v == null) { on = false; continue; } d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; }
        if (se.cls === 'kc-area' && d) s += `<path d="${d}L${X(g1).toFixed(1)} ${Y(0).toFixed(1)}L${X(g0).toFixed(1)} ${Y(0).toFixed(1)}Z" fill="${se.col}" fill-opacity=".16"/>`;
        s += `<path class="kc-pl" d="${d}" stroke="${se.col}"/>`; }
      if (k !== 'vol' && !refs.length) { s += `<text class="kc-axt" x="${W + 8}" y="14">${nfBig(hi)}</text><text class="kc-axt" x="${W + 8}" y="${Hh - 4}">${nfBig(lo)}</text>`; }
      html += `<div class="kc-pane" data-pane="${k}"><div class="kc-ph"><b>${esc(indLabel(k, parOf(k)))}</b><span class="kc-pv num" data-pv="${k}"></span><button type="button" class="kc-prm" data-off="${k}" aria-label="${T('Ta bort', 'Remove')} ${esc(indLabel(k, parOf(k)))}">×</button></div><svg viewBox="0 0 ${dims.W} ${Hh}" width="${dims.W}" height="${Hh}" aria-hidden="true">${s}<line class="kc-pcross" x1="-10" x2="-10" y1="0" y2="${Hh}"/></svg></div>`; }
    box.innerHTML = html;
  }
  const nfBig = (v) => { const a = Math.abs(v); return a >= 1e9 ? nf(v / 1e9, 1) + ' md' : a >= 1e6 ? nf(v / 1e6, 1) + ' mn' : a >= 1e4 ? nf(v / 1e3, 0) + ' k' : nf(v, a < 10 ? 2 : 0); };
  function ddCalc() { const { g0, g1 } = G; const a = Array(S.c.length).fill(null); let pk = -Infinity; for (let i = g0; i <= g1; i++) { pk = Math.max(pk, S.h[i]); a[i] = (S.c[i] / pk - 1) * 100; } return { a }; }

  // ---------- Läsning vid muspekaren ----------
  function readout(i) {
    if (!S) return; const N = S.c.length; const k = i == null ? N - 1 : i; const base = S.c[G.g0];
    $('.kc-px').textContent = `${pfmt(S.c[k])} ${U}`;
    const ch = (S.c[k] / base - 1) * 100; const c = $('.kc-chg'); c.textContent = `${ch >= 0 ? '+' : '−'}${nf(Math.abs(ch), 2)} %`; c.className = `num kc-chg ${ch >= 0 ? 'up' : 'down'}`;
    $('.kc-when').textContent = i == null ? `${T('sedan', 'since')} ${fmtWhen(S.t[G.g0])}` : fmtWhen(S.t[k]) + (st.type === 'bars' || S.intra ? `  ·  Ö ${pfmt(S.o[k])}  H ${pfmt(S.h[k])}  L ${pfmt(S.l[k])}  S ${pfmt(S.c[k])}` : '') + (S.v[k] ? `  ·  ${T('Vol', 'Vol')} ${nfBig(S.v[k])}` : '');
    // värden i legenden och rutorna
    root.querySelectorAll('[data-lv]').forEach((el) => { const kk = el.dataset.lv; const r = ind(kk); const v = kk === 'bb' ? (r.dn[k] != null ? `${pfmt(r.dn[k])}–${pfmt(r.up[k])}` : '–') : kk === 'ich' ? (r.kj[k] != null ? pfmt(r.kj[k]) : '–') : r.a?.[k] != null ? pfmt(r.a[k]) : '–'; el.textContent = v; });
    root.querySelectorAll('[data-pv]').forEach((el) => { const kk = el.dataset.pv; const r = kk === 'dd' ? ddCalc() : ind(kk);
      const f = (v, d = 1) => (v == null ? '–' : nf(v, d));
      el.innerHTML = kk === 'macd' ? `<span style="color:#7FB2FF">${f(r.a[k], 2)}</span> <span style="color:#FF7A33">${f(r.s[k], 2)}</span> <span class="faint">${f(r.h[k], 2)}</span>` : kk === 'stoch' ? `<span style="color:#5ED3C9">%K ${f(r.a[k])}</span> <span style="color:#FF7A33">%D ${f(r.s[k])}</span>` : kk === 'adx' ? `<span style="color:#F2C14E">ADX ${f(r.a[k])}</span> <span style="color:#4CC38A">+DI ${f(r.p[k])}</span> <span style="color:#F07167">−DI ${f(r.m[k])}</span>` : kk === 'vol' ? `${S.v[k] ? nfBig(S.v[k]) : '–'}` : kk === 'dd' ? `${f(r.a[k])} %` : kk === 'obv' ? nfBig(r.a[k] ?? 0) : `<span style="color:${IND[kk].col}">${f(r.a[k], ['roc'].includes(kk) ? 2 : 1)}${kk === 'roc' ? ' %' : ''}</span>`; });
  }
  function legend() {
    const parts = []; for (const k of Object.keys(IND)) if (st.ind[k] && IND[k].kind === 'ov' && !(k === 'vwap' && !(S.intra && S.hasVol))) parts.push(`<span class="kc-li"><i style="background:${IND[k].col}"></i>${esc(indLabel(k, parOf(k)))} <b class="num" data-lv="${k}"></b></span>`);
    if (st.ind.vwap && !(S.intra && S.hasVol)) parts.push(`<span class="kc-li faint">${T('VWAP visas för kurser under dagen', 'VWAP shows for intraday bars')}</span>`);
    $('.kc-leg').innerHTML = parts.join('');
    const tl = TOOLS[st.tool]; const left = tl.n > 0 ? tl.n - st.pending.length : 0;
    $('.kc-hint').textContent = !pro ? '' : st.lock ? T('Ritningarna är låsta', 'Drawings are locked') : st.sel >= 0 ? T('Ritning vald: dra för att flytta, Delete för att ta bort', 'Drawing selected: drag to move, Delete to remove') : tl.n === 0 ? '' : tl.n < 0 ? `${T(tl.sv, tl.en)}: ${T('håll in och dra', 'press and drag')}` : `${T(tl.sv, tl.en)}: ${T('klicka', 'click')} ${left} ${left === 1 ? T('gång till', 'more time') : T('gånger till', 'more times')}`;
  }
  function scaleText() {
    const { pa, g0, g1, N } = G; $('.kc-st').textContent = `${st.view ? `${T('Visar', 'Showing')} ${g1 - g0 + 1} ${T('av', 'of')} ${N - pa}` : T('Hela perioden', 'Whole period')} · ${st.yAuto ? T('höjd efter kursen', 'auto height') : T('egen höjd', 'custom height')}`;
    $('.kc-auto').setAttribute('aria-pressed', String(st.yAuto));
  }

  // ---------- Knappar och menyer ----------
  function renderControls() {
    const p = per(); const r = res();
    $('.kc-perl').textContent = T(p.sv, p.en); $('.kc-resl').textContent = RES[r].s;
    root.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === st.type)));
    const cnt = Object.keys(st.ind).filter((k) => st.ind[k]).length; $('.kc-cnt').textContent = cnt ? String(cnt) : ''; $('.kc-cnt').hidden = !cnt;
    for (const [k, sel] of [['per', '.kc-permenu'], ['res', '.kc-resmenu'], ['ind', '.kc-indmenu']]) { const m = $(sel); m.hidden = st.open !== k; root.querySelector(`[data-open="${k}"]`).setAttribute('aria-expanded', String(st.open === k)); }
    if (st.open === 'per') $('.kc-permenu').innerHTML = [[T('Kort sikt', 'Short term'), PER.filter((x) => SHORT.includes(x.k))], [T('Längre sikt', 'Longer term'), PER.filter((x) => !SHORT.includes(x.k))]].map(([name, list]) =>
      `<div class="kc-mg"><span class="kc-mh">${name}</span><div class="kc-mgrid">${list.map((x) => `<button type="button" role="menuitemradio" aria-checked="${x.k === st.per}" data-per="${x.k}">${T(x.sv, x.en)}</button>`).join('')}</div></div>`).join('');
    if (st.open === 'res') $('.kc-resmenu').innerHTML = `<span class="kc-mh">${T('Tid per stapel och punkt', 'Time per bar and point')}</span>` + p.res.map((k) => `<button type="button" class="kc-mi" role="menuitemradio" aria-checked="${k === r}" data-res="${k}">${T(RES[k].sv, RES[k].en)}</button>`).join('');
    if (st.open === 'ind') $('.kc-indmenu').innerHTML = indMenu();
    if (pro) renderTools();
  }
  function indMenu() {
    const evs = `<div class="kc-ig"><span class="kc-mh">${T('Händelser i diagrammet', 'Events in the chart')}</span>${Object.keys(EVK).map((k) => `<label class="kc-ck"><input type="checkbox" data-ev="${k}" ${st.ev[k] ? 'checked' : ''}><i style="--c:${EVK[k].col};border-color:${EVK[k].col}"></i>${T(EVK[k].sv, EVK[k].en)}</label>`).join('')}</div>`;
    if (!pro) return `<div class="kc-ig"><span class="kc-mh">${T('Medelvärden', 'Moving averages')}</span>${['sma2', 'sma3'].map((k) => `<label class="kc-ck"><input type="checkbox" data-ind="${k}" ${st.ind[k] ? 'checked' : ''}><i style="--c:${IND[k].col};border-color:${IND[k].col}"></i>${esc(indLabel(k, parOf(k)))}</label>`).join('')}</div>${evs}`;
    return `<div class="kc-igrid">${IND_GROUPS.map(([sv, en, keys]) => `<div class="kc-ig"><span class="kc-mh">${T(sv, en)}</span>${keys.map((k) => { const d = IND[k]; const on = !!st.ind[k];
      return `<div class="kc-irow"><label class="kc-ck"><input type="checkbox" data-ind="${k}" ${on ? 'checked' : ''}><i style="--c:${d.col};border-color:${d.col}"></i><span><b>${esc(d.sv)}</b><small>${esc(d.sub)}</small></span></label>${on && d.par.length ? `<span class="kc-par">${parOf(k).map((v, j) => `<input type="number" inputmode="decimal" min="${k === 'bb' && j === 1 ? 0.5 : 1}" max="400" step="${k === 'bb' && j === 1 ? 0.5 : 1}" value="${v}" data-par="${k}" data-j="${j}" aria-label="${esc(d.sv)} ${j + 1}">`).join('')}</span>` : ''}</div>`; }).join('')}</div>`).join('')}</div>${evs}<p class="kc-mnote">${T('Siffrorna går att ändra. Valen sparas på ditt konto.', 'You can change the numbers. Your choices are saved to your account.')}</p>`;
  }
  function renderTools() {
    const el = $('.kc-tools');
    el.innerHTML = TB.map((b) => { const isTool = !!b.items; const on = isTool ? b.items.includes(st.tool) : b.toggle ? !!st[b.toggle] : false; const cur = isTool ? (b.items.includes(st.tool) ? st.tool : b.items[0]) : null;
      const label = T(b.sv, b.en) + (cur && b.items.length > 1 ? ': ' + T(TOOLS[cur].sv, TOOLS[cur].en) : '');
      return `${b.sep ? '<span class="kc-tsep"></span>' : ''}<div class="kc-tw"><button type="button" class="kc-tb" data-tb="${b.id}" aria-pressed="${on}" aria-label="${esc(label)}" title="${esc(label)}"${isTool && b.items.length > 1 ? ' aria-haspopup="menu"' : ''}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="${b.d}"/></svg>${isTool && b.items.length > 1 ? '<i class="kc-more"></i>' : ''}</button>
        ${st.open === 'tb:' + b.id ? `<div class="kc-menu kc-fly" role="menu" aria-label="${esc(T(b.sv, b.en))}"><span class="kc-mh">${esc(T(b.sv, b.en))}</span>${b.items.map((id) => `<button type="button" class="kc-mi" role="menuitemradio" aria-checked="${st.tool === id}" data-tool="${id}"><span>${esc(T(TOOLS[id].sv, TOOLS[id].en))}</span><small>${TOOLS[id].n > 0 ? `${TOOLS[id].n} ${T('klick', 'clicks')}` : TOOLS[id].n < 0 ? T('dra', 'drag') : ''}</small></button>`).join('')}</div>` : ''}</div>`; }).join('');
  }

  // ---------- Händelser från musen ----------
  const svgXY = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * dims.W, ((e.clientY - r.top) / r.height) * (G.H + XAH)]; };
  const atPoint = (e) => { const [x, y] = svgXY(e); const fi = Math.max(0, Math.min(S.t.length - 1, Math.round(G.I(Math.min(x, G.W))))); let v = G.P(y);
    if (st.magnet && pro && TOOLS[st.tool].n !== 0) { const c = [S.o[fi], S.h[fi], S.l[fi], S.c[fi]]; const near = c.reduce((a, b) => (Math.abs(G.Y(b) - y) < Math.abs(G.Y(a) - y) ? b : a)); if (Math.abs(G.Y(near) - y) < 30) v = near; }
    return { x, y, i: fi, t: TOOLS[st.tool].n !== 0 && pro ? tOf(G.I(Math.min(x, G.W))) : S.t[fi], v }; };
  let raf = 0; let lastE = null; let lastI = -1;
  const ovl = $('.kc-ovl'), vl = $('.kc-vl'), hl = $('.kc-hl'), yl = $('.kc-yl');
  const cross = () => { raf = 0; const e = lastE; if (!e || !S) return;
    const p = atPoint(e); if (p.x > G.W || p.y > G.H || p.x < 0 || p.y < 0) { hideCross(); return; }
    st.hover = p; const x = G.X(p.i).toFixed(1); const y = p.y.toFixed(1);
    // Hårkorset ligger i ett eget lager ovanpå och flyttas bara, så att diagrammet under inte ritas om
    if (ovl.hidden) { ovl.hidden = false; vl.style.height = G.H + 'px'; hl.style.width = G.W + 'px'; yl.style.left = (G.W + 2) + 'px'; yl.style.width = (AXW - 4) + 'px'; }
    vl.style.transform = `translateX(${x}px)`; hl.style.transform = yl.style.transform = `translateY(${y}px)`; yl.textContent = pfmt(p.v);
    if (p.i !== lastI) { lastI = p.i;
      root.querySelectorAll('.kc-pcross').forEach((l) => { l.setAttribute('x1', x); l.setAttribute('x2', x); });
      readout(p.i); }
    const evs = evAt.get(p.i); if (evs?.length) { tip.hidden = false; tip.innerHTML = evs.map((ev) => `<div><b style="color:${EVK[ev.k].col}">${esc(ev.text)}</b>${ev.sub ? `<span>${esc(ev.sub)}</span>` : ''}</div>`).join(''); const left = +x > G.W - 260 ? +x - 250 : +x + 14; tip.style.left = left + 'px'; tip.style.top = '8px'; } else tip.hidden = true;
    if (pro && (st.pending.length || st.drag)) drawDrawings(); };
  const hideCross = () => { st.hover = null; lastI = -1; ovl.hidden = true; tip.hidden = true; root.querySelectorAll('.kc-pcross').forEach((l) => { l.setAttribute('x1', -10); l.setAttribute('x2', -10); }); if (S) readout(null); if (st.pending.length) drawDrawings(); };
  let moveDr = null;
  svg.addEventListener('pointermove', (e) => {
    if (!S) return;
    if (st.ax) { e.preventDefault(); const [x, y] = svgXY(e); const a = st.ax;
      if (a.m === 'y') { st.yAuto = false; st.yScale = Math.max(0.05, Math.min(20, a.s0 * Math.exp((y - a.sy) / 120))); st.yShift = a.sh0; }
      else if (a.m === 'x') { const w = Math.max(4, Math.min(a.g1 - G.pa, Math.round((a.g1 - a.g0) * Math.exp(-(x - a.sx) / 250)))); st.view = [a.g1 - w, a.g1]; }
      else if (a.m === 'pan') { const w = a.g1 - a.g0; let ng1 = Math.round(a.g1 - (x - a.sx) * a.ipp); ng1 = Math.max(G.pa + w, Math.min(S.t.length - 1, ng1)); st.view = [ng1 - w, ng1]; st.yAuto = false; st.yScale = a.s0; st.yShift = a.sh0 + (y - a.sy) * a.ppp; }
      schedule(); return; }
    if (moveDr) { const p = atPoint(e); const di = G.I(p.x) - moveDr.i0, dv = p.v - moveDr.v0; const list = getDr(); const d = list[moveDr.k];
      d.p = moveDr.orig.map(([t, v]) => [tOf(fidx(t) + di), v + dv]); moveDr.cur = list; gDraw.innerHTML = list.map((x, i) => shapes(x, { sel: i === moveDr.k })).join(''); return; }
    if (st.drag) { const p = atPoint(e); const q = st.drag[st.drag.length - 1]; if (Math.abs(G.X(fidx(p.t)) - G.X(fidx(q[0]))) + Math.abs(G.Y(p.v) - G.Y(q[1])) > 3) st.drag.push([p.t, p.v]); }
    lastE = e; if (!raf) raf = requestAnimationFrame(cross);
  });
  svg.addEventListener('pointerleave', () => { if (!st.ax && !moveDr) hideCross(); });
  let pendingDraw = 0; const schedule = () => { if (!pendingDraw) pendingDraw = requestAnimationFrame(() => { pendingDraw = 0; draw(true); }); };
  svg.addEventListener('pointerdown', (e) => {
    if (!S || e.button > 0) return; const [x, y] = svgXY(e); closeMenus(); if (pro) root.focus({ preventScroll: true });
    if (e.target.classList.contains('kc-hit-y')) { svg.setPointerCapture(e.pointerId); st.ax = { m: 'y', sy: y, s0: st.yAuto ? 1 : st.yScale, sh0: st.yAuto ? 0 : st.yShift }; return; }
    if (e.target.classList.contains('kc-hit-x')) { svg.setPointerCapture(e.pointerId); st.ax = { m: 'x', sx: x, g0: G.g0, g1: G.g1 }; return; }
    if (!e.target.classList.contains('kc-hit-plot')) return;
    const tl = TOOLS[st.tool];
    if (pro && tl.n === 0 && !st.lock && !st.hide) { const k = hit(x, y); if (k >= 0) { st.sel = k; const p = atPoint(e); const d = getDr()[k]; moveDr = { k, i0: G.I(p.x), v0: G.P(y), orig: d.p.map((q) => q.slice()) }; svg.setPointerCapture(e.pointerId); drawDrawings(); legend(); return; } if (st.sel >= 0) { st.sel = -1; drawDrawings(); legend(); } }
    if (!pro || tl.n === 0) { svg.setPointerCapture(e.pointerId); st.ax = { m: 'pan', sx: x, sy: y, g0: G.g0, g1: G.g1, ipp: (G.n - 1) / (G.W - 10), ppp: (G.hi - G.lo) / (G.H - 24), s0: st.yAuto ? 1 : st.yScale, sh0: st.yAuto ? 0 : st.yShift }; return; }
    if (st.lock) return;
    if (tl.n < 0) { svg.setPointerCapture(e.pointerId); const p = atPoint(e); st.drag = [[p.t, p.v]]; return; }
    e.preventDefault(); const p = atPoint(e); const pend = [...st.pending, [p.t, p.v]];
    if (st.tool === 'text' || st.tool === 'note') { askText(p, (s) => { if (s) { setDr([...getDr(), { typ: st.tool, p: pend, s }]); } st.pending = []; drawDrawings(); }); return; }
    if (pend.length >= tl.n) { setDr([...getDr(), { typ: st.tool, p: pend }]); st.pending = []; } else st.pending = pend;
    drawDrawings(); legend();
  });
  const endPtr = () => {
    if (st.ax) { st.ax = null; schedule(); }
    if (moveDr) { if (moveDr.cur) setDr(moveDr.cur); moveDr = null; drawDrawings(); }
    if (st.drag) { if (st.drag.length > 2) setDr([...getDr(), { typ: st.tool, p: st.drag }]); st.drag = null; drawDrawings(); }
  };
  svg.addEventListener('pointerup', endPtr); svg.addEventListener('pointercancel', endPtr);
  svg.addEventListener('dblclick', (e) => { if (e.target.classList.contains('kc-hit-y')) { st.yAuto = true; st.yScale = 1; st.yShift = 0; draw(); } else if (e.target.classList.contains('kc-hit-x')) { st.view = null; draw(); } });
  svg.addEventListener('wheel', (e) => { if (!S || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [x] = svgXY(e); const c = Math.round(G.I(Math.min(x, G.W))); const f = e.deltaY > 0 ? 1.15 : 0.87;
    const w = Math.max(4, Math.min(S.t.length - 1 - G.pa, Math.round((G.g1 - G.g0) * f))); const left = (c - G.g0) / ((G.g1 - G.g0) || 1); let g0 = Math.round(c - left * w); g0 = Math.max(G.pa, Math.min(S.t.length - 1 - w, g0)); st.view = g0 <= G.pa && g0 + w >= S.t.length - 1 ? null : [g0, g0 + w]; schedule(); }, { passive: false });
  function askText(p, done) {
    const inp = $('.kc-textin'); inp.hidden = false; inp.value = ''; inp.style.left = Math.min(G.W - 200, Math.max(0, p.x)) + 'px'; inp.style.top = Math.max(0, p.y - 34) + 'px'; inp.placeholder = st.tool === 'note' ? T('Skriv en anteckning', 'Write a note') : T('Skriv text', 'Type text'); inp.focus();
    const fin = (ok) => { inp.hidden = true; inp.onkeydown = null; inp.onblur = null; done(ok ? inp.value.trim() : ''); };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); }; inp.onblur = () => fin(true);
  }
  root.addEventListener('keydown', (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel >= 0 && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); const l = getDr(); l.splice(st.sel, 1); setDr(l); st.sel = -1; drawDrawings(); legend(); }
    if (e.key === 'Escape') { st.pending = []; st.sel = -1; closeMenus(); drawDrawings(); legend(); } });
  root.tabIndex = -1;

  const closeMenus = () => { if (st.open) { st.open = null; renderControls(); } };
  document.addEventListener('pointerdown', (e) => { if (!root.isConnected) return; if (st.open && !e.target.closest('.kc-dd, .kc-tw')) closeMenus(); }, true);
  root.addEventListener('click', (e) => {
    const t = e.target;
    const op = t.closest('[data-open]'); if (op) { st.open = st.open === op.dataset.open ? null : op.dataset.open; renderControls(); return; }
    const pr = t.closest('[data-per]'); if (pr) { st.per = pr.dataset.per; st.open = null; st.view = null; st.yAuto = true; st.yScale = 1; st.yShift = 0; st.pending = []; save(); const need = res(); if (!S || S.r !== need) fetchRes(); else draw(); return; }
    const rs = t.closest('[data-res]'); if (rs) { st.resBy = { ...st.resBy, [st.per]: rs.dataset.res }; st.open = null; st.view = null; st.pending = []; save(); fetchRes(); return; }
    const ty = t.closest('[data-type]'); if (ty) { st.type = ty.dataset.type; save(); draw(); return; }
    const off = t.closest('[data-off]'); if (off) { st.ind = { ...st.ind, [off.dataset.off]: false }; save(); draw(); return; }
    const tb = t.closest('[data-tb]'); if (tb) { const b = TB.find((x) => x.id === tb.dataset.tb);
      if (b.items) { if (b.items.length > 1) st.open = st.open === 'tb:' + b.id ? null : 'tb:' + b.id; else { st.tool = b.items[0]; st.open = null; st.pending = []; } }
      else if (b.toggle) { st[b.toggle] = !st[b.toggle]; if (b.toggle === 'hide') drawDrawings(); }
      else if (b.action === 'clear') { if (!getDr().length) return; if (tb.dataset.sure !== '1') { tb.dataset.sure = '1'; tb.title = T('Klicka igen för att radera alla', 'Click again to delete all'); tb.classList.add('kc-warn'); setTimeout(() => { tb.dataset.sure = ''; tb.classList.remove('kc-warn'); }, 3000); return; } setDr([]); st.sel = -1; drawDrawings(); }
      renderControls(); legend(); return; }
    const tool = t.closest('[data-tool]'); if (tool) { st.tool = tool.dataset.tool; st.open = null; st.pending = []; st.sel = -1; renderControls(); legend(); drawDrawings(); return; }
    const act = t.closest('[data-act]'); if (act) { const a = act.dataset.act; const N = S?.t.length || 0;
      if (a === 'undo') { const l = getDr(); if (st.pending.length) st.pending = []; else if (l.length) { l.pop(); setDr(l); } st.sel = -1; drawDrawings(); legend(); return; }
      if (!S) return;
      if (a === 'yin' || a === 'yout') { st.yScale = (st.yAuto ? 1 : st.yScale) * (a === 'yin' ? 0.8 : 1.25); st.yShift = st.yAuto ? 0 : st.yShift; st.yAuto = false; }
      if (a === 'xin') { const w = Math.max(4, Math.round((G.g1 - G.g0) * 0.7)); st.view = [G.g1 - w, G.g1]; }
      if (a === 'xout') { const w = Math.round((G.g1 - G.g0) / 0.7); st.view = G.g1 - w <= G.pa ? null : [G.g1 - w, G.g1]; }
      if (a === 'auto') { st.yAuto = true; st.yScale = 1; st.yShift = 0; }
      if (a === 'reset') { st.view = null; st.yAuto = true; st.yScale = 1; st.yShift = 0; }
      void N; draw(); }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-ind]')) { st.ind = { ...st.ind, [t.dataset.ind]: t.checked }; save(); draw(); return; }
    if (t.matches('[data-ev]')) { st.ev = { ...st.ev, [t.dataset.ev]: t.checked }; save(); draw(); return; }
    if (t.matches('[data-par]')) { const k = t.dataset.par; const p = [...parOf(k)]; const v = Number(t.value); const min = Number(t.min) || 1;
      if (!Number.isFinite(v) || v < min || v > 400) { t.value = p[+t.dataset.j]; return; } p[+t.dataset.j] = k === 'bb' && +t.dataset.j === 1 ? v : Math.round(v); st.par = { ...st.par, [k]: p }; save(); draw(); }
  });
  const ro = new ResizeObserver(() => { if (!root.isConnected) { ro.disconnect(); return; } const w = $('.kc-plot').clientWidth; if (S && Math.abs(w - dims.W) > 4) schedule(); });
  ro.observe($('.kc-plot'));

  fetchRes();
  return {
    setEvents(list) { events = Array.isArray(list) ? list : []; if (S) draw(); },
    redraw: () => draw()
  };
}
