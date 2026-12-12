import { userFromRequest } from '../lib/supa.mjs';

// POST /api/valkommen  (med användarens inloggningstoken)
// Lägger in personen i Customer.io och skickar händelsen "konto_skapat" för nya konton,
// som startar välkomstmejlet. Kräver i Netlify (Project configuration → Environment variables):
//   CUSTOMERIO_SITE_ID   Site ID från Customer.io (Settings → API credentials → Track API)
//   CUSTOMERIO_API_KEY   API key från samma ställe
// Saknas någon av dem gör funktionen ingenting och skriver det i loggen.
const TRACK = 'https://track-eu.customer.io/api/v1';
const env = (...k) => k.map((x) => Netlify.env.get(x)).find(Boolean);

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const site = env('CUSTOMERIO_SITE_ID', 'CIO_SITE_ID', 'CUSTOMER_IO_SITE_ID');
  const key = env('CUSTOMERIO_API_KEY', 'CIO_API_KEY', 'CUSTOMER_IO_API_KEY', 'CUSTOMERIO_TRACK_API_KEY');
  if (!site || !key) { console.log('[valkommen] avstängt: CUSTOMERIO_SITE_ID eller CUSTOMERIO_API_KEY saknas'); return json({ ok: false, orsak: 'avstangt' }); }
  const u = await userFromRequest(req);
  if (!u) return json({ ok: false }, 401);
  if (!u.email || !(u.email_confirmed_at || u.confirmed_at)) return json({ ok: false, orsak: 'ej_bekraftad' });
  const auth = 'Basic ' + btoa(`${site.trim()}:${key.trim()}`);
  const skapad = Math.floor(new Date(u.created_at || Date.now()).getTime() / 1000);
  const namn = String(u.user_metadata?.full_name || u.user_metadata?.name || '').trim();
  const ny = Date.now() / 1000 - skapad < 7 * 86400;
  try {
    const p = await fetch(`${TRACK}/customers/${encodeURIComponent(u.id)}`, { method: 'PUT', headers: { authorization: auth, 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ email: u.email, created_at: skapad, ...(namn ? { first_name: namn.split(/\s+/)[0], name: namn } : {}) }) });
    if (!p.ok) { console.warn('[valkommen] Customer.io person', p.status, (await p.text()).slice(0, 200)); return json({ ok: false }, 502); }
    if (ny) {
      const e = await fetch(`${TRACK}/customers/${encodeURIComponent(u.id)}/events`, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ name: 'konto_skapat' }) });
      if (!e.ok) console.warn('[valkommen] Customer.io händelse', e.status, (await e.text()).slice(0, 200));
    }
    return json({ ok: true, ny });
  } catch (err) { console.warn('[valkommen] fel', err?.message); return json({ ok: false }, 502); }
};

const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const config = { path: '/api/valkommen' };
