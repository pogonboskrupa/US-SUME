-- Neprijavljen dobija GREŠKU (ne prazno), prijavljen radi kao i prije, tajne ne vidi niko.
\set ON_ERROR_STOP on
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x'),('00000000-0000-0000-0000-0000000000a2','b@x');
insert into korisnici(id,ime,prezime,sumarija,login_email,odobren,prvo_odobren_at) values ('00000000-0000-0000-0000-0000000000a1','Ana','A','Bosanska Krupa','a@x',true,now()),('00000000-0000-0000-0000-0000000000a2','Beg','B','Bosanska Krupa','b@x',true,now());
insert into app_secrets(kljuc,vrijednost) values ('proba','tajna') on conflict do nothing;
set role anon;
do $$ declare t text; begin
  foreach t in array array['select * from projekti','select * from vlake','select * from doz_projects','select * from korisnici','select _tajna(''proba'')','select admin_get_all_users()','select _posalji_obavjestenje(null,''a'',''b'',''c'',true)'] loop
    begin execute t; raise exception 'neprijavljen je prošao: %', t; exception when insufficient_privilege then null; end;
  end loop;
  assert get_login_email('Ana','A') = 'a@x', 'prijava mora raditi';
  perform ime_zauzeto('Ana','A');
end $$;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
set role authenticated;
insert into projekti(id,korisnik_id,odjel) values ('00000000-0000-0000-0000-0000000000b1',auth.uid(),'105'),('00000000-0000-0000-0000-0000000000b2',auth.uid(),'105');
insert into vlake(korisnik_id,projekt_id,nm,pts) values (auth.uid(),'00000000-0000-0000-0000-0000000000b2','T1','[]');
do $$ begin
  assert (select count(*) from projekti) = 2;
  -- premještanje vlake u drugi vlastiti projekat, pa brisanje praznog ne dira premještenu
  update vlake set projekt_id = '00000000-0000-0000-0000-0000000000b1', nm = 'T2' where nm = 'T1';
  delete from projekti where id = '00000000-0000-0000-0000-0000000000b2';
  assert (select count(*) from vlake where nm = 'T2') = 1, 'premještena vlaka mora preživjeti';
  begin perform _tajna('proba'); raise exception 'prijavljen čita tajne'; exception when insufficient_privilege then null; end;
  perform je_odobren(), kontakti_moji();
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',false) \g /dev/null
do $$ declare n int; begin
  assert (select count(*) from vlake) = 0, 'tuđe vlake se ne vide';
  update vlake set nm = 'X'; get diagnostics n = row_count; assert n = 0;
end $$;
reset role;
delete from vlake; delete from projekti; delete from korisnici where login_email in ('a@x','b@x'); delete from auth.users where email in ('a@x','b@x'); delete from app_secrets where kljuc = 'proba';
