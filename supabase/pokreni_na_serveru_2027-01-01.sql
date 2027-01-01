-- Za Supabase SQL Editor (2027-01-01). Pokreni CIJELI fajl jednom. Može se ponoviti bez štete.
-- 1) prijava radi i malim slovima i bez kvačica, a nalog kojem je pristup oduzet ne vidi imenik
-- 2) predaja projekta drugom članu (Projekat → Više → Predaj projekat)

-- ============================================================
-- Prijava bez obzira na velika slova i kvačice; opozvan nalog ne vidi kolege
-- Pokrenuti u Supabase SQL Editoru (smije se pokrenuti više puta).
-- ------------------------------------------------------------
-- 1) Prijava je tražila ime slovo po slovo: „nedim ćehić” ili „Nedim Cehic” je
--    javljalo „Korisnik nije pronađen”, a registracija istog imena „već postoji”.
--    Prvo važi tačan upis, pa isti bez obzira na velika slova i razmake, pa bez
--    kvačica, i to samo ako takav postoji jedan jedini.
-- 2) Nalog kojem je pristup oduzet i dalje je mogao čitati imenik svoje šumarije
--    (terenski i cijeli). Sada vidi samo svoj red, koji mu treba za poruku.
-- ============================================================

create or replace function public.get_login_email(p_ime text, p_prezime text)
returns text language plpgsql stable security definer set search_path = public, auth as $$
declare v text; n int; i text; p text;
begin
  select login_email into v from public.korisnici where ime = p_ime and prezime = p_prezime limit 1;
  if v is not null then return v; end if;

  i := lower(btrim(regexp_replace(coalesce(p_ime, ''), '\s+', ' ', 'g')));
  p := lower(btrim(regexp_replace(coalesce(p_prezime, ''), '\s+', ' ', 'g')));
  if i = '' then return null; end if;
  select min(login_email), count(*) into v, n from public.korisnici
   where lower(btrim(ime)) = i and lower(btrim(coalesce(prezime, ''))) = p;
  if n = 1 then return v; elsif n > 1 then return null; end if;

  select min(login_email), count(*) into v, n from public.korisnici
   where translate(lower(btrim(ime)), 'čćžšđČĆŽŠĐ', 'cczsdcczsd') = translate(i, 'čćžšđČĆŽŠĐ', 'cczsdcczsd')
     and translate(lower(btrim(coalesce(prezime, ''))), 'čćžšđČĆŽŠĐ', 'cczsdcczsd') = translate(p, 'čćžšđČĆŽŠĐ', 'cczsdcczsd');
  return case when n = 1 then v end;
end $$;
revoke execute on function public.get_login_email(text, text) from public;
grant execute on function public.get_login_email(text, text) to anon, authenticated;

drop policy if exists korisnici_select_kolege on public.korisnici;
create policy korisnici_select_kolege on public.korisnici for select to authenticated
  using (id = auth.uid() or (public.je_odobren() and (sumarija = public.moja_sumarija() or public.je_spd() or public.je_admin())));
drop policy if exists korisnici_nadzor_select on public.korisnici;
create policy korisnici_nadzor_select on public.korisnici for select to authenticated
  using (public.je_odobren() and (public.je_spd() or public.je_admin()));

notify pgrst, 'reload schema';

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
