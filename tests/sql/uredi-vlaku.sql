\set ON_ERROR_STOP on
-- Pušta se nad bazom sa svim migracijama (sve-migracije.sh). Sve se vraća.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000a3'),('00000000-0000-0000-0000-0000000000a4') on conflict do nothing;
insert into public.korisnici(id, ime, odobren, is_admin) values ('00000000-0000-0000-0000-0000000000a1','v',true,false),('00000000-0000-0000-0000-0000000000a2','k',true,false),('00000000-0000-0000-0000-0000000000a3','c',true,false),('00000000-0000-0000-0000-0000000000a4','a',true,true)
  on conflict (id) do update set odobren = excluded.odobren, is_admin = excluded.is_admin;
update public.korisnici set odobren = true, is_admin = (id = '00000000-0000-0000-0000-0000000000a4') where id::text like '%-0000000000a_';
insert into public.projekti(id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1');
insert into public.projekt_clanovi(projekt_id, korisnik_id) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a3');
insert into public.vlake(id, korisnik_id, projekt_id, nm, br, kr, strana, pts) values ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000b1','T2',2,0,'L','[{"la":1,"lo":1},{"la":2,"lo":2},{"la":3,"lo":3}]');
create function pg_temp.probaj(u text, r bigint, p jsonb) returns text language plpgsql as $$
declare x jsonb; begin perform set_config('request.jwt.claim.sub', u, true); perform set_config('request.jwt.claims', json_build_object('sub', u)::text, true);
  x := public.uredi_vlaku_projekta('00000000-0000-0000-0000-0000000000c1', r, p); return coalesce(x->>'konflikt', 'ok');
exception when others then return sqlstate; end $$;
do $$
declare v public.vlake; r0 bigint; p jsonb := '{"nm":"T7","br":7,"kr":0,"lager":"L4","lager_pt":null,"na_putu":false,"pts":[{"la":1,"lo":1},{"la":2,"lo":2}],"korisnik_id":"00000000-0000-0000-0000-0000000000a1"}'; vl text := '00000000-0000-0000-0000-0000000000a1'; s text;
begin
  select rev into r0 from public.vlake where id = '00000000-0000-0000-0000-0000000000c1';
  s := pg_temp.probaj('00000000-0000-0000-0000-0000000000a3', r0, p); if s <> '42501' then raise exception 'Član je izmijenio tuđu vlaku: %', s; end if;
  s := pg_temp.probaj(vl, r0, p || '{"pts":[]}'); if s <> '22023' then raise exception 'Prazna trasa: %', s; end if;
  s := pg_temp.probaj(vl, r0, p); if s <> 'ok' then raise exception 'Vlasnik odbijen: %', s; end if;
  select * into v from public.vlake where id = '00000000-0000-0000-0000-0000000000c1';
  if v.nm <> 'T7' or v.korisnik_id <> '00000000-0000-0000-0000-0000000000a2' or v.strana <> 'L' or v.lager_pt is not null or jsonb_array_length(v.pts) <> 2 or v.rev <= r0 then raise exception 'Pogrešan upis: %', v; end if;
  s := pg_temp.probaj(vl, r0, p); if s <> 'true' then raise exception 'Stara verzija nije konflikt: %', s; end if;
  s := pg_temp.probaj('00000000-0000-0000-0000-0000000000a4', v.rev, p); if s <> 'ok' then raise exception 'Admin odbijen: %', s; end if;
  update public.korisnici set odobren = false where id = vl::uuid; s := pg_temp.probaj(vl, v.rev + 1, p); if s <> '42501' then raise exception 'Neodobren prošao: %', s; end if;
end $$;
rollback;
select 'OK uredi_vlaku_projekta: vlasnik i admin, autor ostaje, stara verzija se odbija';
