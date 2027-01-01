\set ON_ERROR_STOP on
-- Pušta se nad bazom sa svim migracijama (sve-migracije.sh). Sve se vraća.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000a3') on conflict do nothing;
insert into public.korisnici(id, ime, odobren, is_admin) values ('00000000-0000-0000-0000-0000000000a1','v',true,false),('00000000-0000-0000-0000-0000000000a2','k',true,false),('00000000-0000-0000-0000-0000000000a3','t',true,false)
  on conflict (id) do update set odobren = true, is_admin = false;
update public.korisnici set odobren = true, is_admin = false where id::text like '%-0000000000a_';
insert into public.projekti(id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1');
insert into public.projekt_clanovi(projekt_id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a2');
insert into public.vlake(korisnik_id, projekt_id, nm, br, kr, pts) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1','T1',1,0,'[{"la":1,"lo":1},{"la":2,"lo":2}]');
create function pg_temp.ko(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, true), set_config('request.jwt.claims', json_build_object('sub', u)::text, true); $$;
-- Zašto treba funkcija: direktnu promjenu vlasnika pravilo ne dozvoljava.
select pg_temp.ko('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
do $$ begin
  update public.projekti set korisnik_id = '00000000-0000-0000-0000-0000000000a2' where id = '00000000-0000-0000-0000-0000000000b1';
  raise exception 'direktna promjena vlasnika je prošla';
exception when insufficient_privilege then null; end $$;
reset role;
create function pg_temp.predaj(u text, n uuid) returns text language plpgsql as $$
begin perform pg_temp.ko(u); return public.predaj_projekat('00000000-0000-0000-0000-0000000000b1', n)::text; exception when others then return sqlstate; end $$;
do $$
declare s text; v text := '00000000-0000-0000-0000-0000000000a1'; k text := '00000000-0000-0000-0000-0000000000a2'; t text := '00000000-0000-0000-0000-0000000000a3';
begin
  s := pg_temp.predaj(k, k::uuid); if s <> '42501' then raise exception 'Član predao sebi tuđi projekat: %', s; end if;
  s := pg_temp.predaj(v, t::uuid); if s <> '22023' then raise exception 'Predano nekome ko nije član: %', s; end if;
  s := pg_temp.predaj(v, k::uuid); if s <> 'true' then raise exception 'Vlasnik odbijen: %', s; end if;
  s := pg_temp.predaj(v, k::uuid); if s <> 'true' then raise exception 'Ponovljen poziv (izgubljen odgovor) mora biti uspjeh: %', s; end if;
  perform pg_temp.ko(v);
  if (select korisnik_id::text from public.projekti where id = '00000000-0000-0000-0000-0000000000b1') is distinct from k then raise exception 'Vlasnik nije promijenjen'; end if;
  if not exists (select 1 from public.projekt_clanovi where korisnik_id = v::uuid) then raise exception 'Stari vlasnik nije član'; end if;
  if exists (select 1 from public.projekt_clanovi where korisnik_id = k::uuid) then raise exception 'Novi vlasnik je ostao i član'; end if;
  if (select count(*) from public.vlake where korisnik_id = v::uuid) <> 1 then raise exception 'Vlaka promijenila autora'; end if;
end $$;
rollback;
