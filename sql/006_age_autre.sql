-- =========================================================
-- TechCollect : mise à jour 006 (espaces par âge + objets « Autre chose »)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 1. Âge (stocké en année de naissance, pour que l'âge avance tout seul) ----------
alter table public.profiles add column if not exists birth_year int
  check (birth_year between 1900 and 2100);
grant update (birth_year) on public.profiles to authenticated;

-- L'âge se renseigne une seule fois depuis l'app (seul le SQL Editor peut le corriger ensuite)
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if old.birth_year is not null and new.birth_year is distinct from old.birth_year and auth.uid() is not null then
    raise exception 'l''âge a déjà été renseigné';
  end if;
  if new.birth_year is not null and (new.birth_year > extract(year from now())::int or new.birth_year < extract(year from now())::int - 120) then
    raise exception 'âge invalide';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();

-- L'âge choisi à l'inscription est enregistré avec le profil
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_age int := nullif(new.raw_user_meta_data->>'age', '')::int;
begin
  insert into public.profiles (id, pseudo, birth_year)
  values (new.id, trim(new.raw_user_meta_data->>'pseudo'),
          case when v_age between 0 and 120 then extract(year from now())::int - v_age end);
  return new;
end; $$;

-- Groupe d'âge : 'minor' (moins de 18 ans), 'adult', ou null si l'âge n'est pas encore renseigné
create or replace function public.age_group(uid uuid)
returns text language sql security definer set search_path = public stable as $$
  select case
    when p.birth_year is null then null
    when extract(year from now())::int - p.birth_year < 18 then 'minor'
    else 'adult' end
  from public.profiles p where p.id = uid;
$$;

-- Vrai si l'autre utilisateur est dans le même espace d'âge que moi
create or replace function public.same_group(other uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select public.age_group(auth.uid()) is not null and public.age_group(auth.uid()) = public.age_group(other);
$$;
revoke execute on function public.age_group(uuid) from public, anon;
revoke execute on function public.same_group(uuid) from public, anon;
grant execute on function public.age_group(uuid) to authenticated;
grant execute on function public.same_group(uuid) to authenticated;

-- ---------- 2. Cloisonnement des espaces ----------
-- Profils : on ne voit que soi, son espace d'âge, et l'admin voit tous les comptes
drop policy if exists "profils : lecture par les connectés" on public.profiles;
drop policy if exists "profils : lecture même espace" on public.profiles;
create policy "profils : lecture même espace" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin() or public.same_group(id));

-- Appareils des autres : seulement dans son espace d'âge
drop policy if exists "appareils : visibles par les autres" on public.devices;
create policy "appareils : visibles par les autres" on public.devices
  for select to authenticated
  using (public.same_group(user_id)
         and (visibility = 'brocante' or (visibility = 'garage' and public.is_my_friend(user_id))));

-- L'admin voit les posts en brocante de tous les âges (modération), mais plus le garage ni le grenier
drop policy if exists "admin : voir tous les appareils" on public.devices;
drop policy if exists "admin : voir la brocante" on public.devices;
create policy "admin : voir la brocante" on public.devices
  for select to authenticated using (public.is_admin() and visibility = 'brocante');

-- Amitiés : seulement dans le même espace ; une amitié entre espaces devient inactive
create or replace function public.is_my_friend(other uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select public.same_group(other) and exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid()))
  );
$$;
drop policy if exists "amitiés : envoyer une demande" on public.friendships;
create policy "amitiés : envoyer une demande" on public.friendships
  for insert to authenticated
  with check (requester = auth.uid() and status = 'pending' and public.same_group(addressee));
drop policy if exists "amitiés : voir les siennes" on public.friendships;
create policy "amitiés : voir les siennes" on public.friendships
  for select to authenticated using (auth.uid() in (requester, addressee)
    and public.same_group(case when requester = auth.uid() then addressee else requester end));
-- (messages : la règle « envoyer à un ami » utilise is_my_friend, donc même espace obligatoire, admin compris)

-- Photos des appareils d'un compte, pour le bannissement (l'admin ne lit plus le garage ni le grenier)
create or replace function public.admin_photo_paths(target uuid)
returns setof text language sql security definer set search_path = public stable as $$
  select photo_path from public.devices where user_id = target and photo_path is not null and public.is_admin();
$$;
revoke execute on function public.admin_photo_paths(uuid) from public, anon;
grant execute on function public.admin_photo_paths(uuid) to authenticated;

-- Liste admin avec l'espace d'âge
drop function if exists public.admin_users();
create function public.admin_users()
returns table (id uuid, pseudo text, is_admin boolean, created_at timestamptz, devices bigint, in_brocante bigint, age_group text, age int)
language sql security definer set search_path = public stable as $$
  select p.id, p.pseudo, p.is_admin, p.created_at,
         count(d.id) filter (where d.category <> 'other'),
         count(d.id) filter (where d.visibility = 'brocante'),
         public.age_group(p.id),
         case when p.birth_year is null then null else extract(year from now())::int - p.birth_year end
  from public.profiles p left join public.devices d on d.user_id = p.id
  where public.is_admin()
  group by p.id order by p.created_at desc;
$$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

-- ---------- 3. Objets « Autre chose » (hors tech, seulement en brocante) ----------
alter table public.devices drop constraint if exists devices_category_check;
alter table public.devices add constraint devices_category_check
  check (category in ('computer', 'iphone', 'android', 'ipod', 'mp3', 'console', 'other'));

create or replace function public.force_other_in_brocante()
returns trigger language plpgsql as $$
begin
  if new.category = 'other' then
    new.visibility := 'brocante';
    new.rarity_score := null;
    new.estimated_price := null;
  end if;
  return new;
end; $$;
drop trigger if exists devices_other on public.devices;
create trigger devices_other before insert or update on public.devices
  for each row execute function public.force_other_in_brocante();

-- ---------- 4. Photos : l'admin ne voit que celles des posts en brocante ----------
drop policy if exists "admin : voir les photos" on storage.objects;
