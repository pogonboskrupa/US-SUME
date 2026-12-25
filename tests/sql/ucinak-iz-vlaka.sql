\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
-- Oslanja se na stanje iz ranijih testova: 003 odobren projektant, 005 admin.
ALTER TABLE public.vlake ADD COLUMN IF NOT EXISTS korisnik_id uuid, ADD COLUMN IF NOT EXISTS projektant_ime text, ADD COLUMN IF NOT EXISTS odjel text,
  ADD COLUMN IF NOT EXISTS sumarija text, ADD COLUMN IF NOT EXISTS pts jsonb, ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
CREATE TABLE IF NOT EXISTS public.doz_projects(id uuid PRIMARY KEY, created_by uuid, name text);
CREATE TABLE IF NOT EXISTS public.doz_area_markings(id serial PRIMARY KEY, project_id uuid, created_at timestamptz DEFAULT now(), created_by uuid, is_visible boolean DEFAULT true, area_ha numeric);
\ir ../../supabase/migrations/20261224_ucinak_iz_vlaka.sql
\ir ../../supabase/migrations/20261224_ucinak_iz_vlaka.sql
DELETE FROM public.vlake;
-- 1: snimana dva dana (11. 12. u 23:30 UTC je kod nas već 12. 12.), 100 m po danu; 2: nacrtana, bez vremena; 3: van perioda; 4: jedna tačka; 5: pokvaren zapis
INSERT INTO public.vlake(nm,korisnik_id,odjel,sumarija,pts,updated_at) VALUES
 ('T1','00000000-0000-0000-0000-000000000003','105','X',jsonb_build_array(
   jsonb_build_object('la',44.9,'lo',16.1),
   jsonb_build_object('la',44.9+100/111195.0,'lo',16.1,'t',extract(epoch from timestamptz '2026-12-10 10:00+01')::bigint),
   jsonb_build_object('la',44.9+200/111195.0,'lo',16.1,'t',extract(epoch from timestamptz '2026-12-11 23:30+00')::bigint)),'2026-12-12 09:00+01'),
 ('T2','00000000-0000-0000-0000-000000000003','105','X',jsonb_build_array(jsonb_build_object('la',44.9,'lo',16.1),jsonb_build_object('la',44.9+50/111195.0,'lo',16.1)),'2026-12-11 12:00+01'),
 ('T3','00000000-0000-0000-0000-000000000003','105','X',jsonb_build_array(jsonb_build_object('la',44.9,'lo',16.1),jsonb_build_object('la',45,'lo',16.1)),'2026-11-01 12:00+01'),
 ('T4','00000000-0000-0000-0000-000000000003','105','X','[{"la":44.9,"lo":16.1}]','2026-12-11 12:00+01'),
 ('T5','00000000-0000-0000-0000-000000000003','105','X','{"x":1}','2026-12-11 12:00+01'),
 ('T6','00000000-0000-0000-0000-000000000003','105','X','[{"la":44.9,"lo":16.1,"t":"x"},{"la":null,"lo":16.1}]','2026-12-11 12:00+01');
UPDATE public.vlake SET created_at=updated_at;
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000005';
DO $$ DECLARE r record; s text := ''; BEGIN
 FOR r IN SELECT * FROM public.ucinak_projektanata('2026-12-07','2026-12-13') WHERE vrsta='vlaka' LOOP s := s || r.datum || '=' || round(r.vrijednost) || ' '; END LOOP;
 IF s <> '2026-12-10=100 2026-12-11=50 2026-12-12=100 ' THEN RAISE EXCEPTION 'Pogrešan učinak: %', s; END IF;
 IF (SELECT count(*) FROM public.izvjestaj_aktivnost('2026-12-07','2026-12-13')) <> (SELECT count(*) FROM public.ucinak_projektanata('2026-12-07','2026-12-13')) THEN RAISE EXCEPTION 'Staro ime ne vraća isto'; END IF;
END $$;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
DO $$ BEGIN
 BEGIN PERFORM * FROM public.ucinak_projektanata('2026-12-07','2026-12-13'); EXCEPTION WHEN raise_exception THEN RETURN; END;
 RAISE EXCEPTION 'Projektant ne smije vidjeti učinak';
END $$;
ROLLBACK;
DELETE FROM public.vlake;
SELECT 'ucinak_projektanata OK';
