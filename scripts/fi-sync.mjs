// Hämtar Finansinspektionens insynsregister för de senaste 13 månaderna och sparar det som JSON per bolag.
// Körs av GitHub Actions (.github/workflows/fi-data.yml), eftersom FI inte svarar på frågor från Netlifys servrar.
// Resultatet läggs på grenen fi-data, som sidans funktion /api/insyn läser från.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { decodeFiText, parseInsyn, normName } from '../netlify/lib/fi.mjs';

const BASE = 'https://marknadssok.fi.se/Publiceringsklient/sv-SE';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const OUT = process.argv[2] || 'out';
const PREV = process.argv[3] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (d) => d.toISOString().slice(0, 10);

// FI:s export ger högst runt 1 000 rader per fråga. Blir det fullt delas perioden i två och hämtas igen.
async function exportRange(from, to) {
  const p = new URLSearchParams({ SearchFunctionType: 'Insyn', Utgivare: '', 'PersonILedandeStällningNamn': '', 'Transaktionsdatum.From': '', 'Transaktionsdatum.To': '', 'Publiceringsdatum.From': day(from), 'Publiceringsdatum.To': day(to), button: 'export' });
  for (let i = 0; i < 5; i++) {
    try {
      await sleep(2500);
      const res = await fetch(`${BASE}/Search/Search?${p}`, { headers: { 'user-agent': UA, 'accept-language': 'sv-SE' }, signal: AbortSignal.timeout(90000) });
      if (!res.ok) throw new Error('FI ' + res.status);
      const text = decodeFiText(Buffer.from(await res.arrayBuffer()));
      const raw = text.split(/\r?\n/).filter((l) => l.trim()).length - 1;
      return { rows: parseInsyn(text), raw };
    } catch (e) { console.error('försök', i + 1, day(from), e.message); await sleep(15000 * (i + 1)); }
  }
  throw new Error('FI svarade inte för ' + day(from));
}
async function fetchPeriod(from, to) {
  const { rows, raw } = await exportRange(from, to);
  const days = Math.round((to - from) / 864e5);
  if (raw >= 950 && days > 1) {
    const mid = new Date(from.getTime() + Math.floor(days / 2) * 864e5);
    return [...await fetchPeriod(from, mid), ...await fetchPeriod(mid, to)];
  }
  console.log(day(from), '–', day(to), raw, 'rader');
  return rows;
}

const keep = (a) => ({ datum: a.datum, publicerad: a.publicerad, bolag: a.bolag, person: a.person, roll: a.roll, narstaende: a.narstaende, typ: a.typ, instrument: a.instrument, aktie: a.aktie, volym: a.volym, pris: a.pris, valuta: a.valuta, varde: a.varde, program: a.program });
const slug = (n) => normName(n).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const now = new Date();
const keyOf = (a) => [a.publicerad, a.datum, a.bolag, a.person, a.instrument, a.volym, a.pris, a.typ].join('|');
// Finns redan hämtad data räcker det att hämta de senaste tre veckorna. Annars, eller med FULL=1, hämtas 13 månader.
const prevFile = PREV && `${PREV}/insyn/_alla.json`;
const prev = prevFile && existsSync(prevFile) && process.env.FULL !== '1' ? JSON.parse(readFileSync(prevFile, 'utf8')).affarer : null;
const span = prev ? 21 : 397;
const rows = [];
for (let back = 0; back < span; back += 7) {
  const to = new Date(now.getTime() + (1 - back) * 864e5);
  const from = new Date(to.getTime() - Math.min(7, span - back) * 864e5);
  rows.push(...await fetchPeriod(from, to));
}
const since = day(new Date(now.getTime() - 397 * 864e5));
const fresh = new Set(rows.map(keyOf));
const cut = day(new Date(now.getTime() - (span - 1) * 864e5));
// Gamla rader behålls utanför fönstret som hämtades nu; inom fönstret gäller FI:s nya svar (då försvinner makulerade)
const merged = [...rows, ...(prev || []).filter((a) => String(a.publicerad || a.datum) < cut && String(a.datum) >= since && !fresh.has(keyOf(a)))];
const seen = new Set(); const uniq = [];
for (const a of merged) { const k = keyOf(a); if (!seen.has(k)) { seen.add(k); uniq.push(a); } }

const groups = new Map();
for (const a of uniq) { const k = slug(a.bolag); if (!k) continue; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(keep(a)); }
mkdirSync(`${OUT}/insyn`, { recursive: true });
const index = [];
for (const [k, list] of groups) {
  list.sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const names = {}; for (const a of list) names[a.bolag] = (names[a.bolag] || 0) + 1;
  const namn = Object.entries(names).sort((a, z) => z[1] - a[1])[0][0];
  index.push({ key: k, namn, namnen: Object.keys(names), antal: list.length });
  writeFileSync(`${OUT}/insyn/${k}.json`, JSON.stringify({ bolag: namn, affarer: list }));
}
const weekAgo = day(new Date(now.getTime() - 7 * 864e5));
const vecka = uniq.filter((a) => String(a.publicerad || a.datum) >= weekAgo).map(keep);
writeFileSync(`${OUT}/insyn/_vecka.json`, JSON.stringify({ affarer: vecka }));
writeFileSync(`${OUT}/insyn/_alla.json`, JSON.stringify({ affarer: uniq.map(keep) }));
writeFileSync(`${OUT}/insyn/_index.json`, JSON.stringify({ uppdaterad: now.toISOString(), kalla: 'Finansinspektionen', bolag: index }));
console.log('Klart:', uniq.length, 'affärer i', index.length, 'bolag');
