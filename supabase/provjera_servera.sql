-- ============================================================
-- PROVJERA SERVERA: ništa ne mijenja, samo čita.
-- Supabase → SQL Editor → zalijepi cijeli fajl → Run.
-- Crveno (FALI/LOŠE) je na vrhu, sa nazivom migracije koju treba pokrenuti.
-- Rezultat ne sadrži lične podatke, smije se poslati.
-- ============================================================
with
ocekivane(ime, otisak, migracija) as (values
-- <funkcije>
  ('_je_admin_rm','2142c37fd2a5fe81e847db59485d4b9e','20261124_radno_mjesto'),
  ('_je_admin_ui','2142c37fd2a5fe81e847db59485d4b9e','20261216_ui_izgled'),
  ('_posalji_obavjestenje','60670b07e8631cd0e96fed33c10db925','20260729_obavjestenja'),
  ('_pripadnost_ispravna','63b0590528bd16af0a1bc6f01495a3d7','20261123_pripadnost_sumarija'),
  ('_radno_mjesto_ispravno','142e68b47d9afb70e8454b3d56667891','20261124_radno_mjesto'),
  ('_tajna','e8e19e9c5c0cbeedfeda5524b45c7cd0','20260729_obavjestenja'),
  ('admin_brise_projekat','47ad81766e4cf665561e9fa2bdf57d57','20261229_admin_brise_projekat'),
  ('admin_delete_user','d7b65ca60fcebc22511c35edfd0e815e','20261013_admin_delete_user_fk'),
  ('admin_get_all_users','45c0734c3fb424671cdc2b78ce3b5122','20261005_probni_pristup_7_dana'),
  ('admin_get_user_activity','bf925d3037bd66adc6e8d414d9489b98','20261108_verzija_aplikacije'),
  ('admin_gj_dodaj','73058e477ca30d08ad56084a46ef403d','20261120_gospodarske_jedinice'),
  ('admin_gj_obrisi','cd1c8c566e44afb2b236ab758ca1c3dc','20261120_gospodarske_jedinice'),
  ('admin_grupa_obrisi','269e77598d9e06fc4773f5d9e0fcfbe6','20261115_grupe_kolega'),
  ('admin_grupa_spremi','9ed51c8dfe25479a5085a41d5581cd82','20261115_grupe_kolega'),
  ('admin_grupe_lista','2f121331f0b9100e204225504fdefd4d','20261115_grupe_kolega'),
  ('admin_korisnik_dijeljenje','d4dd071e2faee727f0a12205937cdd76','20261119_admin_korisnik_dijeljenje'),
  ('admin_posalji_azuriranje','964d04aa323161426b3487629ac092f3','20261122_obavijest_azuriranje_bez_regexa'),
  ('admin_pripadnost_lista','3bff4480bec9508699853440f7b188e7','20261123_pripadnost_sumarija'),
  ('admin_projekti_pregled','5fd7c013f24d459ff7aec41f5c6363f2','20260703_admin_detaljna_statistika'),
  ('admin_promijeni_ime','e52c1d6dafdb936bc9d20749a01a0fa0','20261118_admin_promijeni_ime'),
  ('admin_radna_mjesta_lista','fc6944a6b22ac9314edea3537c7215bd','20261124_radno_mjesto'),
  ('admin_radno_mjesto_dodaj','cd026fbe9fe6a1dfeff799d78acb3d1c','20261124_radno_mjesto'),
  ('admin_radno_mjesto_skloni','121a5fa43b6cc966e0dd2bd64059340f','20261124_radno_mjesto'),
  ('admin_reset_karta_katalog','d6a92cb8b2c16c2de6c7b7207a1071f9','20261101_karte_katalog_admin'),
  ('admin_reset_pin','6796d9b9c96ce34e76c7e91cc3f14eed','20260729_obavjestenja'),
  ('admin_set_approved','521bd179502271d74ebe7c405f6d7366','20260730_isticanje_registracije'),
  ('admin_set_karta_katalog','7b6e5a17dbf92519d745d32a60e4789a','20261101_karte_katalog_admin'),
  ('admin_set_pripadnost','337fa9e5754ade5ebe464dd70c49acf9','20261123_pripadnost_sumarija'),
  ('admin_set_radno_mjesto','aac18c2454b72ffd56b9653f240f4f2b','20261124_radno_mjesto'),
  ('admin_set_sentinel2_kljucevi','fb8575c78e23f458447fa8e6467da590','20260910_sentinel2_kljucevi'),
  ('admin_set_sumarija','34af28aba53d906a1e1d4ef009ae5c9a','20260607_admin_set_sumarija'),
  ('admin_set_ui_izgled','44757417e7207f139f9bfe9ec06508fc','20261216_ui_izgled'),
  ('admin_set_vodeci','69bd5e0d7de2e507a367fe9ae89c5e2a','20261230_jedan_vodeci'),
  ('admin_stats','a0b07b7297c98ef3f443ea670ffb1875','20260703_admin_detaljna_statistika'),
  ('admin_test_notifikacija','b6995eccec404cd059c670598ff1ed3e','20260729_obavjestenja'),
  ('admin_zadane_lista','3d2cb293c517cbda8befcca8b75b6835','20261116_zadane_kolege'),
  ('admin_zadane_spremi','08b287e3349bc125b85822d16c08fc9a','20261117_zadane_dvosmjerno'),
  ('app_record_activity','068b5647ce767aa07eea466bc8c08b6b','20261009_app_user_activity'),
  ('app_record_activity_for_user','e1c660aa818e33cec3442e4576c373d1','20261009_app_user_activity'),
  ('app_record_activity_ver','b3d036971b08b98e1b9e1bf68781e285','20261108_verzija_aplikacije'),
  ('check_own_pending_expiry','cb46d65eb4332b4b61b97da064632866','20261005_probni_pristup_7_dana'),
  ('codex_delete_doz_project','ccf2f93a5152ec223b1ce8bf6acbf822','20261009_doz_atomic_delete'),
  ('codex_save_gps_point','11b2279efb4aafdf86bb4fe66a7dc70a','20260911_codex_gps_idempotent'),
  ('create_share_code','b61fbe1ee7d4b2fa10d17640613e7a6c','20260727_pristup_odobrenje'),
  ('get_login_email','37b57d1741862f6841e72acc6a271565','20261231_prijava_i_opozvani'),
  ('ime_zauzeto','f8cf678bb3716577ba13f85340489a6d','20260728_pristup_dovrsetak'),
  ('internal_expire_stale_registrations','93eda3f47fbfe3538729045b170e30d0','20261005_probni_pristup_7_dana'),
  ('izvjestaj_aktivnost','b57c7c9939d8a13ea2d36c3adeadd0f2','20261224_ucinak_iz_vlaka'),
  ('je_admin','c6180bfd9076ff2ef9cfe09eff2f5a4b','20260713_dijeljenje_popravka'),
  ('je_clan_projekta','bfaafe498980b05e6c6099614f2c1730','20260713_dijeljenje_popravka'),
  ('je_doz_clan','06350cbc6a5bf8babc1845cbf21546b8','20260713_dijeljenje_popravka'),
  ('je_odobren','00ca639e9a743ab027ddb148e9e4be5a','20261005_probni_pristup_7_dana'),
  ('je_spd','f4e06b0f1a1b51d7867c3a55232f05ad','20260713_dijeljenje_popravka'),
  ('je_vodeci','da17ccc1789f8a431d18351492e56a90','20260727_pristup_odobrenje'),
  ('kolege_iz_grupa','76d133ae769aa477c3d515152110f43a','20261116_zadane_kolege'),
  ('kontakt_poziv_napravi','8947a4d49325ccb0e56ff808d91fda69','20261114_kontakt_poziv_vise'),
  ('kontakt_poziv_prihvati','2c2e344073307ef3e8da963095a5936b','20261114_kontakt_poziv_vise'),
  ('kontakt_ukloni','54dc165abc34aa355170aa5f87983f3e','20261112_kontakti'),
  ('kontakti_moji','f4228faace8f6801bcab0cdb599495a3','20261112_kontakti'),
  ('korisnici_probni_rok_zastita','1945fe23f40157c5dcd5a8ddd864170d','20261005_probni_pristup_7_dana'),
  ('korisnici_zastita','d78716578b8e3386779b25ca5dc56aeb','20260727_pristup_odobrenje'),
  ('moja_sumarija','558d7ef18508f9099c7a9c8fc586e12c','20260713_dijeljenje_popravka'),
  ('notify_new_registration_trigger','1b5accd68ed8a5bc21bf334b2cfdb0f4','20260729_obavjestenja'),
  ('posalji_izvjestaj_snimanja','228d33981476498f69331a6e735248bc','20261225_izvjestaj_snimanja'),
  ('posalji_podatke','9dd6575e07bd7eeb6babfbca20c1c65b','20261116_zadane_kolege'),
  ('posalji_podatke_sifrom','8303b2915bc3cfeed5fd099977297e57','20261111_sifra_kratka'),
  ('posalji_podatke_svima','4df2308df752cc816c6ea0958de83288','20261113_admin_svima'),
  ('poslano_status','8563fb0036e36566fd845a1689810590','20261215_poslano_status'),
  ('postavi_svoje_radno_mjesto','25a3fbb0e7f4d1b89c0e69f1549a323c','20261124_radno_mjesto'),
  ('postavi_svoju_pripadnost','017718f9b7cc2949fe66203bd5d7d6e8','20261123_pripadnost_sumarija'),
  ('potvrdi_preuzimanje_sifrom','f18f5dcbc75a9d7b4752d9217909bc79','20261108_sifra_vise_preuzimanja'),
  ('predaj_projekat','23891ad99a412363748955cf9e3f3a99','20270101_predaj_projekat'),
  ('preuzmi_podatke_sifrom','5ef959a327040803e04561ef48f151ae','20261108_sifra_vise_preuzimanja'),
  ('promijeni_svoje_ime','64ee78a2a469a1cb8e173859f1fa09bd','20261110_promjena_imena'),
  ('redeem_share_code','0103414cc0793227f64c32f77be4d23a','20260727_pristup_odobrenje'),
  ('ucinak_projektanata','ce8aa50d316a943958a38a29938790eb','20261224_ucinak_iz_vlaka'),
  ('ucinak_trend','80aa6b37f6790ba326c16b14e80a1907','20261230_jedan_vodeci'),
  ('uredi_vlaku_projekta','210417fdd51c144e5cf5320d13689337','20261228_uredi_vlaku_projekta'),
  ('vlaka_len_m','477826ff9408e43385511099a1166530','20260703_admin_detaljna_statistika'),
  ('vlake_bump','dda46092d9183cf240cf775007c71bdb','20260619_vlake_updated_at_trigger'),
  ('vodeci_doznaka_pregled','9f38fcbf6875f6493b353a25949b14d8','20260727_pristup_odobrenje'),
  ('vodeci_prestaje_prelaskom','9d8d0408e3f1ecdfe1cba8f952790a94','20261230_jedan_vodeci'),
  ('vodeci_projekti_pregled','ef1e0d38b5c6cc3ed085a5b9620b8531','20260727_pristup_odobrenje')
-- </funkcije>
),
fn as (
  select p.proname as ime, md5(regexp_replace(string_agg(p.prosrc, '' order by p.oid::regprocedure::text), '\s+', '', 'g')) as otisak
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' group by 1
),
tab as (
  select c.oid, c.relname as ime, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
broj(ime, n) as (
  select ime, (xpath('/row/c/text()', query_to_xml(format('select count(*) c from public.%I', ime), false, true, '')))[1]::text::bigint from tab
),
nalaz(red, stanje, sta, detalj) as (
  select 1, 'FALI', 'Migracija ' || o.migracija, 'nema: ' || string_agg(o.ime, ', ' order by o.ime)
    from ocekivane o left join fn on fn.ime = o.ime where fn.ime is null group by o.migracija
  union all
  select 1, 'FALI', 'Migracija ' || o.migracija, 'na serveru je druga (starija) verzija: ' || string_agg(o.ime, ', ' order by o.ime)
    from ocekivane o join fn on fn.ime = o.ime where fn.otisak <> o.otisak
      and o.ime <> 'admin_set_sumarija'   -- dvije istovjetne verzije iz istog dana, obje su ispravne
    group by o.migracija
  union all
  select 1, 'FALI', 'Migracija ' || m, 'nema tabele/kolone ' || t || coalesce('.' || k, '')
    from (values ('vlake','lager_pt','20260709_vlake_catchup_missing_columns'), ('vlake','rev','20260619_vlake_updated_at_trigger'), ('vlake','na_putu','20260719_vlake_na_putu'),
      ('vlake','projektant_ime','20260709_vlake_projektant_ime'), ('vlake','created_at','20261224_ucinak_iz_vlaka'), ('korisnici','odobren','20260701_odobrenje_i_reset'),
      ('korisnici','probni_do','20261005_probni_pristup_7_dana'), ('korisnici','pripadnost','20261123_pripadnost_sumarija'), ('korisnici','radno_mjesto','20261124_radno_mjesto'),
      ('app_user_activity','app_version','20261108_verzija_aplikacije'), ('karte_katalog',null,'20261101_karte_katalog_admin'), ('primljeni_podaci',null,'20261106_primljeni_podaci'),
      ('podaci_sifre',null,'20261107_primljeni_sifrom'), ('kontakti',null,'20261112_kontakti'), ('kolege_grupe',null,'20261115_grupe_kolega'), ('kolege_zadane',null,'20261116_zadane_kolege'),
      ('gospodarske_jedinice',null,'20261120_gospodarske_jedinice'), ('radna_mjesta',null,'20261124_radno_mjesto'), ('ui_izgled',null,'20261216_ui_izgled')) x(t, k, m)
    where not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = x.t and (x.k is null or c.column_name = x.k))
  union all
  select 2, 'LOŠE', 'Admin nalog ima početni PIN', 'PIN je bio objavljen u javnom repozitoriju: promijeni ga odmah'
    where exists (select 1 from auth.users where encrypted_password is not null and email = 'admin.uss@tvlake.ba'
      and encrypted_password = extensions.crypt('25' || '01' || '00', encrypted_password))
  union all
  select 2, 'LOŠE', 'Neprijavljen smije zvati ' || p.oid::regprocedure::text, 'pokreni 20261226_server_zastita'
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.proname not in ('get_login_email', 'ime_zauzeto') and has_function_privilege('anon', p.oid, 'execute')
      and p.prorettype <> 'trigger'::regtype and p.proname like '\_%'
  union all
  select 2, 'LOŠE', 'Neprijavljen upit na tabele', count(*) || ' tabela vraća prazno umjesto greške: pokreni 20261226_server_zastita'
    from tab where has_table_privilege('anon', oid, 'select') having count(*) > 0
  union all
  select 2, 'LOŠE', 'Tabela ' || ime || ' nema zaštitu redova (RLS)', 'svako prijavljen vidi sve redove' from tab where not rls
  union all
  select 2, 'LOŠE', 'Tabela ' || t.ime || ' nema pravilo zzz_odobren', 'neodobren nalog ima pristup: ponovo pokreni 20260728_pristup_dovrsetak'
    from tab t where t.ime in ('vlake','projekti','projekt_clanovi','doz_projects','doz_project_members','doz_area_markings','doz_track_points','dnevni_log','loc_fotos','odjeli','ref_karte')
      and not exists (select 1 from pg_policy p where p.polrelid = t.oid and p.polname = 'zzz_odobren')
  union all
  select 2, 'LOŠE', 'Na tabeli ' || t || ' nema okidača ' || o, 'ponovo pokreni ' || m
    from (values ('vlake','vlake_bump_trg','20260619_vlake_updated_at_trigger')) x(t, o, m)
    where not exists (select 1 from pg_trigger g where g.tgname = x.o and g.tgenabled <> 'D')
  union all
  select 2, 'LOŠE', 'Šumarija može imati više vodećih projektanata', 'pokreni 20261230_jedan_vodeci'
    where not exists (select 1 from pg_class where relname = 'korisnici_jedan_vodeci')
  union all
  select 2, 'LOŠE', 'Vlake nemaju jedinstven naziv po projektu', 'pokreni 20260619_vlake_unique_po_projektu'
    where not exists (select 1 from pg_class where relname = 'vlake_korisnik_projekt_nm_uniq')
  union all
  select 3, 'PAZI', 'Bez uživo osvježavanja: ' || string_agg(x.t, ', '), 'Dashboard → Database → Publications → supabase_realtime'
    from (values ('vlake'), ('projekt_clanovi'), ('doz_area_markings'), ('doz_track_points'), ('primljeni_podaci'), ('loc_fotos')) x(t)
    where current_database() <> 'sve_migracije' and exists (select 1 from tab where ime = x.t)
      and not exists (select 1 from pg_publication_tables p where p.pubname = 'supabase_realtime' and p.schemaname = 'public' and p.tablename = x.t)
    having count(*) > 0
  union all
  select 3, 'PAZI', 'Isti odjel napravljen više puta', count(*) || ' odjela; vlake se spajaju kroz „Uvezi vlake“ → Premjesti'
    from (select 1 from public.projekti group by korisnik_id, lower(trim(odjel)), lower(trim(coalesce(gj, ''))) having count(*) > 1) d having count(*) > 0
  union all
  select 3, 'PAZI', 'Baza je pri kraju besplatnog prostora', pg_size_pretty(pg_database_size(current_database())) || ' od 500 MB'
    where pg_database_size(current_database()) > 400 * 1024 * 1024::bigint
  union all
  select 8, 'INFO', 'Veličina baze', pg_size_pretty(pg_database_size(current_database()))
  union all
  select 8, 'INFO', 'Redova u tabelama', string_agg(ime || ' ' || n, ', ' order by n desc) from broj where n > 0 having count(*) > 0
  union all
  select 8, 'INFO', 'Najveće tabele', string_agg(ime || ' ' || pg_size_pretty(v), ', ' order by v desc) from (select ime, pg_total_relation_size(oid) v from tab order by 2 desc limit 5) z
  union all
  select 8, 'INFO', 'Aktivne prijave (refresh token)', count(*)::text from auth.refresh_tokens
)
select stanje, sta, detalj from (
  select red, stanje, sta, detalj from nalaz
  union all
  select 0, 'OK', 'Sve migracije i zaštita su u redu', '' where not exists (select 1 from nalaz where stanje in ('FALI', 'LOŠE'))
) x order by red, sta;
