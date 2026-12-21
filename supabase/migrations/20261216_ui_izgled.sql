-- v6.1.0: EDITOR izgleda — admin podešava gornju i donju traku (oblik dugmadi,
-- boje slova i podloge, providnost) posebno za svaki profil. Postavke važe za sve
-- korisnike tog profila; klijent ih kešira pa rade i bez interneta.
-- Pokrenuti ručno u Supabase SQL Editoru.
BEGIN;

CREATE TABLE IF NOT EXISTS public.ui_izgled(
  profil text PRIMARY KEY CHECK (profil IN ('admin','projektant','teren')),
  postavke jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.ui_izgled ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ui_izgled_citaj ON public.ui_izgled;
CREATE POLICY ui_izgled_citaj ON public.ui_izgled FOR SELECT TO authenticated USING (public.je_odobren());
REVOKE ALL ON public.ui_izgled FROM anon;
GRANT SELECT ON public.ui_izgled TO authenticated;

CREATE OR REPLACE FUNCTION public._je_admin_ui()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,auth AS $$
 SELECT EXISTS(SELECT 1 FROM public.korisnici a WHERE a.id=auth.uid() AND a.is_admin=true);
$$;
REVOKE ALL ON FUNCTION public._je_admin_ui() FROM PUBLIC;

-- NULL postavke = ukloni (profil se vraća na zadani izgled aplikacije).
CREATE OR REPLACE FUNCTION public.admin_set_ui_izgled(p_profil text, p_postavke jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
BEGIN
 IF NOT public._je_admin_ui() THEN RAISE EXCEPTION 'Pristup odbijen — samo admin'; END IF;
 IF p_profil IS NULL OR p_profil NOT IN ('admin','projektant','teren') THEN RAISE EXCEPTION 'Nepoznat profil: %', p_profil; END IF;
 IF p_postavke IS NULL THEN
   DELETE FROM public.ui_izgled WHERE profil=p_profil;
   RETURN false;
 END IF;
 IF jsonb_typeof(p_postavke) <> 'object' OR length(p_postavke::text) > 8000 THEN RAISE EXCEPTION 'Neispravne postavke'; END IF;
 INSERT INTO public.ui_izgled(profil,postavke,updated_at,updated_by) VALUES (p_profil,p_postavke,now(),auth.uid())
 ON CONFLICT (profil) DO UPDATE SET postavke=excluded.postavke, updated_at=now(), updated_by=auth.uid();
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_ui_izgled(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_ui_izgled(text,jsonb) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';
