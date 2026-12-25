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
