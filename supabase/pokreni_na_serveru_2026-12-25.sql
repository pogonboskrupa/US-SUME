-- ZA TVOJ SERVER, STANJE 25.12.2026: sve što fali, u jednom fajlu.
-- Supabase → SQL Editor → zalijepi cijeli fajl → Run. Ne briše podatke; ako nešto ne prođe, ništa se ne mijenja.
-- Poslije toga pokreni provjera_servera.sql.
begin;

-- ════ 20260911_codex_gps_idempotent ════
-- PRIPREMLJENO, nije izvršeno. Ne mijenja postojeće redove ni njihove ID-jeve.
-- SECURITY INVOKER: postojeći RLS ostaje mjerodavan; ne koristi service role.
create or replace function public.codex_save_gps_point(p jsonb)
returns void language plpgsql security invoker
set search_path = public, pg_temp as $$
declare
  u uuid := (p->>'user_id')::uuid;
  project uuid := (p->>'project_id')::uuid;
  t timestamptz := (p->>'recorded_at')::timestamptz;
  lat double precision := (p->>'latitude')::double precision;
  lon double precision := (p->>'longitude')::double precision;
begin
  if auth.uid() is null or u is distinct from auth.uid() or not public.je_odobren() then
    raise exception 'Pristup odbijen' using errcode = '42501';
  end if;
  if project is null or t is null or lat is null or lon is null or
     lat not between -90 and 90 or lon not between -180 and 180 then
    raise exception 'Neispravna GPS tačka' using errcode = '22023';
  end if;
  -- Isti trenutak/koordinate istog vlasnika u projektu su ista logička tačka.
  perform pg_advisory_xact_lock(hashtextextended(u::text || project::text ||
    extract(epoch from t)::text || lat::text || lon::text, 0));
  if not exists(select 1 from public.doz_track_points where user_id=u and
      project_id=project and recorded_at=t and latitude=lat and longitude=lon) then
    insert into public.doz_track_points(project_id,user_id,latitude,longitude,altitude,accuracy,speed,recorded_at)
    values(project,u,lat,lon,(p->>'altitude')::double precision,
      (p->>'accuracy')::double precision,(p->>'speed')::double precision,t);
  end if;
end $$;
revoke all on function public.codex_save_gps_point(jsonb) from public, anon;
grant execute on function public.codex_save_gps_point(jsonb) to authenticated;
notify pgrst, 'reload schema';

-- ════ 20261009_doz_atomic_delete ════
-- PRIPREMLJENO I TESTIRANO LOKALNO; nije izvršeno na produkciji.
-- Dendro Map 2.7.2: brisanje odjela i cijelog tima u jednoj transakciji.
-- Pozvati samo na izričit zahtjev kreatora/aktivnog managera. Nema promjene RLS-a.
CREATE OR REPLACE FUNCTION public.codex_delete_doz_project(pid uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  actor uuid := auth.uid();
  creator uuid;
  removed uuid;
BEGIN
  IF actor IS NULL OR NOT public.je_odobren() THEN
    RAISE EXCEPTION 'Prijava i aktivan pristup su potrebni' USING ERRCODE='42501';
  END IF;
  SELECT created_by INTO creator FROM public.doz_projects WHERE id=pid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Odjel nije dostupan; brisanje nije potvrđeno' USING ERRCODE='P0002';
  END IF;
  IF creator IS DISTINCT FROM actor AND NOT EXISTS(
    SELECT 1 FROM public.doz_project_members
    WHERE project_id=pid AND user_id=actor AND role='manager' AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Odjel može obrisati samo kreator ili aktivni manager' USING ERRCODE='42501';
  END IF;
  DELETE FROM public.doz_track_points WHERE project_id=pid;
  DELETE FROM public.doz_area_markings WHERE project_id=pid;
  DELETE FROM public.doz_project_members WHERE project_id=pid;
  DELETE FROM public.doz_projects WHERE id=pid RETURNING id INTO removed;
  IF removed IS NULL THEN
    RAISE EXCEPTION 'Brisanje odjela nije potvrđeno' USING ERRCODE='P0002';
  END IF;
  RETURN jsonb_build_object('deleted',true,'project_id',removed);
END $$;
REVOKE ALL ON FUNCTION public.codex_delete_doz_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.codex_delete_doz_project(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';

-- ════ 20261224_ucinak_iz_vlaka ════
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

-- ════ 20261225_izvjestaj_snimanja ════
-- ============================================================
-- IZVJEŠTAJ SNIMANJA VLAKA (v6.7.2) — Meni → Izvještaj snimanja.
--
-- Projektant na kraju dana jednim dodirom šalje zapis snimanja (GPS pozicije,
-- dodiri, vlake tog dana). Primalac se ne bira: ide svakom adminu, u isto
-- sanduče kao i ostala Pošta (primljeni_podaci). Projektant pri tome ne dobija
-- ime ni ID admina, niti mu može slati išta drugo.
-- Ponovo poslan isti dan zamjenjuje raniji koji admin još nije preuzeo.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru (poslije
-- 20261106_primljeni_podaci.sql). Bez nje se izvještaj šalje kao fajl (Viber).
-- ============================================================

create or replace function public.posalji_izvjestaj_snimanja(p_naziv text, p_sadrzaj text)
returns integer language plpgsql security definer
set search_path = public, auth as $$
declare v_n integer;
begin
  if auth.uid() is null or not public.je_odobren() then raise exception 'Nemaš pristup'; end if;
  if p_naziv is null or p_naziv not like 'Snimanje vlaka %' or char_length(p_naziv) > 120 then raise exception 'Neispravan naziv'; end if;
  if p_sadrzaj is null or char_length(p_sadrzaj) = 0 or char_length(p_sadrzaj) > 3000000 then
    raise exception 'Izvještaj je prazan ili prevelik (najviše 3 MB)'; end if;

  delete from public.primljeni_podaci where expires_at < now();
  delete from public.primljeni_podaci where from_id = auth.uid() and naziv = btrim(p_naziv);
  if (select count(*) from public.primljeni_podaci where from_id = auth.uid() and naziv like 'Snimanje vlaka %') >= 30 then
    raise exception 'Previše izvještaja čeka admina — pokušaj kasnije'; end if;

  insert into public.primljeni_podaci (from_id, to_id, sumarija, vrsta, naziv, sadrzaj)
  select auth.uid(), k.id, k.sumarija, 'kml', btrim(p_naziv), p_sadrzaj
    from public.korisnici k
   where coalesce(k.is_admin, false) and k.id <> auth.uid();
  get diagnostics v_n = row_count;
  return v_n;
end; $$;

revoke all on function public.posalji_izvjestaj_snimanja(text, text) from public;
grant execute on function public.posalji_izvjestaj_snimanja(text, text) to authenticated;

notify pgrst, 'reload schema';

-- ════ 20261226_server_zastita ════
-- ============================================================
-- SERVER: neprijavljen upit više ne vraća ništa, ni prazno
-- Pokrenuti u Supabase SQL Editoru (smije se pokrenuti više puta).
-- ------------------------------------------------------------
-- 1) Projekat koji "nestane": kad prijava na telefonu istekne, a signal je slab,
--    upit ode bez korisnika. Server je na to vraćao PRAZAN spisak bez greške, a
--    aplikacija ga je čitala kao "nemaš projekata" i prepisala sačuvane. Bez prava
--    čitanja za anon isti upit dobije grešku, pa i STARE verzije aplikacije ostave
--    ono što je na telefonu.
-- 2) Migracije su funkcijama oduzimale pravo samo od PUBLIC. Supabase ga posebno
--    daje i ulogama anon i authenticated, pa je pomoćna _tajna() (ključevi za
--    e-mail i Telegram) ostala dostupna svakome ko ima javni ključ aplikacije.
-- 3) Fiksan search_path za funkcije na kojima počiva RLS.
-- 4) Indeksi po kojima RLS i brisanje projekta traže redove.
-- ============================================================

