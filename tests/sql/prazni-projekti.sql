\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
-- Oslanja se na probni-pristup-238.sql: 003 odobren, 005 admin. Tabele u obliku koji postoji na serveru.
RESET ROLE;
DROP TABLE IF EXISTS public.projekt_clanovi, public.vlake, public.projekti CASCADE;
CREATE TABLE public.projekti(id uuid PRIMARY KEY, korisnik_id uuid, odjel text, gj text, povrsina double precision, datum text);
CREATE TABLE public.projekt_clanovi(projekt_id uuid REFERENCES public.projekti(id), korisnik_id uuid, added_by uuid, PRIMARY KEY(projekt_id,korisnik_id));
CREATE TABLE public.vlake(id serial PRIMARY KEY, projekt_id uuid REFERENCES public.projekti(id) ON DELETE CASCADE, korisnik_id uuid, nm text);
INSERT INTO public.projekti(id,korisnik_id,odjel) VALUES ('20000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000003','stari');
\ir ../../supabase/migrations/20261222_prazni_projekti.sql
\ir ../../supabase/migrations/20261222_prazni_projekti.sql
GRANT SELECT,INSERT,UPDATE,DELETE ON public.projekti,public.projekt_clanovi,public.vlake TO authenticated;
DO $$ BEGIN ASSERT (SELECT zadnji_rad > now()-interval '1 minute' FROM public.projekti WHERE odjel='stari'), 'Postojeći projekat mora dobiti punih 14 dana'; END $$;
INSERT INTO public.projekti(id,korisnik_id,odjel,created_at,zadnji_rad) SELECT ('20000000-0000-0000-0000-00000000000'||n)::uuid,
  CASE WHEN n=5 THEN '00000000-0000-0000-0000-000000000005' ELSE '00000000-0000-0000-0000-000000000003' END::uuid, 'o'||n, now()-c, now()-r
  FROM (VALUES (1,interval '20 days',interval '20 days'),(2,'20 days','20 days'),(3,'20 days','3 days'),(4,'5 days','5 days'),(5,'20 days','20 days')) v(n,c,r);
INSERT INTO public.projekt_clanovi VALUES ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000005',NULL);
ALTER TABLE public.vlake DISABLE TRIGGER vlake_rad;
INSERT INTO public.vlake(projekt_id,nm) VALUES ('20000000-0000-0000-0000-000000000002','T1');
ALTER TABLE public.vlake ENABLE TRIGGER vlake_rad;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
SET ROLE authenticated;
DO $$ DECLARE t text; BEGIN
  BEGIN PERFORM 1 FROM public.projekti_arhiva; RAISE EXCEPTION 'Arhiva ne smije biti čitljiva'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  SELECT string_agg(odjel,',') INTO t FROM public.obrisi_prazne_projekte();
  ASSERT t='o1', 'Samo moj prazan projekat stariji od 14 dana; dobijeno '||coalesce(t,'ništa');
END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT string_agg(odjel,',' ORDER BY odjel) FROM public.projekti)='o2,o3,o4,stari', 'Ostaju: sa vlakom, sa skorim radom, mlađi od 14 dana';
  ASSERT (SELECT count(*) FROM public.projekti_arhiva)=2;
END $$;
-- Nepoznat korisnik ne vraća tuđi; član (telefon sa neposlanom vlakom) vraća projekat i članstvo.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
DO $$ BEGIN ASSERT public.projekt_rad(ARRAY['20000000-0000-0000-0000-000000000005']::uuid[])=0, 'Tuđi projekat se ne vraća'; END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
DO $$ BEGIN ASSERT public.projekt_rad(ARRAY['20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002']::uuid[])=1; END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT zadnji_rad > now()-interval '1 minute' FROM public.projekti WHERE odjel='o1'), 'Vraćen projekat ne smije odmah opet biti kandidat';
  ASSERT EXISTS(SELECT 1 FROM public.projekt_clanovi WHERE projekt_id='20000000-0000-0000-0000-000000000001'), 'Članstvo se vraća';
  -- Brisanje zadnje vlake i izmjena podataka su rad.
  DELETE FROM public.vlake WHERE nm='T1';
  ASSERT (SELECT zadnji_rad > now()-interval '1 minute' FROM public.projekti WHERE odjel='o2');
  UPDATE public.projekti SET gj='Nova' WHERE odjel='o3';
  ASSERT (SELECT zadnji_rad > now()-interval '1 minute' FROM public.projekti WHERE odjel='o3');
  -- Brisanje projekta sa vlakama (cascade) i dalje prolazi.
  INSERT INTO public.vlake(projekt_id,nm) VALUES ('20000000-0000-0000-0000-000000000004','T1');
  DELETE FROM public.projekti WHERE odjel='o4';
END $$;
SELECT 'prazni_projekti OK';
