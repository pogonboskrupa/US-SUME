\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
RESET ROLE;
DROP TABLE IF EXISTS public.projekt_clanovi, public.vlake, public.projekti CASCADE;
CREATE TABLE public.projekti(id uuid PRIMARY KEY, korisnik_id uuid, odjel text, gj text);
CREATE TABLE public.projekt_clanovi(projekt_id uuid REFERENCES public.projekti(id), korisnik_id uuid, PRIMARY KEY(projekt_id,korisnik_id));
CREATE TABLE public.vlake(id serial PRIMARY KEY, projekt_id uuid REFERENCES public.projekti(id) ON DELETE CASCADE, nm text);
INSERT INTO public.projekti VALUES ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','o1','G');
INSERT INTO public.projekt_clanovi VALUES ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000005');
-- Bez ranije migracije: ništa se ne mijenja.
\ir ../../supabase/migrations/20261223_ukloni_brisanje_praznih.sql
DO $$ BEGIN ASSERT (SELECT count(*) FROM public.projekti)=1; END $$;
-- Sa ranijom migracijom i već obrisanim projektom: projekat i članstvo se vraćaju.
\ir ../fixtures/prazni-projekti-20261222.sql
UPDATE public.projekti SET created_at=now()-interval '20 days';
ALTER TABLE public.projekti DISABLE TRIGGER projekti_rad;
UPDATE public.projekti SET zadnji_rad=now()-interval '20 days';
ALTER TABLE public.projekti ENABLE TRIGGER projekti_rad;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
SET ROLE authenticated;
SELECT * FROM public.obrisi_prazne_projekte();
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT count(*) FROM public.projekti)=0, 'Priprema: projekat mora biti u arhivi'; END $$;
\ir ../../supabase/migrations/20261223_ukloni_brisanje_praznih.sql
\ir ../../supabase/migrations/20261223_ukloni_brisanje_praznih.sql
DO $$ BEGIN
  ASSERT (SELECT odjel||gj FROM public.projekti)='o1G', 'Projekat se vraća';
  ASSERT (SELECT count(*) FROM public.projekt_clanovi)=1, 'Članstvo se vraća';
  ASSERT to_regclass('public.projekti_arhiva') IS NULL;
  ASSERT NOT EXISTS(SELECT 1 FROM pg_proc WHERE proname IN ('projekt_rad','obrisi_prazne_projekte','projekti_zabiljezi_rad','vlake_zabiljezi_rad'));
  ASSERT NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='projekti' AND column_name='zadnji_rad');
  INSERT INTO public.vlake(projekt_id,nm) SELECT id,'T1' FROM public.projekti;
END $$;
SELECT 'ukloni_brisanje_praznih OK';
