\set ON_ERROR_STOP on
-- Pušta se nad bazom sa svim migracijama (sve-migracije.sh). Sve se vraća.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000a4') on conflict do nothing;
insert into public.korisnici(id, ime, odobren, is_admin) values ('00000000-0000-0000-0000-0000000000a1','v',true,false),('00000000-0000-0000-0000-0000000000a2','k',true,false),('00000000-0000-0000-0000-0000000000a4','a',true,true)
  on conflict (id) do update set odobren = excluded.odobren, is_admin = excluded.is_admin;
update public.korisnici set odobren = true, is_admin = (id = '00000000-0000-0000-0000-0000000000a4') where id::text like '%-0000000000a_';
insert into public.projekti(id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a1');
insert into public.projekt_clanovi(projekt_id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a2');
insert into public.vlake(korisnik_id, projekt_id, nm, br, kr, pts)
  select ('00000000-0000-0000-0000-0000000000' || k)::uuid, ('00000000-0000-0000-0000-0000000000' || p)::uuid, n, 1, 0, '[{"la":1,"lo":1},{"la":2,"lo":2}]'
  from (values ('a1','b1','T1'),('a2','b1','T2'),('a1','b2','T1')) x(k, p, n);
create function pg_temp.brisi(u text, p uuid, n int) returns text language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, true); perform set_config('request.jwt.claims', json_build_object('sub', u)::text, true);
  return public.admin_brise_projekat(p, n)::text;
exception when others then return sqlstate; end $$;
do $$
declare s text; a text := '00000000-0000-0000-0000-0000000000a4'; b1 uuid := '00000000-0000-0000-0000-0000000000b1';
begin
  s := pg_temp.brisi('00000000-0000-0000-0000-0000000000a2', b1, 2); if s <> '42501' then raise exception 'Nije admin, a obrisao: %', s; end if;
  s := pg_temp.brisi('00000000-0000-0000-0000-0000000000a1', b1, 2); if s <> '42501' then raise exception 'Vlasnik nije admin, a prošao: %', s; end if;
  s := pg_temp.brisi(a, b1, null); if s <> '22023' then raise exception 'Bez broja vlaka: %', s; end if;
  s := pg_temp.brisi(a, b1, 1); if s <> '{"promjena": 2}' then raise exception 'Broj se ne slaže, a: %', s; end if;
  if (select count(*) from public.vlake where projekt_id = b1) <> 2 then raise exception 'Odbijeno brisanje je diralo vlake'; end if;
  s := pg_temp.brisi(a, b1, 2); if s::jsonb <> '{"obrisan": true, "vlaka": 2}'::jsonb then raise exception 'Admin odbijen: %', s; end if;
  if exists (select 1 from public.projekti where id = b1) or exists (select 1 from public.vlake where projekt_id = b1) or exists (select 1 from public.projekt_clanovi where projekt_id = b1) then raise exception 'Ostalo iza projekta'; end if;
  if (select count(*) from public.vlake where projekt_id = '00000000-0000-0000-0000-0000000000b2') <> 1 then raise exception 'Dirnut drugi projekat'; end if;
  s := pg_temp.brisi(a, b1, 2); if s <> '{"nema": true}' then raise exception 'Ponovljen poziv: %', s; end if;
end $$;
rollback;
select 'OK admin_brise_projekat: samo admin, broj vlaka se provjerava, drugi projekat netaknut';
