-- Prazni projekti se brišu sami: 14 dana bez ijedne vlake i bez ijedne izmjene podataka.
--
-- Slanje je RUČNO, pa server ne zna za vlake koje još stoje na telefonu. Zato:
--  * telefon sa neposlanim vlakama javi rad (projekt_rad) i time odgodi brisanje;
--  * obrisani projekat ide u arhivu, a projekt_rad ga vrati ako se takav telefon javi kasnije.
-- Postojeći projekti dobijaju zadnji_rad = trenutak pokretanja, dakle punih 14 dana.
-- Pokrenuti ručno u SQL Editoru.

alter table public.projekti add column if not exists created_at timestamptz not null default now();
alter table public.projekti add column if not exists zadnji_rad timestamptz not null default now();

create table if not exists public.projekti_arhiva (
  id uuid primary key,
  red jsonb not null,
  clanovi jsonb not null default '[]'::jsonb,
  obrisan_at timestamptz not null default now()
);
alter table public.projekti_arhiva enable row level security;   -- bez politika: samo funkcije ispod
revoke all on public.projekti_arhiva from anon, authenticated;

-- Izmjena podataka odjela je rad na projektu.
create or replace function public.projekti_zabiljezi_rad() returns trigger
language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - 'zadnji_rad') is distinct from (to_jsonb(old) - 'zadnji_rad') then new.zadnji_rad := now(); end if;
  return new;
end $$;
drop trigger if exists projekti_rad on public.projekti;
create trigger projekti_rad before update on public.projekti for each row execute function public.projekti_zabiljezi_rad();

-- Nova ili obrisana vlaka je rad; bez ovoga bi projekat iz kojeg je danas obrisana zadnja vlaka nestao odmah.
create or replace function public.vlake_zabiljezi_rad() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.projekti set zadnji_rad = now()
   where id = case when tg_op = 'DELETE' then old.projekt_id else new.projekt_id end
     and zadnji_rad < now() - interval '1 hour';
  return null;
end $$;
drop trigger if exists vlake_rad on public.vlake;
create trigger vlake_rad after insert or delete on public.vlake for each row execute function public.vlake_zabiljezi_rad();

-- Telefon ima vlake za ove projekte: odgodi brisanje, a već obrisan projekat vrati. Vraća broj vraćenih.
create or replace function public.projekt_rad(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare a public.projekti_arhiva; n integer := 0;
begin
  if auth.uid() is null or not public.je_odobren() then raise exception 'Nemate pristup'; end if;
  update projekti p set zadnji_rad = now()
   where p.id = any(p_ids[1:200]) and (p.korisnik_id = auth.uid()
     or exists (select 1 from projekt_clanovi c where c.projekt_id = p.id and c.korisnik_id = auth.uid()));
  for a in select * from projekti_arhiva x where x.id = any(p_ids[1:200])
      and (x.red->>'korisnik_id' = auth.uid()::text or exists (
        select 1 from jsonb_array_elements(x.clanovi) c where c->>'korisnik_id' = auth.uid()::text)) for update loop
    insert into projekti select * from jsonb_populate_record(null::projekti, a.red || jsonb_build_object('zadnji_rad', now())) on conflict do nothing;
    insert into projekt_clanovi select r.* from jsonb_array_elements(a.clanovi) c, jsonb_populate_record(null::projekt_clanovi, c) r on conflict do nothing;
    delete from projekti_arhiva where id = a.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Briše prazne projekte cijele firme; pozivaocu vraća samo NJEGOVE obrisane.
create or replace function public.obrisi_prazne_projekte() returns table (id uuid, odjel text)
language plpgsql security definer set search_path = public as $$
declare p public.projekti; granica timestamptz := now() - interval '14 days';
begin
  if auth.uid() is null or not public.je_odobren() then raise exception 'Nemate pristup'; end if;
  for p in select * from projekti x where x.created_at < granica and x.zadnji_rad < granica
      and not exists (select 1 from vlake v where v.projekt_id = x.id) for update skip locked loop
    insert into projekti_arhiva (id, red, clanovi) values (p.id, to_jsonb(p),
      coalesce((select jsonb_agg(to_jsonb(c)) from projekt_clanovi c where c.projekt_id = p.id), '[]'::jsonb))
      on conflict on constraint projekti_arhiva_pkey do update set red = excluded.red, clanovi = excluded.clanovi, obrisan_at = now();
    delete from projekt_clanovi c where c.projekt_id = p.id;
    delete from projekti x where x.id = p.id;
    if p.korisnik_id = auth.uid() then id := p.id; odjel := p.odjel::text; return next; end if;
  end loop;
end $$;

revoke all on function public.projekt_rad(uuid[]), public.obrisi_prazne_projekte() from public, anon;
grant execute on function public.projekt_rad(uuid[]), public.obrisi_prazne_projekte() to authenticated;
notify pgrst, 'reload schema';
