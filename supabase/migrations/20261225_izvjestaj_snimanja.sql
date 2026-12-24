-- ============================================================
-- IZVJEŠTAJ SNIMANJA VLAKA (v6.7.2) — Meni → Izvještaj snimanja.
--
-- Projektant na kraju dana jednim dodirom šalje zapis snimanja (GPS pozicije,
-- dodiri, vlake tog dana). Primalac se ne bira: ide svakom adminu, u isto
-- sanduče kao i ostala Pošta (primljeni_podaci). Projektant pri tome ne dobija
-- ime ni ID admina, niti mu može slati išta drugo.
-- Ponovo poslan isti dan zamjenjuje raniji koji admin još nije preuzeo.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru (poslije
-- 20261106_primljeni_podaci.sql). Bez nje se izvještaj šalje kao fajl (Viber).
-- ============================================================

create or replace function public.posalji_izvjestaj_snimanja(p_naziv text, p_sadrzaj text)
returns integer language plpgsql security definer
set search_path = public, auth as $$
declare v_n integer;
begin
  if auth.uid() is null or not public.je_odobren() then raise exception 'Nemaš pristup'; end if;
  if p_naziv is null or p_naziv not like 'Snimanje vlaka %' or char_length(p_naziv) > 120 then raise exception 'Neispravan naziv'; end if;
  if p_sadrzaj is null or char_length(p_sadrzaj) = 0 or char_length(p_sadrzaj) > 3000000 then
    raise exception 'Izvještaj je prazan ili prevelik (najviše 3 MB)'; end if;

  delete from public.primljeni_podaci where expires_at < now();
  delete from public.primljeni_podaci where from_id = auth.uid() and naziv = btrim(p_naziv);
  if (select count(*) from public.primljeni_podaci where from_id = auth.uid() and naziv like 'Snimanje vlaka %') >= 30 then
    raise exception 'Previše izvještaja čeka admina — pokušaj kasnije'; end if;

  insert into public.primljeni_podaci (from_id, to_id, sumarija, vrsta, naziv, sadrzaj)
  select auth.uid(), k.id, k.sumarija, 'kml', btrim(p_naziv), p_sadrzaj
    from public.korisnici k
   where coalesce(k.is_admin, false) and k.id <> auth.uid();
  get diagnostics v_n = row_count;
  return v_n;
end; $$;

revoke all on function public.posalji_izvjestaj_snimanja(text, text) from public;
grant execute on function public.posalji_izvjestaj_snimanja(text, text) to authenticated;

notify pgrst, 'reload schema';
