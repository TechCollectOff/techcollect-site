-- =========================================================
-- TechCollect : mise à jour 005 (administration et bannissement)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- 1. Rôle administrateur ----------
-- Ne peut être donné QUE depuis le SQL Editor (aucune colonne modifiable par l'app)
alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 👉 Ton compte devient administrateur (remplace « dash » si ton pseudo est différent)
update public.profiles set is_admin = true where lower(pseudo) = 'dash';

-- ---------- 2. Droits de l'administrateur ----------
drop policy if exists "admin : voir tous les appareils" on public.devices;
create policy "admin : voir tous les appareils" on public.devices
  for select to authenticated using (public.is_admin());
drop policy if exists "admin : supprimer un appareil" on public.devices;
create policy "admin : supprimer un appareil" on public.devices
  for delete to authenticated using (public.is_admin());

drop policy if exists "admin : voir les photos" on storage.objects;
create policy "admin : voir les photos" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and public.is_admin());
drop policy if exists "admin : supprimer les photos" on storage.objects;
create policy "admin : supprimer les photos" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and public.is_admin());

-- ---------- 3. Registre des bannissements ----------
-- Le compte banni est supprimé : on garde seulement son ancien identifiant,
-- l'empreinte de son mail (pas le mail lui-même) et le message de l'admin.
create table if not exists public.bans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  email_hash  text not null,
  pseudo      text,
  message     text not null check (char_length(message) between 1 and 1000),
  banned_by   uuid references auth.users(id) on delete set null,
  banned_at   timestamptz not null default now()
);
create index if not exists bans_user_idx on public.bans(user_id);
create index if not exists bans_email_idx on public.bans(email_hash);
alter table public.bans enable row level security;
drop policy if exists "bans : lecture admin" on public.bans;
create policy "bans : lecture admin" on public.bans for select to authenticated using (public.is_admin());

create or replace function public.email_fingerprint(email text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(lower(trim(email)), 'sha256'), 'hex');
$$;

-- ---------- 4. Bannir : efface le compte, sa collection, ses posts, likes, amis, messages ----------
-- (les photos sont effacées juste avant par l'app de l'admin, via le stockage)
create or replace function public.admin_ban(target uuid, reason text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_email text;
  v_pseudo text;
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if target = auth.uid() then raise exception 'tu ne peux pas te bannir toi-même'; end if;
  if exists (select 1 from public.profiles where id = target and is_admin) then
    raise exception 'impossible de bannir un administrateur';
  end if;
  if coalesce(trim(reason), '') = '' then raise exception 'le message de bannissement est obligatoire'; end if;

  select email into v_email from auth.users where id = target;
  if v_email is null then raise exception 'utilisateur introuvable'; end if;
  select pseudo into v_pseudo from public.profiles where id = target;

  insert into public.bans (user_id, email_hash, pseudo, message, banned_by)
  values (target, public.email_fingerprint(v_email), v_pseudo, trim(reason), auth.uid());

  -- Tout ce qui est lié au compte est supprimé en cascade :
  -- profil, appareils (et leurs historiques et likes reçus), likes donnés, amitiés, messages, connexions.
  delete from auth.users where id = target;
end; $$;
revoke execute on function public.admin_ban(uuid, text) from public, anon;
grant execute on function public.admin_ban(uuid, text) to authenticated;

-- ---------- 5. Message affiché à la personne bannie ----------
-- Interrogeable sans être connecté (le compte n'existe plus) :
-- par l'ancien identifiant mémorisé sur l'appareil, ou par le mail à la tentative de connexion.
-- Si la personne a recréé un compte après le bannissement, la recherche par mail ne la bloque plus.
create or replace function public.ban_notice(p_user uuid default null, p_email text default null)
returns table (message text, banned_at timestamptz)
language sql security definer set search_path = public, extensions stable as $$
  select b.message, b.banned_at from public.bans b
  where (p_user is not null and b.user_id = p_user)
     or (p_email is not null and b.email_hash = public.email_fingerprint(p_email)
         and not exists (select 1 from auth.users u where lower(u.email) = lower(trim(p_email)) and u.created_at > b.banned_at))
  order by b.banned_at desc limit 1;
$$;
grant execute on function public.ban_notice(uuid, text) to anon, authenticated;

-- ---------- 6. Statistiques pour le panneau admin ----------
create or replace function public.admin_users()
returns table (id uuid, pseudo text, is_admin boolean, created_at timestamptz, devices bigint, in_brocante bigint)
language sql security definer set search_path = public stable as $$
  select p.id, p.pseudo, p.is_admin, p.created_at,
         count(d.id), count(d.id) filter (where d.visibility = 'brocante')
  from public.profiles p left join public.devices d on d.user_id = p.id
  where public.is_admin()
  group by p.id order by p.created_at desc;
$$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
