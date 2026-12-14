-- ============================================================
-- STATUS ISPORUKE POSLANOG (v5.6.2) — Primljeni podaci → Poslano / razgovor.
--
-- Pošiljalac pita koji od NJEGOVIH poslanih redova još čeka u sandučiću.
-- Red nestaje sa servera tek kad ga primalac spremi lokalno (ili kad istekne
-- poslije 7 dana), pa "nije više na serveru, a mlađi je od 7 dana" = primljeno.
-- Vraća samo ID-jeve — nikad sadržaj, naziv ni primaoca — i samo za redove
-- čiji je from_id = auth.uid(). Najviše 200 ID-jeva po pozivu.
--
-- Idempotentna. Pokreće se RUČNO u Supabase SQL Editoru (poslije
-- 20261106_primljeni_podaci.sql). Bez nje aplikacija samo piše "poslano".
-- ============================================================

create or replace function public.poslano_status(p_ids uuid[])
returns setof uuid
language sql stable security definer
set search_path = public, auth as $$
  select p.id
  from public.primljeni_podaci p
  where public.je_odobren()
    and auth.uid() is not null
    and p.from_id = auth.uid()
    and p.expires_at > now()
    and p.id = any (coalesce(p_ids[1:200], '{}'::uuid[]))
$$;

revoke all on function public.poslano_status(uuid[]) from public;
grant execute on function public.poslano_status(uuid[]) to authenticated;

notify pgrst, 'reload schema';
