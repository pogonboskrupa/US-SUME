\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
-- Oslanja se na stanje iz probni-pristup-238.sql: 003 odobren, 005 admin. Tabela sandučića u minimalnom obliku.
CREATE TABLE IF NOT EXISTS public.primljeni_podaci(id uuid PRIMARY KEY, from_id uuid NOT NULL, to_id uuid NOT NULL, vrsta text, naziv text, sadrzaj text,
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days');
\ir ../../supabase/migrations/20261215_poslano_status.sql
\ir ../../supabase/migrations/20261215_poslano_status.sql
INSERT INTO public.primljeni_podaci(id,from_id,to_id,vrsta,naziv,sadrzaj,expires_at) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000005','kml','a','x',now()+interval '7 days'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000003','kml','b','x',now()+interval '7 days'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000005','kml','c','x',now()-interval '1 day');
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
DO $$ DECLARE n int; BEGIN
 SELECT count(*) INTO n FROM public.poslano_status(ARRAY['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000009']::uuid[]);
 IF n <> 1 THEN RAISE EXCEPTION 'Očekivan samo moj neistekli red, dobijeno %', n; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.poslano_status(ARRAY['10000000-0000-0000-0000-000000000001']::uuid[]) s WHERE s='10000000-0000-0000-0000-000000000001') THEN RAISE EXCEPTION 'Moj red ne čeka'; END IF;
 IF EXISTS(SELECT 1 FROM public.poslano_status(NULL)) THEN RAISE EXCEPTION 'NULL vraća redove'; END IF;
END $$;
ROLLBACK;
DELETE FROM public.primljeni_podaci WHERE id::text LIKE '10000000-%';
SELECT 'poslano_status OK';
