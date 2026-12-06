-- =========================================================
-- TechCollect : mise à jour 007 (correctifs de l'audit de sécurité)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- FAILLE 1 (grave) : lecture des photos privées d'un autre utilisateur ----------
-- Un appareil pouvait pointer vers la photo de quelqu'un d'autre (photo_path libre) :
-- en le mettant en brocante, on obtenait le droit de lire cette photo, même au grenier.
-- Correctif : une fiche ne peut référencer qu'une photo de son propre dossier.
update public.devices set photo_path = null
  where photo_path is not null and photo_path not like user_id::text || '/%';
alter table public.devices drop constraint if exists devices_photo_owner_check;
alter table public.devices add constraint devices_photo_owner_check
  check (photo_path is null or (photo_path like user_id::text || '/%' and photo_path !~ '\.\.'));

-- ---------- FAILLE 2 (moyenne) : âge exact et rôle admin lisibles par les autres ----------
-- Toutes les colonnes de profiles étaient lisibles (dont birth_year et is_admin).
revoke select on public.profiles from anon, authenticated;
grant select (id, pseudo, public_key, created_at) on public.profiles to authenticated;

-- Son propre profil complet passe par une fonction dédiée
create or replace function public.my_profile()
returns table (pseudo text, is_admin boolean, birth_year int)
language sql security definer set search_path = public stable as $$
  select pseudo, is_admin, birth_year from public.profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- ---------- FAILLE 3 (moyenne) : fuite entre espaces d'âge par les likes ----------
-- La table des likes était lisible en entier : identifiants de mineurs visibles par des adultes.
drop policy if exists "likes : lecture" on public.likes;
create policy "likes : lecture sur appareils visibles" on public.likes
  for select to authenticated
  using (exists (select 1 from public.devices d where d.id = device_id));

-- ---------- FAILLE 4 (moyenne) : modèles personnalisés visibles par tous les âges ----------
-- Un adulte pouvait ajouter un nom de modèle inapproprié affiché aux mineurs.
drop policy if exists "modèles : lecture pour tous les connectés" on public.custom_models;
create policy "modèles : lecture même espace" on public.custom_models
  for select to authenticated
  using (created_by is null or created_by = auth.uid() or public.same_group(created_by));

-- ---------- FAILLE 5 (faible) : le groupe d'âge de n'importe qui était interrogeable ----------
revoke execute on function public.age_group(uuid) from authenticated;
-- (same_group reste appelable : il est nécessaire aux règles et ne compare qu'avec soi-même)

-- ---------- FAILLE 6 (faible) : valeurs falsifiables directement par l'API ----------
-- États inconnus, prix délirants, jours de connexion inventés pour gonfler le WrappedUp.
alter table public.devices drop constraint if exists devices_values_check;
alter table public.devices add constraint devices_values_check check (
  (condition is null or condition in ('scelle', 'comme_neuf', 'tres_bon', 'bon', 'use', 'pieces'))
  and (estimated_price is null or estimated_price between 0 and 1000000)
);
drop policy if exists "connexions : les siennes" on public.app_opens;
create policy "connexions : lire les siennes" on public.app_opens
  for select to authenticated using (user_id = auth.uid());
create policy "connexions : enregistrer aujourd'hui" on public.app_opens
  for insert to authenticated with check (user_id = auth.uid() and day = current_date);

-- ---------- FAILLE 7 (faible) : fonctions sans search_path fixé ----------
-- (signalé par le Security Advisor de Supabase : détournement possible via un schéma piégé)
alter function public.touch_updated_at() set search_path = public;
alter function public.guard_friendship_update() set search_path = public;
alter function public.guard_profile_update() set search_path = public;
alter function public.force_other_in_brocante() set search_path = public;
