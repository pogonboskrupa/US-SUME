-- v7.3.1: prijava bez obzira na slova i kvačice; opozvan nalog vidi samo sebe
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) select ('0000000a-0000-4000-8000-00000000000'||n)::uuid,'z'||n||'@x' from generate_series(1,4) n;
insert into korisnici(id,ime,prezime,sumarija,login_email,odobren) values
 ('0000000a-0000-4000-8000-000000000001','Žarko','Ćehić','Bosanska Krupa','z1@x',true),
 ('0000000a-0000-4000-8000-000000000002','Esad','Šabić','Bosanska Krupa','z2@x',true),
 ('0000000a-0000-4000-8000-000000000003','Esad','Sabic','Bosanska Krupa','z3@x',true),
 ('0000000a-0000-4000-8000-000000000004','Opozvan','Nalog','Bosanska Krupa','z4@x',false);
update korisnici set odobren=false, prvo_odobren_at=now() where login_email='z4@x';
do $$ declare n int; begin
  assert get_login_email('Žarko','Ćehić')='z1@x' and get_login_email('žarko','ćehić')='z1@x' and get_login_email(' ZARKO ','cehic')='z1@x', 'slova i kvačice';
  assert get_login_email('Esad','Šabić')='z2@x' and get_login_email('esad','sabic')='z3@x' and get_login_email('ESAD','ŠABIĆ')='z2@x', 'dva slična imena';
  assert get_login_email('Esad','Sabić') is null and get_login_email('','') is null and get_login_email('Nema','Ga') is null, 'nejasno ili nepostojeće ne pogađa';
  perform set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000004',true); set local role authenticated;
  select count(*) into n from korisnici; reset role; assert n=1, 'opozvan vidi samo sebe, a vidi '||n;
  perform set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000001',true); set local role authenticated;
  select count(*) into n from korisnici; reset role; assert n>=4, 'odobren vidi kolege';
end $$;
rollback;
select 'OK prijava i opozvani';
