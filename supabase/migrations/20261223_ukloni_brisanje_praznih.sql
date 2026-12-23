-- Poništava 20261222_prazni_projekti.sql: projekti se više ne brišu sami poslije 14 dana.
-- Ako ta migracija nije pokretana, ova ne mijenja ništa. Pokrenuti ručno u SQL Editoru.

drop function if exists public.obrisi_prazne_projekte();
drop function if exists public.projekt_rad(uuid[]);
drop trigger if exists projekti_rad on public.projekti;
drop trigger if exists vlake_rad on public.vlake;
drop function if exists public.projekti_zabiljezi_rad();
drop function if exists public.vlake_zabiljezi_rad();

-- Već obrisani projekti se vraćaju. Arhiva se uklanja samo ako je sve vraćeno.
do $$
declare a record; c jsonb;
begin
  if to_regclass('public.projekti_arhiva') is null then return; end if;
  for a in select * from public.projekti_arhiva loop
    begin
      insert into public.projekti select * from jsonb_populate_record(null::public.projekti, a.red) on conflict do nothing;
      for c in select * from jsonb_array_elements(a.clanovi) loop
        begin
          insert into public.projekt_clanovi select * from jsonb_populate_record(null::public.projekt_clanovi, c) on conflict do nothing;
        exception when foreign_key_violation then null;   -- nalog člana u međuvremenu obrisan
        end;
      end loop;
      delete from public.projekti_arhiva where id = a.id;
    exception when others then raise warning 'Projekat % nije vraćen: %', a.id, sqlerrm;
    end;
  end loop;
  if not exists (select 1 from public.projekti_arhiva) then drop table public.projekti_arhiva; end if;
end $$;

alter table public.projekti drop column if exists zadnji_rad;
notify pgrst, 'reload schema';
