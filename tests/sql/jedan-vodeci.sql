\set ON_ERROR_STOP on
-- Pušta se nad bazom sa svim migracijama (sve-migracije.sh). Sve se vraća.
begin;
-- osnova-baze nema sve kolone koje čita izvještaj
set local client_min_messages = error;
alter table public.vlake add column if not exists odjel text, add column if not exists sumarija text, add column if not exists projektant_ime text;
alter table public.doz_area_markings add column if not exists area_ha numeric, add column if not exists is_visible boolean default true, add column if not exists created_by uuid, add column if not exists created_at timestamptz default now();
alter table public.doz_projects add column if not exists name text;
insert into auth.users(id) select ('00000000-0000-0000-0000-0000000000c' || n)::uuid from generate_series(1,5) n on conflict do nothing;
insert into public.korisnici(id, ime, prezime, sumarija, odobren, is_admin)
  select ('00000000-0000-0000-0000-0000000000c' || n)::uuid, i, 'X', s, true, a
  from (values (1,'Ana','Krupa',false),(2,'Edo','Krupa',false),(3,'Iva','Cazin',false),(4,'Adm','Krupa',true),(5,'Ter','ŠPD US ŠUME',false)) x(n,i,s,a)
  on conflict (id) do update set ime=excluded.ime, prezime='X', sumarija=excluded.sumarija, odobren=true, is_admin=excluded.is_admin;
update public.korisnici k set odobren=true, is_admin=(k.id='00000000-0000-0000-0000-0000000000c4'), je_vodeci=false,
  sumarija=(array['Krupa','Krupa','Cazin','Krupa','ŠPD US ŠUME'])[right(k.id::text,1)::int] where k.id::text like '%-0000000000c_';
insert into public.projekti(id, korisnik_id) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1'),('00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000c3');
insert into public.vlake(korisnik_id, projekt_id, nm, br, kr, pts)
  select ('00000000-0000-0000-0000-0000000000' || k)::uuid, ('00000000-0000-0000-0000-0000000000' || p)::uuid, n, 1, 0, '[{"la":44.9,"lo":16.1},{"la":44.901,"lo":16.1}]'
  from (values ('c1','d1','T1'),('c3','d3','T1')) x(k,p,n);
create function pg_temp.kao(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c'||n,true), set_config('request.jwt.claims',json_build_object('sub','00000000-0000-0000-0000-0000000000c'||n)::text,true); select $$;
create function pg_temp.vodeci(n int, da boolean) returns text language plpgsql as $$
begin perform public.admin_set_vodeci(('00000000-0000-0000-0000-0000000000c'||n)::uuid, da); return 'ok'; exception when others then return sqlerrm; end $$;
create function pg_temp.vidi(n int) returns text language plpgsql as $$
declare s text; begin perform pg_temp.kao(n);
  select coalesce(string_agg(distinct t.sumarija, ',' order by t.sumarija),'prazno') into s from public.ucinak_trend(current_date-7, current_date+1, 'week') t; return s;
exception when others then return 'odbijen'; end $$;
create function pg_temp.lista() returns text language sql as $$ select coalesce(string_agg(ime, ',' order by ime),'') from public.korisnici where je_vodeci and id::text like '%-0000000000c_' $$;
do $$
declare s text;
begin
  perform pg_temp.kao(1);
  s := pg_temp.vodeci(1, true); if s not like 'Pristup odbijen%' then raise exception 'Projektant je sebe postavio: %', s; end if;
  perform pg_temp.kao(4);
  if pg_temp.vodeci(1, true) <> 'ok' or pg_temp.vodeci(3, true) <> 'ok' then raise exception 'Admin ne može postaviti vodećeg'; end if;
  if pg_temp.lista() <> 'Ana,Iva' then raise exception 'Po jedan u dvije šumarije: %', pg_temp.lista(); end if;
  s := pg_temp.vodeci(5, true); if s not like 'Vodeći projektant mora%' then raise exception 'Terenski kao vodeći: %', s; end if;
  if pg_temp.vidi(1) <> 'Krupa' then raise exception 'Vodeći vidi: %', pg_temp.vidi(1); end if;
  if pg_temp.vidi(2) <> 'odbijen' or pg_temp.vidi(5) <> 'odbijen' then raise exception 'Projektant/teren vidi učinak'; end if;
  if pg_temp.vidi(4) not like '%Cazin%Krupa%' then raise exception 'Admin vidi: %', pg_temp.vidi(4); end if;
  -- novi vodeći zamjenjuje starog, i stari odmah gubi izvještaj
  if pg_temp.vodeci(2, true) <> 'ok' or pg_temp.lista() <> 'Edo,Iva' then raise exception 'Zamjena: %', pg_temp.lista(); end if;
  if pg_temp.vidi(1) <> 'odbijen' or pg_temp.vidi(2) <> 'Krupa' then raise exception 'Stari vodeći i dalje vidi'; end if;
  -- prelazak u drugu šumariju
  perform pg_temp.kao(4); perform public.admin_set_sumarija('00000000-0000-0000-0000-0000000000c3', 'Krupa');
  if pg_temp.lista() <> 'Edo' then raise exception 'Prelazak: %', pg_temp.lista(); end if;
  begin update public.korisnici set je_vodeci = true where id = '00000000-0000-0000-0000-0000000000c1'; raise exception 'Dva vodeća su prošla';
  exception when unique_violation then null; end;
end $$;
rollback;
select 'OK jedan vodeći po šumariji, učinak samo admin i vodeći';
