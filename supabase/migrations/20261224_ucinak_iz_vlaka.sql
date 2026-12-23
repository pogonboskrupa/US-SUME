-- ============================================================
-- Učinak projektanata (sedmični/mjesečni izvještaj): vlaka po STVARNOM danu snimanja.
-- ------------------------------------------------------------
-- Do sada je izvještaj čitao dnevni_log. Dnevnik od v1.9.6 ostaje na telefonu, pa nove vlake
-- uopšte nisu ulazile; a stari zapisi nose UKUPNU dužinu projekta tog dana, pa je zbir po danima
-- istu vlaku brojao više puta. Sad se računa iz tabele vlake: svaka tačka snimljena GPS-om nosi
-- vrijeme (t, sekunde), pa dužina ide u dan kad je snimljena. Nacrtana ili stara vlaka bez
-- vremena broji se jednom, u dan kad je nastala.
-- Pokrenuti ručno u Supabase SQL Editoru. Može se pokrenuti više puta.
-- ============================================================
-- Dan nastanka za nacrtane vlake; stari redovi ostaju prazni pa za njih vrijedi updated_at.
ALTER TABLE public.vlake ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.vlake ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE FUNCTION public.ucinak_projektanata(p_od DATE, p_do DATE)
RETURNS TABLE(datum DATE, vrsta TEXT, ime_prezime TEXT, sumarija TEXT, odjel TEXT, vrijednost DOUBLE PRECISION)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sum TEXT; v_admin BOOLEAN; v_vodeci BOOLEAN;
BEGIN
  IF NOT public.je_odobren() THEN RAISE EXCEPTION 'Pristup odbijen — nalog nije odobren'; END IF;
  SELECT k.sumarija, COALESCE(k.is_admin, FALSE), COALESCE(k.je_vodeci, FALSE)
    INTO v_sum, v_admin, v_vodeci FROM public.korisnici k WHERE k.id = auth.uid();
  IF NOT COALESCE(v_admin OR v_vodeci, FALSE) THEN
    RAISE EXCEPTION 'Pristup odbijen — samo vodeći projektant ili admin';
  END IF;

  RETURN QUERY
  WITH v AS MATERIALIZED (
    SELECT vl.id, COALESCE(k.sumarija, vl.sumarija) AS sum,
           COALESCE(NULLIF(TRIM(COALESCE(k.ime,'') || ' ' || COALESCE(k.prezime,'')), ''), NULLIF(TRIM(vl.projektant_ime), ''), '—') AS ime,
           COALESCE(NULLIF(TRIM(p.odjel), ''), NULLIF(TRIM(vl.odjel), '')) AS odj,
           (COALESCE(vl.created_at, vl.updated_at) AT TIME ZONE 'Europe/Sarajevo')::date AS nastala,
           CASE WHEN jsonb_typeof(to_jsonb(vl.pts)) = 'array' THEN to_jsonb(vl.pts) ELSE '[]'::jsonb END AS pts
      FROM public.vlake vl
      LEFT JOIN public.korisnici k ON k.id = vl.korisnik_id
      LEFT JOIN public.projekti p ON p.id = vl.projekt_id
     WHERE vl.updated_at >= p_od::timestamp - INTERVAL '1 day'   -- snimljena u periodu = i mijenjana od tada
       AND (v_admin OR k.sumarija = v_sum)
  ), t AS (
    -- 44.9 = geografska širina USK; na razmaku tačaka (metri) ravna mjera je tačna na centimetar
    SELECT v.id, e.la * 111195 AS y, e.lo * 111195 * cosd(44.9) AS x, CASE WHEN e.t ~ '^[12][0-9]{9}$' THEN e.t::bigint END AS t, e.n
      FROM v CROSS JOIN LATERAL ROWS FROM (jsonb_to_recordset(v.pts) AS (la double precision, lo double precision, t text)) WITH ORDINALITY AS e(la, lo, t, n)
     WHERE e.la IS NOT NULL AND e.lo IS NOT NULL
  ), s AS (
    SELECT t.id, t.t, sqrt(power(t.x - LAG(t.x) OVER w, 2) + power(t.y - LAG(t.y) OVER w, 2)) AS m
      FROM t WINDOW w AS (PARTITION BY t.id ORDER BY t.n)
  ), g AS (   -- po satu, pa tek onda datum: pretvaranje vremenske zone po tački je najskuplji dio
    SELECT s.id, s.t / 3600 AS h, SUM(s.m) AS m FROM s GROUP BY 1, 2
  ), d AS (
    SELECT g.id, (to_timestamp(g.h * 3600.0) AT TIME ZONE 'Europe/Sarajevo')::date AS dan, g.m FROM g
  ), u AS (   -- tačka bez vremena usred snimka (spoj kraka) ide u dan te vlake; vlaka bez ijednog vremena u dan nastanka
    SELECT d.id, COALESCE(d.dan, MIN(d.dan) OVER (PARTITION BY d.id)) AS dan, d.m FROM d
  )
  SELECT COALESCE(u.dan, v.nastala), 'vlaka'::TEXT, v.ime, v.sum, v.odj, SUM(u.m)::DOUBLE PRECISION
    FROM u JOIN v ON v.id = u.id
   WHERE COALESCE(u.dan, v.nastala) BETWEEN p_od AND p_do
   GROUP BY 1, 3, 4, 5 HAVING SUM(u.m) > 0

  UNION ALL
  SELECT (dam.created_at AT TIME ZONE 'Europe/Sarajevo')::date, 'doznaka'::TEXT,
         COALESCE(NULLIF(TRIM(COALESCE(k2.ime,'') || ' ' || COALESCE(k2.prezime,'')), ''), '—'),
         k2.sumarija, COALESCE(dp.name, '—'), SUM(dam.area_ha)::DOUBLE PRECISION
    FROM public.doz_area_markings dam
    LEFT JOIN public.korisnici k2 ON k2.id = dam.created_by
    LEFT JOIN public.doz_projects dp ON dp.id = dam.project_id
   WHERE (dam.created_at AT TIME ZONE 'Europe/Sarajevo')::date BETWEEN p_od AND p_do
     AND COALESCE(dam.is_visible, TRUE) AND COALESCE(dam.area_ha, 0) > 0
     AND (v_admin OR k2.sumarija = v_sum)
   GROUP BY 1, 3, 4, 5
  ORDER BY 1, 2, 3, 5;
END;
$$;
REVOKE ALL ON FUNCTION public.ucinak_projektanata(DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ucinak_projektanata(DATE, DATE) TO authenticated;

-- Stariji APK-ovi zovu staro ime: neka i oni dobiju tačne brojeve.
DROP FUNCTION IF EXISTS public.izvjestaj_aktivnost(DATE, DATE);
CREATE FUNCTION public.izvjestaj_aktivnost(p_od DATE, p_do DATE)
RETURNS TABLE(datum DATE, vrsta TEXT, ime_prezime TEXT, sumarija TEXT, odjel TEXT, vrijednost DOUBLE PRECISION)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT * FROM public.ucinak_projektanata(p_od, p_do) $$;
REVOKE ALL ON FUNCTION public.izvjestaj_aktivnost(DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.izvjestaj_aktivnost(DATE, DATE) TO authenticated;

NOTIFY pgrst, 'reload schema';
