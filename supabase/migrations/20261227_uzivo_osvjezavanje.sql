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
