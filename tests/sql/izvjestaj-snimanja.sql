\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
-- Oslanja se na stanje iz probni-pristup-238.sql: 003 odobren, 005 admin. Tabela sandučića u minimalnom obliku.
CREATE TABLE IF NOT EXISTS public.primljeni_podaci(id uuid PRIMARY KEY, from_id uuid NOT NULL, to_id uuid NOT NULL, vrsta text, naziv text, sadrzaj text,
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days');
ALTER TABLE public.primljeni_podaci ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.primljeni_podaci ADD COLUMN IF NOT EXISTS sumarija text;
\ir ../../supabase/migrations/20261225_izvjestaj_snimanja.sql
\ir ../../supabase/migrations/20261225_izvjestaj_snimanja.sql
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
DO $$ DECLARE a int; BEGIN
 a := public.posalji_izvjestaj_snimanja('Snimanje vlaka 24.12. · Proba','prvi');
 IF a < 1 THEN RAISE EXCEPTION 'Nijedan admin nije dobio izvještaj'; END IF;
 IF public.posalji_izvjestaj_snimanja('Snimanje vlaka 24.12. · Proba','drugi') <> a THEN RAISE EXCEPTION 'Ponovno slanje ne ide istim adminima'; END IF;
 BEGIN PERFORM public.posalji_izvjestaj_snimanja('Bilo šta','x'); RAISE EXCEPTION 'PROPUST naziv'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'PROPUST%' THEN RAISE; END IF; END;
 BEGIN PERFORM public.posalji_izvjestaj_snimanja('Snimanje vlaka 1',''); RAISE EXCEPTION 'PROPUST prazno'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'PROPUST%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.primljeni_podaci p LEFT JOIN public.korisnici k ON k.id=p.to_id WHERE p.naziv LIKE 'Snimanje vlaka %' AND NOT coalesce(k.is_admin,false)) THEN RAISE EXCEPTION 'Izvještaj je dobio neko ko nije admin'; END IF;
 IF (SELECT count(*) FROM public.primljeni_podaci WHERE naziv LIKE 'Snimanje vlaka %' AND to_id='00000000-0000-0000-0000-000000000005') <> 1 THEN RAISE EXCEPTION 'Ponovljen dan nije zamijenjen'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.primljeni_podaci WHERE naziv LIKE 'Snimanje vlaka %' AND sadrzaj='drugi') THEN RAISE EXCEPTION 'Ostao je stari sadržaj'; END IF;
END $$;
ROLLBACK;
BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN PERFORM public.posalji_izvjestaj_snimanja('Snimanje vlaka 1','x'); RAISE EXCEPTION 'PROPUST anon'; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'PROPUST%' THEN RAISE; END IF; END $$;
ROLLBACK;
SELECT 'izvjestaj_snimanja OK';
