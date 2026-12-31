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
