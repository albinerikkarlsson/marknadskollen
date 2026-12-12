// Hämtar Finansinspektionens insynsregister för de senaste 13 månaderna och sparar det som JSON per bolag.
// Körs av GitHub Actions (.github/workflows/fi-data.yml), eftersom FI inte svarar på frågor från Netlifys servrar.
// Resultatet läggs på grenen fi-data, som sidans funktion /api/insyn läser från.
import { mkdirSync, writeFileSync } from 'node:fs';
import { decodeFiText, parseInsyn, normName } from '../netlify/lib/fi.mjs';

const BASE = 'https://marknadssok.fi.se/Publiceringsklient/sv-SE';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const OUT = process.argv[2] || 'out';
const day = (d) => d.toISOString().slice(0, 10);

async function exportRange(from, to) {
  const p = new URLSearchParams({ SearchFunctionType: 'Insyn', Utgivare: '', 'PersonILedandeStällningNamn': '', 'Transaktionsdatum.From': '', 'Transaktionsdatum.To': '', 'Publiceringsdatum.From': day(from), 'Publiceringsdatum.To': day(to), button: 'export' });
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(`${BASE}/Search/Search?${p}`, { headers: { 'user-agent': UA, 'accept-language': 'sv-SE' }, signal: AbortSignal.timeout(90000) });
      if (!res.ok) throw new Error('FI ' + res.status);
      return parseInsyn(decodeFiText(Buffer.from(await res.arrayBuffer())));
    } catch (e) { console.error('försök', i + 1, day(from), e.message); await new Promise((r) => setTimeout(r, 4000)); }
  }
  throw new Error('FI svarade inte för ' + day(from));
}

const keep = (a) => ({ datum: a.datum, publicerad: a.publicerad, bolag: a.bolag, person: a.person, roll: a.roll, narstaende: a.narstaende, typ: a.typ, instrument: a.instrument, aktie: a.aktie, volym: a.volym, pris: a.pris, valuta: a.valuta, varde: a.varde, program: a.program });
const slug = (n) => normName(n).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const now = new Date();
const rows = [];
// En månad i taget, så att varje fil från FI hålls liten
for (let m = 0; m < 13; m++) {
  const to = new Date(now); to.setUTCDate(to.getUTCDate() + 1 - m * 31);
  const from = new Date(to); from.setUTCDate(from.getUTCDate() - 31);
  const part = await exportRange(from, to);
  console.log(day(from), '–', day(to), part.length, 'rader');
  rows.push(...part);
}
// Samma anmälan kan komma med i två månader där perioderna möts
const seen = new Set(); const uniq = [];
for (const a of rows) { const k = [a.publicerad, a.datum, a.bolag, a.person, a.instrument, a.volym, a.pris, a.typ].join('|'); if (!seen.has(k)) { seen.add(k); uniq.push(a); } }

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
writeFileSync(`${OUT}/insyn/_index.json`, JSON.stringify({ uppdaterad: now.toISOString(), kalla: 'Finansinspektionen', bolag: index }));
console.log('Klart:', uniq.length, 'affärer i', index.length, 'bolag');
