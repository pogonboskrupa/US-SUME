-- ============================================================
-- ADMIN BRIŠE PROJEKAT (v6.8.3) — Upravljanje projektima.
--
-- Do sada je projekat mogao obrisati samo onaj ko ga je napravio. Admin sada
-- može obrisati bilo koji. Vlake na projektu se brišu zajedno s njim, trajno.
-- p_vlaka je broj vlaka koji je admin vidio kad je potvrdio: ako je u
-- međuvremenu stigla nova, ništa se ne briše i vraća se {"promjena": n}.
-- Projekat kojeg više nema vraća {"nema": true}, pa je ponovljen poziv
-- (izgubljen odgovor na slabom signalu) bezopasan.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru.
-- ============================================================

create or replace function public.admin_brise_projekat(p_id uuid, p_vlaka integer)
returns jsonb language plpgsql security definer
set search_path = public, auth as $$
declare n integer;
begin
  if auth.uid() is null or not public.je_admin() then
    raise exception 'Projekat drugog korisnika briše samo admin' using errcode = '42501'; end if;
  if p_id is null or p_vlaka is null then
    raise exception 'Nedostaje projekat ili broj vlaka' using errcode = '22023'; end if;

  -- Zaključan red: dok se briše, niko ne može dodati vlaku u ovaj projekat.
  perform 1 from public.projekti where id = p_id for update;
  if not found then return jsonb_build_object('nema', true); end if;
  select count(*) into n from public.vlake where projekt_id = p_id;
  if n <> p_vlaka then return jsonb_build_object('promjena', n); end if;

  delete from public.projekt_clanovi where projekt_id = p_id;
  delete from public.vlake where projekt_id = p_id;
  delete from public.projekti where id = p_id;
  return jsonb_build_object('obrisan', true, 'vlaka', n);
end $$;

revoke all on function public.admin_brise_projekat(uuid, integer) from public, anon;
grant execute on function public.admin_brise_projekat(uuid, integer) to authenticated;

notify pgrst, 'reload schema';
