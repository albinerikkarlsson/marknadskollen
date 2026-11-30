-- Finanskollen Plus: vem som har Plus.
-- Klistra in allt i Supabase → SQL Editor → Run. Går att köra flera gånger.
-- Stripe säger till vår server när någon betalar eller säger upp. Servern sparar det här via plus_satt,
-- som kräver samma hemliga nyckel som dagsbrevet (VECKOBREV_NYCKEL i Netlify). Ingen ny nyckel behövs.
-- Varje användare kan bara läsa sin egen rad och kan inte ändra den själv.

create table if not exists public.plus (
  user_id uuid primary key references auth.users on delete cascade,
  status text,
  plan text,
  period_slut timestamptz,
  prov_slut timestamptz,
  avslutas boolean not null default false,
  prov_anvand boolean not null default false,
  stripe_kund text,
  stripe_abonnemang text,
  uppdaterad timestamptz not null default now()
);
alter table public.plus enable row level security;
drop policy if exists "egen plusrad" on public.plus;
create policy "egen plusrad" on public.plus for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.plus from anon, authenticated;

create or replace function public.plus_satt(nyckel text, uid uuid, p_status text, p_plan text, p_period timestamptz, p_prov timestamptz, p_avslutas boolean, p_kund text, p_abonnemang text)
returns void
language plpgsql
security definer
set search_path = public, privat
as $$
begin
  if nyckel is null or nyckel <> (select varde from privat.installning where installning.namn = 'veckobrev_nyckel') then
    raise exception 'fel nyckel';
  end if;
  insert into public.plus as p (user_id, status, plan, period_slut, prov_slut, avslutas, prov_anvand, stripe_kund, stripe_abonnemang, uppdaterad)
  values (uid, p_status, p_plan, p_period, p_prov, coalesce(p_avslutas, false), p_prov is not null, p_kund, p_abonnemang, now())
  on conflict (user_id) do update set
    status = excluded.status, plan = excluded.plan, period_slut = excluded.period_slut, prov_slut = excluded.prov_slut,
    avslutas = excluded.avslutas, prov_anvand = p.prov_anvand or excluded.prov_anvand,
    stripe_kund = coalesce(excluded.stripe_kund, p.stripe_kund), stripe_abonnemang = excluded.stripe_abonnemang, uppdaterad = now();
end;
$$;
revoke all on function public.plus_satt(text, uuid, text, text, timestamptz, timestamptz, boolean, text, text) from public, anon, authenticated;
grant execute on function public.plus_satt(text, uuid, text, text, timestamptz, timestamptz, boolean, text, text) to anon;

create or replace function public.plus_info(nyckel text, uid uuid)
returns table (stripe_kund text, prov_anvand boolean)
language plpgsql
security definer
set search_path = public, privat
as $$
begin
  if nyckel is null or nyckel <> (select varde from privat.installning where installning.namn = 'veckobrev_nyckel') then
    raise exception 'fel nyckel';
  end if;
  return query select p.stripe_kund, p.prov_anvand from public.plus p where p.user_id = uid;
end;
$$;
revoke all on function public.plus_info(text, uuid) from public, anon, authenticated;
grant execute on function public.plus_info(text, uuid) to anon;

-- Dagens portföljbrev går bara till den som har Plus (aktivt eller under provperioden)
create or replace function public.dagsbrev_mottagare(nyckel text)
returns table (email text, namn text, data jsonb)
language plpgsql
security definer
set search_path = public, privat, auth
as $$
begin
  if nyckel is null or nyckel <> (select varde from privat.installning where installning.namn = 'veckobrev_nyckel') then
    raise exception 'fel nyckel';
  end if;
  return query
    select u.email::text, coalesce(u.raw_user_meta_data->>'full_name', '')::text, a.data
    from public.anvandardata a
    join auth.users u on u.id = a.user_id
    join public.plus p on p.user_id = a.user_id and p.status in ('active', 'trialing') and (p.period_slut is null or p.period_slut > now())
    where coalesce(a.data->'profil'->>'dagsbrev', 'false') = 'true' and u.email is not null;
end;
$$;
revoke all on function public.dagsbrev_mottagare(text) from public, anon, authenticated;
grant execute on function public.dagsbrev_mottagare(text) to anon;
