-- Finanskollen: Dagens portföljbrev.
-- Klistra in allt i Supabase → SQL Editor → Run. Går att köra flera gånger.
-- Använder samma hemliga nyckel som veckobrevet (VECKOBREV_NYCKEL i Netlify), så inget nytt behöver läggas in där.
-- Den som vill ha brevet har slagit på det på sin profilsida. Valet sparas i kontots data under profil.dagsbrev.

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
    from public.anvandardata a join auth.users u on u.id = a.user_id
    where coalesce(a.data->'profil'->>'dagsbrev', 'false') = 'true' and u.email is not null;
end;
$$;
revoke all on function public.dagsbrev_mottagare(text) from public, anon, authenticated;
grant execute on function public.dagsbrev_mottagare(text) to anon;
