import { cached, fail, cleanSymbol, ApiError } from '../lib/finnhub.mjs';
import { yahoo, raw } from '../lib/yahoo.mjs';

// GET /api/insyn-int?s=AAPL  →  insynshandel och blankning för bolag utanför Sverige
// Källa: Yahoo Finance. För amerikanska bolag bygger insynshandeln på anmälningar till SEC (Form 4)
// och blankningen på börsernas rapporter två gånger i månaden. För andra länder saknas ofta data, och då står det.
const DAY = 864e5;

export default async (req) => {
  try {
    const sym = cleanSymbol(new URL(req.url).searchParams.get('s'));
    if (!sym || /\.ST$/.test(sym)) throw new ApiError(400, 'ogiltig ticker');
    const d = await yahoo(`/v10/finance/quoteSummary/${encodeURIComponent(sym)}`, {
      modules: 'price,insiderTransactions,defaultKeyStatistics', formatted: 'false', lang: 'en-US', region: 'US'
    }, { withCrumb: true });
    const r = d?.quoteSummary?.result?.[0];
    if (!r) throw new ApiError(404, 'ingen data för ' + sym);
    return cached(build(sym, r), 6 * 3600);
  } catch (e) { return fail(e); }
};

// "Sale at price 229.10 - 231.00 per share." → Sälj, snittpris 230,05
function parseTx(t) {
  const s = String(t || '');
  const typ = /^(sale|sold)\b/i.test(s) ? 'Sälj' : /^(purchase|bought|buy)\b/i.test(s) ? 'Köp' : 'Övrigt';
  const m = s.match(/price\s+([\d.,]+)(?:\s*-\s*([\d.,]+))?/i);
  const n = (x) => (x ? Number(x.replace(/,/g, '')) : null);
  const pris = m ? (m[2] ? (n(m[1]) + n(m[2])) / 2 : n(m[1])) : null;
  return { typ, pris: Number.isFinite(pris) && pris > 0 ? pris : null };
}

const ROLL = [
  [/chief executive|^ceo/i, 'Vd'], [/chief financial|^cfo/i, 'Ekonomichef'], [/chief operating|^coo/i, 'Operativ chef'],
  [/general counsel/i, 'Chefsjurist'], [/^director$/i, 'Styrelseledamot'], [/chairman|chair\b/i, 'Styrelseordförande'],
  [/beneficial owner|10%/i, 'Storägare'], [/officer/i, 'Ledande befattning']
];
const roll = (x) => { const s = String(x || '').trim(); for (const [re, sv] of ROLL) if (re.test(s)) return sv; return s || null; };

function build(sym, r) {
  const valuta = r.price?.currency || null;
  const since = Date.now() - 365 * DAY;
  const tx = (r.insiderTransactions?.transactions || []).map((t) => {
    const start = raw(t.startDate);
    const datum = start ? new Date(start * 1000).toISOString().slice(0, 10) : null;
    const { typ, pris } = parseTx(t.transactionText);
    const volym = raw(t.shares);
    let varde = raw(t.value);
    if ((varde == null || varde === 0) && pris && volym) varde = Math.round(pris * volym);
    if (typ === 'Övrigt' && !varde) varde = null;
    return { datum, person: titleCase(t.filerName), roll: roll(t.filerRelation), typ, volym, pris, valuta, varde: varde || null, text: t.transactionText || null };
  }).filter((a) => a.datum && Date.parse(a.datum) >= since);
  tx.sort((a, z) => z.datum.localeCompare(a.datum));
  const trades = tx.filter((a) => a.typ === 'Köp' || a.typ === 'Sälj');
  const sum = (typ) => { const x = trades.filter((a) => a.typ === typ); return { antal: x.length, varde: x.reduce((s, a) => s + (a.varde || 0), 0) }; };

  const ks = r.defaultKeyStatistics || {};
  const andel = raw(ks.shortPercentOfFloat);
  const aktier = raw(ks.sharesShort);
  const datumKort = raw(ks.dateShortInterest);
  const blankning = aktier != null || andel != null ? {
    andel: andel != null ? Math.round(andel * 10000) / 100 : null,
    andelUtestaende: raw(ks.sharesPercentSharesOut) != null ? Math.round(raw(ks.sharesPercentSharesOut) * 10000) / 100 : null,
    aktier,
    forraManaden: raw(ks.sharesShortPriorMonth),
    dagar: raw(ks.shortRatio),
    datum: datumKort ? new Date(datumKort * 1000).toISOString().slice(0, 10) : null
  } : null;

  return {
    kalla: 'Yahoo Finance',
    us: !/\./.test(sym),
    sym, valuta,
    period: '12 månader',
    saknas: !tx.length && !blankning,
    kop: sum('Köp'),
    salj: sum('Sälj'),
    ovrigt: tx.length - trades.length,
    affarer: tx.slice(0, 25),
    blankning,
    lank: `https://finance.yahoo.com/quote/${encodeURIComponent(sym)}/insider-transactions/`,
    hamtad: new Date().toISOString()
  };
}

// "COOK TIMOTHY D" → "Cook Timothy D"
const titleCase = (s) => String(s || '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase()).trim() || null;

export const config = { path: '/api/insyn-int' };
