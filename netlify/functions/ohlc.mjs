import { cached, fail, cleanSymbol, ApiError } from '../lib/finnhub.mjs';
import { yahoo } from '../lib/yahoo.mjs';

// GET /api/ohlc?s=EVO.ST&i=15m  →  öppning, högsta, lägsta, stängning och omsättning per stapel
// Används av kursdiagrammet under Kurs och diagram. Yahoo har olika långa serier beroende på tid per stapel:
// 1 minut ungefär en vecka, 5–30 minuter 60 dagar, timmar två år, dagar och längre hela historiken.
const DAY = 86400;
const SPAN = {
  '1m': [7 * DAY, 60], '5m': [30 * DAY, 120], '15m': [59 * DAY, 300], '30m': [59 * DAY, 300],
  '60m': [729 * DAY, 900], '1d': ['10y', 1800], '1wk': ['max', 6 * 3600], '1mo': ['max', 12 * 3600]
};

export default async (req) => {
  try {
    const p = new URL(req.url).searchParams;
    const sym = cleanSymbol(p.get('s'));
    if (!sym) throw new ApiError(400, 'ogiltig ticker');
    const i = SPAN[p.get('i')] ? p.get('i') : '1d';
    const [span, ttl] = SPAN[i];
    const now = Math.floor(Date.now() / 1000);
    const range = typeof span === 'string' ? { range: span } : { period1: now - span, period2: now + 60 };
    const d = await yahoo(`/v8/finance/chart/${encodeURIComponent(sym)}`, { ...range, interval: i, includePrePost: 'false', events: 'div,split' });
    const r = d?.chart?.result?.[0];
    if (!r?.meta) throw new ApiError(404, 'inget diagram för ' + sym);
    const q = r.indicators?.quote?.[0] || {};
    const ts = r.timestamp || [];
    const out = { t: [], o: [], h: [], l: [], c: [], v: [] };
    const rd = (x) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : null);
    for (let k = 0; k < ts.length; k++) {
      const c = q.close?.[k];
      if (!Number.isFinite(c)) continue;
      // Saknas öppning, högsta eller lägsta används stängningen, så att staplarna aldrig visar påhittade rörelser
      const o = Number.isFinite(q.open?.[k]) ? q.open[k] : c;
      const h = Math.max(Number.isFinite(q.high?.[k]) ? q.high[k] : c, o, c);
      const l = Math.min(Number.isFinite(q.low?.[k]) ? q.low[k] : c, o, c);
      out.t.push(ts[k]); out.o.push(rd(o)); out.h.push(rd(h)); out.l.push(rd(l)); out.c.push(rd(c)); out.v.push(Number.isFinite(q.volume?.[k]) ? q.volume[k] : null);
    }
    if (out.t.length < 2) throw new ApiError(404, 'för få kurser');
    const m = r.meta;
    const divs = Object.values(r.events?.dividends || {}).map((x) => [x.date, Number(x.amount)]).filter((x) => x[0] && x[1] > 0).sort((a, b) => a[0] - b[0]);
    return cached({
      sym, i, valuta: m.currency || null, tz: m.exchangeTimezoneName || null, gmtoffset: m.gmtoffset ?? null,
      session: m.currentTradingPeriod?.regular ? { start: m.currentTradingPeriod.regular.start, end: m.currentTradingPeriod.regular.end } : null,
      ...out, utdelningar: divs, kalla: 'Yahoo Finance', hamtad: new Date().toISOString()
    }, ttl);
  } catch (e) { return fail(e); }
};

export const config = { path: '/api/ohlc' };
