-- ============================================================
-- ISPRAVKA TUĐE VLAKE U SVOM PROJEKTU (v6.7.8) — Studio → Uredi.
--
-- Vlasnik projekta i admin smiju ispraviti trasu, naziv i lager vlake koju je
-- snimio kolega u tom projektu. Autor, projekat i šumarija se NE mijenjaju, pa
-- metri ostaju onome ko je vlaku snimio. Brisanje ostaje samo autoru.
-- p_rev je verzija koju je korisnik vidio: ako je autor u međuvremenu poslao
-- noviju, ništa se ne upisuje i vraća se {"konflikt": true}.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru. Bez nje izmjena
-- ostaje sačuvana u redu za slanje na telefonu.
-- ============================================================

create or replace function public.uredi_vlaku_projekta(p_id uuid, p_rev bigint, p jsonb)
returns jsonb language plpgsql security definer
set search_path = public, auth as $$
declare v_pid uuid; v_rev bigint; v_ts timestamptz;
begin
  if auth.uid() is null or not public.je_odobren() then
    raise exception 'Nemaš pristup' using errcode = '42501'; end if;
  select projekt_id into v_pid from public.vlake where id = p_id;
  if v_pid is null or not (public.je_admin() or exists (
      select 1 from public.projekti where id = v_pid and korisnik_id = auth.uid())) then
    raise exception 'Vlaku kolege mijenja samo vlasnik projekta ili admin' using errcode = '42501'; end if;
  if p_rev is null or jsonb_typeof(p->'pts') is distinct from 'array' or jsonb_array_length(p->'pts') < 2
     or coalesce(btrim(p->>'nm'), '') = '' or char_length(p->>'nm') > 60 then
    raise exception 'Neispravna vlaka' using errcode = '22023'; end if;

  update public.vlake set
    nm = btrim(p->>'nm'), br = (p->>'br')::int, kr = (p->>'kr')::int,
    strana = case when p ? 'strana' then p->>'strana' else strana end,
    lager = p->>'lager', lager_pt = nullif(p->'lager_pt', 'null'::jsonb),
    na_putu = coalesce((p->>'na_putu')::boolean, false), pts = p->'pts'
  where id = p_id and rev = p_rev
  returning rev, updated_at into v_rev, v_ts;
  if not found then return jsonb_build_object('konflikt', true); end if;
  return jsonb_build_object('id', p_id, 'rev', v_rev, 'updated_at', v_ts);
end $$;

revoke all on function public.uredi_vlaku_projekta(uuid, bigint, jsonb) from public, anon;
grant execute on function public.uredi_vlaku_projekta(uuid, bigint, jsonb) to authenticated;

notify pgrst, 'reload schema';
