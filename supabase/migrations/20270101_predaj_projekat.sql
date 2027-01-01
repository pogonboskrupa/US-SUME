-- Predaja projekta drugom članu. RUČNO u SQL Editoru.
-- Aplikacija je vlasnika mijenjala direktno, a pravilo nad `projekti` dozvoljava samo red čiji je vlasnik
-- prijavljeni korisnik, pa je predaja uvijek bila odbijena. Ovdje se sve tri promjene dese zajedno ili nijedna.
create or replace function public.predaj_projekat(p_projekat uuid, p_novi uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null or not public.je_odobren() then raise exception 'Nemaš pristup' using errcode = '42501'; end if;
  select korisnik_id into v from public.projekti where id = p_projekat for update;
  -- Ponovljen poziv poslije izgubljenog odgovora: projekat je već predan, a ja sam član.
  if v = p_novi and exists (select 1 from public.projekt_clanovi where projekt_id = p_projekat and korisnik_id = auth.uid()) then return true; end if;
  if v is distinct from auth.uid() then raise exception 'Projekat predaje samo vlasnik' using errcode = '42501'; end if;
  if not exists (select 1 from public.projekt_clanovi where projekt_id = p_projekat and korisnik_id = p_novi) then
    raise exception 'Novi vlasnik mora biti član projekta' using errcode = '22023'; end if;
  update public.projekti set korisnik_id = p_novi where id = p_projekat;
  delete from public.projekt_clanovi where projekt_id = p_projekat and korisnik_id = p_novi;
  insert into public.projekt_clanovi(projekt_id, korisnik_id, added_by) values (p_projekat, auth.uid(), p_novi) on conflict (projekt_id, korisnik_id) do nothing;
  return true;
end $$;
revoke all on function public.predaj_projekat(uuid, uuid) from public, anon;
grant execute on function public.predaj_projekat(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
