import { SUPA, userFromRequest } from '../lib/supa.mjs';

// Finanskollen Plus via Stripe.
// POST /api/plus/checkout  { plan: 'manad' | 'ar' }  →  { url } till Stripes betalsida (inloggad användare)
// POST /api/plus/portal                               →  { url } till Stripes kundportal (säga upp, byta kort)
// GET  /api/plus/grundare                             →  hur många grundarplatser som är kvar (om kupongen finns)
// POST /api/stripe-webhook                            →  Stripe säger till när någon betalar, byter plan eller säger upp
// Nycklarna ligger bara i Netlify: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_MANAD, STRIPE_PRICE_AR, STRIPE_KUPONG (valfri).
// Vem som har Plus sparas i Supabase via funktionen plus_satt, som kräver samma nyckel som dagsbrevet (VECKOBREV_NYCKEL).

const env = (k) => (Netlify.env.get(k) || '').trim();
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

// Stripes API tar formulärkodade fält, t.ex. line_items[0][price]
function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}
async function stripe(path, { method = 'GET', body } = {}) {
  const key = env('STRIPE_SECRET_KEY'); if (!key) throw Object.assign(new Error('Stripe saknar nyckel'), { status: 503 });
  const r = await fetch('https://api.stripe.com/v1' + path, { method, headers: { authorization: 'Bearer ' + key, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: body ? form(body) : undefined, signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || 'Stripe ' + r.status), { status: 502 });
  return j;
}
async function rpc(fn, args) {
  const r = await fetch(`${SUPA.url()}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPA.anon(), authorization: 'Bearer ' + SUPA.anon(), 'content-type': 'application/json' }, body: JSON.stringify({ nyckel: env('VECKOBREV_NYCKEL'), ...args }), signal: AbortSignal.timeout(8000) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* tomt */ }
  if (!r.ok) throw Object.assign(new Error('Supabase ' + r.status + ' ' + (j?.message || t).slice(0, 160)), { status: 502 });
  return j;
}
const iso = (s) => (s ? new Date(s * 1000).toISOString() : null);

// Webhookens signatur: HMAC-SHA256 av "tid.innehåll" med webhook-nyckeln. Gäller i fem minuter.
async function verify(payload, header, secret) {
  const parts = Object.fromEntries(String(header || '').split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = String(header || '').split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const t = Number(parts.t); if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = Buffer.from(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${payload}`))).toString('hex');
  return sigs.some((s) => s === mac);
}

// Abonnemanget som det ser ut hos Stripe sparas på användaren
async function saveSub(sub, uidHint) {
  const uid = sub.metadata?.user_id || uidHint; if (!uid) { console.warn('[plus] abonnemang utan användare', sub.id); return; }
  const item = sub.items?.data?.[0];
  const price = item?.price?.id || null;
  await rpc('plus_satt', {
    uid,
    p_status: sub.status,
    p_plan: price === env('STRIPE_PRICE_AR') ? 'ar' : price === env('STRIPE_PRICE_MANAD') ? 'manad' : price,
    p_period: iso(sub.current_period_end ?? item?.current_period_end),
    p_prov: iso(sub.trial_end),
    p_avslutas: !!(sub.cancel_at_period_end || sub.cancel_at),
    p_kund: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id || null,
    p_abonnemang: sub.id
  });
}

export default async (req) => {
  const url = new URL(req.url); const path = url.pathname.replace(/\/+$/, '');
  try {
    if (path === '/api/stripe-webhook') {
      if (req.method !== 'POST') return json({ error: 'method' }, 405);
      const secret = env('STRIPE_WEBHOOK_SECRET'); const payload = await req.text();
      if (!secret || !(await verify(payload, req.headers.get('stripe-signature'), secret))) return json({ error: 'signatur' }, 400);
      const ev = JSON.parse(payload); const o = ev.data?.object || {};
      if (ev.type === 'checkout.session.completed' && o.mode === 'subscription' && o.subscription) {
        const sub = await stripe('/subscriptions/' + encodeURIComponent(o.subscription));
        await saveSub(sub, o.client_reference_id || o.metadata?.user_id);
      } else if (/^customer\.subscription\.(created|updated|deleted|paused|resumed)$/.test(ev.type)) {
        await saveSub(o);
      }
      return json({ ok: true });
    }

    if (path === '/api/plus/grundare') {
      const k = env('STRIPE_KUPONG'); if (!k) return json({ finns: false }, 200, { 'cache-control': 'public, max-age=60' });
      const c = await stripe('/coupons/' + encodeURIComponent(k));
      return json({ finns: !!c.valid, kvar: c.max_redemptions ? Math.max(0, c.max_redemptions - (c.times_redeemed || 0)) : null, totalt: c.max_redemptions || null, rabatt: c.amount_off ? c.amount_off / 100 : null }, 200, { 'cache-control': 'public, max-age=60' });
    }

    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const user = await userFromRequest(req); if (!user) return json({ error: 'login' }, 401);
    const origin = url.origin;
    const info = (await rpc('plus_info', { uid: user.id }))?.[0] || {};

    if (path === '/api/plus/checkout') {
      const b = await req.json().catch(() => ({}));
      const price = b.plan === 'ar' ? env('STRIPE_PRICE_AR') : env('STRIPE_PRICE_MANAD');
      if (!price) return json({ error: 'pris saknas' }, 503);
      const kup = env('STRIPE_KUPONG');
      const s = await stripe('/checkout/sessions', { method: 'POST', body: {
        mode: 'subscription', locale: 'sv',
        line_items: [{ price, quantity: 1 }],
        client_reference_id: user.id, metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id }, ...(info.prov_anvand ? {} : { trial_period_days: 14 }) },
        ...(info.stripe_kund ? { customer: info.stripe_kund } : { customer_email: user.email }),
        ...(kup && b.plan !== 'ar' ? { discounts: [{ coupon: kup }] } : {}),
        success_url: origin + '/plus?klart=1', cancel_url: origin + '/plus'
      } });
      return json({ url: s.url });
    }
    if (path === '/api/plus/portal') {
      if (!info.stripe_kund) return json({ error: 'ingen kund' }, 404);
      const s = await stripe('/billing_portal/sessions', { method: 'POST', body: { customer: info.stripe_kund, return_url: origin + '/konto?flik=plus', locale: 'sv' } });
      return json({ url: s.url });
    }
    return json({ error: 'okänd' }, 404);
  } catch (e) {
    console.error('[plus]', e.message);
    return json({ error: e.status === 503 ? 'config' : 'fel' }, e.status || 500);
  }
};

export const config = { path: ['/api/plus/*', '/api/stripe-webhook'] };
