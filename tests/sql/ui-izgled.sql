\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'codex_fixture' THEN RAISE EXCEPTION 'Samo testna baza codex_fixture'; END IF; END $$;
-- Oslanja se na stanje iz probni-pristup-238.sql: 003 odobren, 005 admin.
\ir ../../supabase/migrations/20261216_ui_izgled.sql
\ir ../../supabase/migrations/20261216_ui_izgled.sql
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
DO $$ BEGIN
 BEGIN PERFORM public.admin_set_ui_izgled('teren','{"v":1}'::jsonb);RAISE EXCEPTION 'Ne-admin upisao';EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Pristup odbijen%' THEN RAISE; END IF; END;
END $$;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000005';
DO $$ BEGIN
 PERFORM public.admin_set_ui_izgled('teren','{"v":1}'::jsonb);
 PERFORM public.admin_set_ui_izgled('teren','{"v":2}'::jsonb);
 IF (SELECT postavke->>'v' FROM public.ui_izgled WHERE profil='teren') <> '2' THEN RAISE EXCEPTION 'Nije ažurirano'; END IF;
 BEGIN PERFORM public.admin_set_ui_izgled('gost','{}'::jsonb);RAISE EXCEPTION 'Nepoznat profil prihvaćen';EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Nepoznat profil%' THEN RAISE; END IF; END;
 BEGIN PERFORM public.admin_set_ui_izgled('admin','[1]'::jsonb);RAISE EXCEPTION 'Niz prihvaćen';EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Neispravne%' THEN RAISE; END IF; END;
END $$;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ui_izgled WHERE profil='teren') THEN RAISE EXCEPTION 'Odobren korisnik ne čita'; END IF;
END $$;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000005';
DO $$ BEGIN
 PERFORM public.admin_set_ui_izgled('teren',NULL);
 IF EXISTS(SELECT 1 FROM public.ui_izgled WHERE profil='teren') THEN RAISE EXCEPTION 'Nije uklonjeno'; END IF;
END $$;
ROLLBACK;
SELECT 'ui_izgled OK';
