// Nyheter från tidningarnas egna RSS-flöden. Vi visar rubrik, kort ingress, källans bild och länk till källan.
// Varje flöde har en egen tidsgräns, så att ett flöde som inte svarar inte stoppar de andra.
export const FEEDS = {
  se: [
    ['SVT Ekonomi', 'https://www.svt.se/nyheter/ekonomi/rss.xml'],
    ['SvD Näringsliv', 'https://www.svd.se/feed/articles/category/naringsliv.rss'],
    ['Realtid', 'https://www.realtid.se/rss/senaste']
  ],
  world: [
    ['BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
    ['CNBC', 'https://www.cnbc.com/id/100003114/device/rss/rss.html'],
    ['MarketWatch', 'https://feeds.marketwatch.com/marketwatch/topstories']
  ]
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const strip = (s) => decode(s).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, name) => { const m = x.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i')); return m ? m[1] : ''; };
const attr = (x, name, a) => { const m = x.match(new RegExp(`<${name}\\b[^>]*\\b${a}=["']([^"']+)["']`, 'i')); return m ? decode(m[1]) : ''; };

// Bilden till nyheten: media:content, media:thumbnail, enclosure med bild, eller första bilden i texten
function imageOf(x) {
  const cands = [];
  for (const m of x.matchAll(/<media:content\b[^>]*>/gi)) { const u = (m[0].match(/\burl=["']([^"']+)["']/i) || [])[1]; const w = Number((m[0].match(/\bwidth=["'](\d+)/i) || [])[1] || 0); const med = (m[0].match(/\bmedium=["'](\w+)/i) || [])[1]; const ty = (m[0].match(/\btype=["']([^"']+)/i) || [])[1] || ''; if (u && (!med || med === 'image') && (!ty || ty.startsWith('image'))) cands.push([decode(u), w || 500]); }
  const th = attr(x, 'media:thumbnail', 'url'); if (th) cands.push([th, /ichef\.bbci/.test(th) ? 800 : 240]);
  for (const m of x.matchAll(/<enclosure\b[^>]*>/gi)) { const u = (m[0].match(/\burl=["']([^"']+)["']/i) || [])[1]; const ty = (m[0].match(/\btype=["']([^"']+)/i) || [])[1] || ''; if (u && (ty.startsWith('image') || /\.(jpe?g|png|webp)(\?|$)/i.test(u))) cands.push([decode(u), 400]); }
  const img = decode(tag(x, 'description') + tag(x, 'content:encoded')).match(/<img[^>]+src=["']([^"']+)["']/i); if (img) cands.push([decode(img[1]), 300]);
  cands.sort((a, b) => b[1] - a[1]);
  let u = cands.map((c) => c[0]).find((v) => /^https:\/\/\S+$/.test(v)) || null;
  // BBC skickar en liten bild. Samma bild finns i större storlek.
  if (u) u = u.replace(/(ichef\.bbci\.co\.uk\/(?:ace\/standard|news))\/\d+\//, '$1/800/');
  return u;
}

export function parseRss(xml, source) {
  const out = [];
  const items = String(xml).match(/<item\b[\s\S]*?<\/item>/gi) || String(xml).match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  for (const x of items) {
    const headline = strip(tag(x, 'title'));
    let url = strip(tag(x, 'link')) || attr(x, 'link', 'href');
    if (!/^https?:\/\//.test(url)) { const g = strip(tag(x, 'guid')); if (/^https?:\/\//.test(g)) url = g; }
    if (!headline || !/^https?:\/\//.test(url)) continue;
    url = url.replace(/^http:\/\//, 'https://');
    const d = Date.parse(strip(tag(x, 'pubDate') || tag(x, 'dc:date') || tag(x, 'published') || tag(x, 'updated')));
    out.push({ headline, url, summary: strip(tag(x, 'description') || tag(x, 'summary')).slice(0, 700), image: imageOf(x), source, datetime: Number.isFinite(d) ? Math.floor(d / 1000) : null });
  }
  return out;
}

export async function rssNews(region, timeoutMs = 5000) {
  const list = FEEDS[region] || [];
  const res = await Promise.allSettled(list.map(async ([source, u]) => {
    const r = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/rss+xml, application/xml, text/xml, */*', 'user-agent': 'Mozilla/5.0 (compatible; Finanskollen/1.0; +https://finanskollen.live)' } });
    if (!r.ok) throw new Error(`${source} ${r.status}`);
    return parseRss(await r.text(), source);
  }));
  const out = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled') out.push(...r.value); else console.warn('[rss]', list[i][0], String(r.reason).slice(0, 120)); });
  return out;
}
