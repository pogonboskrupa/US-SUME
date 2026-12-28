-- Za Supabase SQL Editor (2026-12-28). Pokreni CIJELI fajl jednom. Može se ponoviti bez štete.
-- 1) admin briše projekte, 2) jedan vodeći projektant po šumariji i grafikon učinka.
-- Ako drugi dio stane i navede imena, u toj šumariji su dva vodeća: ostavi jednog u Korisnicima pa ponovi.
-- Prvi dio je tada već sačuvan (zato zaseban BEGIN/COMMIT).

BEGIN;
-- ============================================================
-- ADMIN BRIŠE PROJEKAT (v6.8.3) — Upravljanje projektima.
--
-- Do sada je projekat mogao obrisati samo onaj ko ga je napravio. Admin sada
-- može obrisati bilo koji. Vlake na projektu se brišu zajedno s njim, trajno.
-- p_vlaka je broj vlaka koji je admin vidio kad je potvrdio: ako je u
-- međuvremenu stigla nova, ništa se ne briše i vraća se {"promjena": n}.
-- Projekat kojeg više nema vraća {"nema": true}, pa je ponovljen poziv
-- (izgubljen odgovor na slabom signalu) bezopasan.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru.
-- ============================================================

create or replace function public.admin_brise_projekat(p_id uuid, p_vlaka integer)
returns jsonb language plpgsql security definer
set search_path = public, auth as $$
declare n integer;
begin
  if auth.uid() is null or not public.je_admin() then
    raise exception 'Projekat drugog korisnika briše samo admin' using errcode = '42501'; end if;
  if p_id is null or p_vlaka is null then
    raise exception 'Nedostaje projekat ili broj vlaka' using errcode = '22023'; end if;

  -- Zaključan red: dok se briše, niko ne može dodati vlaku u ovaj projekat.
  perform 1 from public.projekti where id = p_id for update;
  if not found then return jsonb_build_object('nema', true); end if;
  select count(*) into n from public.vlake where projekt_id = p_id;
  if n <> p_vlaka then return jsonb_build_object('promjena', n); end if;

  delete from public.projekt_clanovi where projekt_id = p_id;
  delete from public.vlake where projekt_id = p_id;
  delete from public.projekti where id = p_id;
  return jsonb_build_object('obrisan', true, 'vlaka', n);
end $$;

revoke all on function public.admin_brise_projekat(uuid, integer) from public, anon;
grant execute on function public.admin_brise_projekat(uuid, integer) to authenticated;

notify pgrst, 'reload schema';

COMMIT;

-- ============================================================
-- Jedan vodeći projektant po šumariji + trend za izvještaj učinka.
-- ------------------------------------------------------------
-- Učinak projektanata smiju čitati samo admin i vodeći (vodeći isključivo svoju šumariju); to provjerava
-- ucinak_projektanata. Do sada je u istoj šumariji moglo biti više vodećih, a vodeći prebačen u drugu
-- šumariju je i tamo ostajao vodeći. Sad: novi vodeći zamjenjuje starog, a prelaskom uloga prestaje.
-- Pokrenuti ručno u Supabase SQL Editoru. Može se pokrenuti više puta.
-- ============================================================
DO $$
DECLARE s text;
BEGIN
  -- Terenski profil nema šumariju kojoj bi bio vodeći.
  UPDATE public.korisnici SET je_vodeci = false WHERE je_vodeci AND (sumarija IS NULL OR sumarija = 'ŠPD US ŠUME');
  SELECT string_agg(x.sumarija || ': ' || x.ko, '; ') INTO s FROM (
    SELECT k.sumarija, string_agg(TRIM(COALESCE(k.ime,'') || ' ' || COALESCE(k.prezime,'')), ', ') AS ko
      FROM public.korisnici k WHERE k.je_vodeci GROUP BY k.sumarija HAVING count(*) > 1) x;
  -- Ko ostaje vodeći bira admin, ne migracija.
  IF s IS NOT NULL THEN
    RAISE EXCEPTION 'Više vodećih u istoj šumariji (%). U Korisnicima ostavi jednog, pa ponovo pokreni migraciju.', s;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS korisnici_jedan_vodeci ON public.korisnici (sumarija) WHERE je_vodeci;

CREATE OR REPLACE FUNCTION public.admin_set_vodeci(p_user_id uuid, p_vodeci boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth AS $$
DECLARE v_sum text;
BEGIN
  IF NOT public.je_admin() THEN
    RAISE EXCEPTION 'Pristup odbijen — samo admin';
  END IF;
  IF COALESCE(p_vodeci, false) THEN
    SELECT k.sumarija INTO v_sum FROM public.korisnici k WHERE k.id = p_user_id;
    IF v_sum IS NULL OR v_sum = 'ŠPD US ŠUME' THEN
      RAISE EXCEPTION 'Vodeći projektant mora pripadati šumariji';
    END IF;
    UPDATE public.korisnici SET je_vodeci = false WHERE sumarija = v_sum AND je_vodeci AND id <> p_user_id;
  END IF;
  UPDATE public.korisnici SET je_vodeci = COALESCE(p_vodeci, false) WHERE id = p_user_id;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_vodeci(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_vodeci(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.vodeci_prestaje_prelaskom()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.je_vodeci AND NEW.sumarija IS DISTINCT FROM OLD.sumarija THEN NEW.je_vodeci := false; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.vodeci_prestaje_prelaskom() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_vodeci_prestaje ON public.korisnici;
CREATE TRIGGER trg_vodeci_prestaje BEFORE UPDATE ON public.korisnici
  FOR EACH ROW EXECUTE FUNCTION public.vodeci_prestaje_prelaskom();

-- Zbir po sedmici ('week') ili mjesecu ('month') za grafikon kretanja. Pravo pristupa i obim (admin sve,
-- vodeći svoja šumarija) određuje ucinak_projektanata.
CREATE OR REPLACE FUNCTION public.ucinak_trend(p_od date, p_do date, p_korak text)
RETURNS TABLE(period date, vrsta text, ime_prezime text, sumarija text, vrijednost double precision)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_korak IS NULL OR p_korak NOT IN ('week', 'month') THEN RAISE EXCEPTION 'Nepoznat korak'; END IF;
  RETURN QUERY SELECT date_trunc(p_korak, u.datum::timestamp)::date, u.vrsta, u.ime_prezime, u.sumarija, SUM(u.vrijednost)::double precision
    FROM public.ucinak_projektanata(p_od, p_do) u GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3;
END $$;
REVOKE ALL ON FUNCTION public.ucinak_trend(date, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ucinak_trend(date, date, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