-- 1) Tabele: bez prijave ništa
do $$
declare t record;
begin
  for t in select c.oid::regclass as ime from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r','p','v','m')
             and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') loop
    execute format('revoke all on %s from anon', t.ime);
  end loop;
end $$;

-- 2) Funkcije: neprijavljen smije samo ono što prethodi prijavi
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ime, p.proname as nm, has_function_privilege('authenticated', p.oid, 'execute') as prijavljen
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    if f.nm in ('get_login_email', 'ime_zauzeto') then continue; end if;
    -- Pravo koje je prijavljeni imao preko PUBLIC mora ostati kad se PUBLIC ukine.
    if f.prijavljen and f.nm not like '\_%' then execute format('grant execute on function %s to authenticated', f.ime); end if;
    execute format('revoke execute on function %s from public, anon', f.ime);
    -- Pomoćne (_ime) zovu samo druge funkcije, koje rade kao vlasnik baze.
    if f.nm like '\_%' then execute format('revoke execute on function %s from authenticated', f.ime); end if;
  end loop;
end $$;

-- Isto pravilo za sve što se napravi ubuduće
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- 3) search_path
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ime from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef
             and p.proname in ('je_admin','je_spd','je_clan_projekta','je_doz_clan','moja_sumarija','get_login_email')
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%') loop
    execute format('alter function %s set search_path = public, auth', f.ime);
  end loop;
end $$;

-- 4) Indeksi (samo ako nijedan postojeći ne počinje tom kolonom)
do $$
declare x record;
begin
  for x in select * from (values
      ('vlake','projekt_id'), ('projekti','korisnik_id'), ('projekt_clanovi','korisnik_id'), ('loc_fotos','korisnik_id'),
      ('doz_projects','created_by'), ('doz_project_members','user_id'), ('doz_area_markings','project_id'), ('doz_track_points','project_id')) v(t, k) loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = x.t and column_name = x.k)
       and not exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
                       where i.indrelid = format('public.%I', x.t)::regclass and a.attname = x.k) then
      execute format('create index %I on public.%I (%I)', x.t || '_' || x.k || '_idx', x.t, x.k);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ════ 20261227_uzivo_osvjezavanje ════
-- Vlake, članovi projekta i doznaka kolega stižu uživo (ranije tek pri ponovnom otvaranju).
-- Ko šta vidi i dalje određuje RLS. Smije se pokrenuti više puta.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['vlake', 'projekt_clanovi', 'doz_area_markings', 'doz_track_points', 'loc_fotos', 'primljeni_podaci'] loop
    if to_regclass('public.' || t) is not null
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      -- Tabela bez primarnog ključa u objavi odbija brisanje i izmjenu redova.
      if not exists (select 1 from pg_index where indrelid = ('public.' || t)::regclass and indisprimary) then
        execute format('alter table public.%I replica identity full', t);
      end if;
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
