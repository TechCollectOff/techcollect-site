-- =========================================================
-- TechCollect : mise à jour 012
--   1. Réglages de l'app modifiables depuis le panneau admin (table app_settings)
--   2. Vérification de l'âge sans pièce d'identité :
--        - accord d'un parent par mail (moins de 18 ans), lien unique valable 7 jours
--        - parrainage par des amis déjà vérifiés du même espace d'âge
--      Désactivée par défaut. Une fois activée, un compte non vérifié n'a plus accès
--      à l'Étagère, à la Brocante et au Cercle social (bloqué par la base, pas seulement par l'app).
--   3. Acceptation des conditions (ToS + conditions d'utilisation), avec numéro de version
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 1. Réglages ----------
create table if not exists public.app_settings (key text primary key, value jsonb not null);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values
  ('age_check_enabled', 'false'),   -- interrupteur général (désactivé pour l'instant)
  ('age_method_parent', 'true'),    -- accord d'un parent par mail
  ('age_method_vouch',  'true'),    -- parrainage
  ('vouch_for_minors',  'true'),    -- parrainage autorisé dans l'espace moins de 18 ans
  ('vouches_adult',     '1'),       -- nombre de parrains nécessaires
  ('vouches_minor',     '2'),
  ('terms_version',     '1')        -- version actuelle des conditions
on conflict (key) do nothing;

create or replace function public.setting(k text)
returns jsonb language sql security definer set search_path = public stable as $$
  select value from public.app_settings where key = k;
$$;
revoke execute on function public.setting(text) from public, anon, authenticated;

-- Lecture publique des réglages utiles à l'app (même sans compte : page du parent, inscription)
create or replace function public.app_settings_public()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_object_agg(key, value) from public.app_settings
  where key in ('age_check_enabled', 'age_method_parent', 'age_method_vouch', 'vouch_for_minors', 'vouches_adult', 'vouches_minor', 'terms_version');
$$;
grant execute on function public.app_settings_public() to anon, authenticated;

create or replace function public.admin_set_setting(k text, v jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if k not in ('age_check_enabled', 'age_method_parent', 'age_method_vouch', 'vouch_for_minors', 'vouches_adult', 'vouches_minor', 'terms_version') then
    raise exception 'réglage inconnu';
  end if;
  if k in ('vouches_adult', 'vouches_minor') and not (jsonb_typeof(v) = 'number' and (v::text)::int between 1 and 5) then raise exception 'valeur invalide (1 à 5)'; end if;
  if k = 'terms_version' and not (jsonb_typeof(v) = 'number' and (v::text)::int between 1 and 1000) then raise exception 'valeur invalide'; end if;
  if k not in ('vouches_adult', 'vouches_minor', 'terms_version') and jsonb_typeof(v) <> 'boolean' then raise exception 'valeur invalide (vrai ou faux)'; end if;
  insert into public.app_settings (key, value) values (k, v) on conflict (key) do update set value = excluded.value;
end; $$;
revoke execute on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

-- ---------- 2. Vérification de l'âge ----------
alter table public.profiles add column if not exists age_verified_at timestamptz;
alter table public.profiles add column if not exists age_verified_method text check (age_verified_method in ('parent', 'parrainage', 'admin'));
alter table public.profiles add column if not exists terms_version int not null default 0;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
-- (aucune de ces colonnes n'est modifiable directement par l'utilisateur : seulement via les fonctions ci-dessous)

-- Accès aux espaces sociaux : vrai si la vérification est désactivée, si le compte est vérifié, ou pour l'admin
create or replace function public.social_ok(p_user uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((public.setting('age_check_enabled'))::text, 'false') <> 'true'
      or exists (select 1 from public.profiles p where p.id = p_user and (p.age_verified_at is not null or p.is_admin));
$$;
revoke execute on function public.social_ok(uuid) from public, anon;
grant execute on function public.social_ok(uuid) to authenticated;

-- Verrou côté base : Brocante, Étagère, amitiés et messages exigent un compte vérifié (des deux côtés)
drop policy if exists "appareils : visibles par les autres" on public.devices;
create policy "appareils : visibles par les autres" on public.devices
  for select to authenticated
  using (public.same_group(user_id)
         and (visibility = 'brocante' or (visibility = 'garage' and public.is_my_friend(user_id)))
         and not public.report_hidden(id)
         and public.social_ok(auth.uid()) and public.social_ok(user_id));

drop policy if exists "étagère : voir" on public.shelf_videos;
create policy "étagère : voir" on public.shelf_videos
  for select to authenticated
  using (public.is_admin()
         or (expires_at > now()
             and (user_id = auth.uid()
                  or (public.same_group(user_id) and not public.report_hidden_video(id)
                      and public.social_ok(auth.uid()) and public.social_ok(user_id)))));
drop policy if exists "étagère : publier" on public.shelf_videos;
create policy "étagère : publier" on public.shelf_videos
  for insert to authenticated with check (user_id = auth.uid() and public.social_ok(auth.uid()));

drop policy if exists "amitiés : envoyer une demande" on public.friendships;
create policy "amitiés : envoyer une demande" on public.friendships
  for insert to authenticated
  with check (requester = auth.uid() and status = 'pending' and public.same_group(addressee)
              and public.social_ok(auth.uid()) and public.social_ok(addressee));

drop policy if exists "messages : envoyer à un ami" on public.messages;
create policy "messages : envoyer à un ami" on public.messages
  for insert to authenticated
  with check (sender = auth.uid() and public.is_my_friend(recipient)
              and public.social_ok(auth.uid()) and public.social_ok(recipient));

-- 2a. Accord d'un parent : le lien est envoyé par l'Edge Function « parent-consent » (seul le haché du jeton est gardé)
create table if not exists public.age_parent_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  parent_email text not null check (parent_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(parent_email) <= 254),
  token_hash   text not null unique,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'refused', 'expired')),
  confirmed_birth_year int,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  answered_at  timestamptz
);
create index if not exists age_parent_requests_user_idx on public.age_parent_requests(user_id, created_at);
alter table public.age_parent_requests enable row level security;
revoke all on public.age_parent_requests from anon, authenticated;   -- seulement via les fonctions

-- L'âge reste modifiable une seule fois depuis l'app, sauf par la confirmation d'un parent
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if old.birth_year is not null and new.birth_year is distinct from old.birth_year and auth.uid() is not null
     and coalesce(current_setting('tc.parent_confirm', true), '') <> '1' then
    raise exception 'l''âge a déjà été renseigné';
  end if;
  if new.birth_year is not null and (new.birth_year > extract(year from now())::int or new.birth_year < extract(year from now())::int - 120) then
    raise exception 'âge invalide';
  end if;
  return new;
end; $$;

-- Appelée par l'Edge Function (clé service) après avoir vérifié le compte : enregistre la demande
create or replace function public.parent_request_create(p_user uuid, p_email text, p_token_hash text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if coalesce((public.setting('age_check_enabled'))::text, 'false') <> 'true' then return 'désactivée'; end if;
  if coalesce((public.setting('age_method_parent'))::text, 'false') <> 'true' then return 'méthode désactivée'; end if;
  if public.age_group(p_user) <> 'minor' then return 'réservé aux moins de 18 ans'; end if;
  if exists (select 1 from public.profiles where id = p_user and age_verified_at is not null) then return 'déjà vérifié'; end if;
  if (select count(*) from public.age_parent_requests where user_id = p_user and created_at > now() - interval '24 hours') >= 3 then
    return 'trop de demandes';
  end if;
  update public.age_parent_requests set status = 'expired' where user_id = p_user and status = 'pending';
  insert into public.age_parent_requests (user_id, parent_email, token_hash) values (p_user, lower(trim(p_email)), p_token_hash);
  return 'ok';
end; $$;
revoke execute on function public.parent_request_create(uuid, text, text) from public, anon, authenticated;
grant execute on function public.parent_request_create(uuid, text, text) to service_role;

-- Page du parent (sans compte) : ce que le parent confirme
create or replace function public.parent_request_info(p_token text)
returns table (pseudo text, declared_birth_year int, status text, expired boolean)
language sql security definer set search_path = public, extensions stable as $$
  select p.pseudo, p.birth_year, r.status, r.expires_at < now()
  from public.age_parent_requests r join public.profiles p on p.id = r.user_id
  where r.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;
grant execute on function public.parent_request_info(text) to anon, authenticated;

-- Réponse du parent : accord (avec l'année de naissance qu'il confirme) ou refus
create or replace function public.parent_request_answer(p_token text, p_accept boolean, p_birth_year int)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.age_parent_requests;
begin
  select * into r from public.age_parent_requests where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if r.id is null then return 'lien invalide'; end if;
  if auth.uid() = r.user_id then return 'ce lien doit être ouvert par le parent, pas depuis le compte de l''enfant'; end if;
  if r.status <> 'pending' then return 'déjà traité'; end if;
  if r.expires_at < now() then update public.age_parent_requests set status = 'expired' where id = r.id; return 'lien expiré'; end if;
  if not p_accept then
    update public.age_parent_requests set status = 'refused', answered_at = now() where id = r.id;
    return 'refusé';
  end if;
  if p_birth_year is null or p_birth_year < extract(year from now())::int - 120 or p_birth_year > extract(year from now())::int - 3 then
    return 'année invalide';
  end if;
  update public.age_parent_requests set status = 'accepted', answered_at = now(), confirmed_birth_year = p_birth_year where id = r.id;
  -- L'année confirmée par le parent fait foi (elle peut changer l'espace d'âge du compte)
  perform set_config('tc.parent_confirm', '1', true);
  update public.profiles set birth_year = p_birth_year, age_verified_at = now(), age_verified_method = 'parent' where id = r.user_id;
  return 'ok';
end; $$;
grant execute on function public.parent_request_answer(text, boolean, int) to anon, authenticated;

-- État de sa propre demande (sans l'adresse complète)
create or replace function public.my_parent_request()
returns table (status text, email_hint text, created_at timestamptz, expires_at timestamptz)
language sql security definer set search_path = public stable as $$
  select r.status, left(r.parent_email, 2) || '…@' || split_part(r.parent_email, '@', 2), r.created_at, r.expires_at
  from public.age_parent_requests r where r.user_id = auth.uid() order by r.created_at desc limit 1;
$$;
revoke execute on function public.my_parent_request() from public, anon;
grant execute on function public.my_parent_request() to authenticated;

-- 2b. Parrainage : un ami vérifié du même espace confirme ton âge
create table if not exists public.age_vouches (
  voucher    uuid not null references public.profiles(id) on delete cascade,
  vouchee    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (voucher, vouchee)
);
alter table public.age_vouches enable row level security;
revoke all on public.age_vouches from anon, authenticated;

create or replace function public.vouch_age(p_target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_needed int; v_count int; me public.profiles;
begin
  if coalesce((public.setting('age_check_enabled'))::text, 'false') <> 'true' then return 'désactivée'; end if;
  if coalesce((public.setting('age_method_vouch'))::text, 'false') <> 'true' then return 'méthode désactivée'; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or (me.age_verified_at is null and not me.is_admin) then return 'tu dois être vérifié pour parrainer'; end if;
  if p_target = auth.uid() then return 'impossible de se parrainer soi-même'; end if;
  if not public.same_group(p_target) then return 'pas le même espace d''âge'; end if;
  if not public.is_my_friend(p_target) then return 'vous devez être amis'; end if;
  if public.age_group(p_target) = 'minor' and coalesce((public.setting('vouch_for_minors'))::text, 'false') <> 'true' then
    return 'parrainage désactivé chez les moins de 18 ans';
  end if;
  if exists (select 1 from public.profiles where id = p_target and age_verified_at is not null) then return 'déjà vérifié'; end if;
  if not me.is_admin and me.created_at > now() - interval '7 days' then return 'ton compte doit avoir au moins 7 jours'; end if;
  if not me.is_admin and (select count(*) from public.age_vouches where voucher = auth.uid() and created_at > now() - interval '30 days') >= 5 then
    return 'tu as déjà parrainé 5 personnes ce mois-ci';
  end if;
  insert into public.age_vouches (voucher, vouchee) values (auth.uid(), p_target) on conflict do nothing;
  v_needed := case when public.age_group(p_target) = 'minor'
                   then coalesce((public.setting('vouches_minor'))::text::int, 2)
                   else coalesce((public.setting('vouches_adult'))::text::int, 1) end;
  select count(*) into v_count from public.age_vouches where vouchee = p_target;
  if v_count >= v_needed then
    update public.profiles set age_verified_at = now(), age_verified_method = 'parrainage' where id = p_target;
    return 'vérifié';
  end if;
  return 'parrainé (' || v_count || '/' || v_needed || ')';
end; $$;
revoke execute on function public.vouch_age(uuid) from public, anon;
grant execute on function public.vouch_age(uuid) to authenticated;

create or replace function public.my_vouches()
returns table (received bigint, needed int)
language sql security definer set search_path = public stable as $$
  select (select count(*) from public.age_vouches where vouchee = auth.uid()),
         case when public.age_group(auth.uid()) = 'minor'
              then coalesce((public.setting('vouches_minor'))::text::int, 2)
              else coalesce((public.setting('vouches_adult'))::text::int, 1) end;
$$;
revoke execute on function public.my_vouches() from public, anon;
grant execute on function public.my_vouches() to authenticated;

-- Un ami est-il vérifié ? (pour afficher le bouton « Je confirme son âge »)
create or replace function public.friend_age_status(p_friend uuid)
returns table (verified boolean, vouched_by_me boolean)
language sql security definer set search_path = public stable as $$
  select (select age_verified_at is not null from public.profiles where id = p_friend),
         exists (select 1 from public.age_vouches where voucher = auth.uid() and vouchee = p_friend)
  where public.same_group(p_friend) and public.is_my_friend(p_friend);
$$;
revoke execute on function public.friend_age_status(uuid) from public, anon;
grant execute on function public.friend_age_status(uuid) to authenticated;

-- 2c. Outils de l'admin (démarrage et support) : vérifier ou retirer la vérification à la main
create or replace function public.admin_set_verified(p_user uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if p_verified then
    update public.profiles set age_verified_at = now(), age_verified_method = 'admin' where id = p_user;
  else
    update public.profiles set age_verified_at = null, age_verified_method = null where id = p_user;
    delete from public.age_vouches where vouchee = p_user;
  end if;
end; $$;
revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;

create or replace function public.admin_age_overview()
returns table (user_id uuid, verified_at timestamptz, method text, parent_status text, vouches bigint)
language sql security definer set search_path = public stable as $$
  select p.id, p.age_verified_at, p.age_verified_method,
         (select r.status from public.age_parent_requests r where r.user_id = p.id order by r.created_at desc limit 1),
         (select count(*) from public.age_vouches v where v.vouchee = p.id)
  from public.profiles p where public.is_admin();
$$;
revoke execute on function public.admin_age_overview() from public, anon;
grant execute on function public.admin_age_overview() to authenticated;

-- ---------- 3. Conditions ----------
create or replace function public.accept_terms(p_version int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if p_version <> coalesce((public.setting('terms_version'))::text::int, 1) then raise exception 'version des conditions dépassée, recharge la page'; end if;
  update public.profiles set terms_version = p_version, terms_accepted_at = now() where id = auth.uid();
end; $$;
revoke execute on function public.accept_terms(int) from public, anon;
grant execute on function public.accept_terms(int) to authenticated;

-- Son propre profil : vérification d'âge et conditions en plus
drop function if exists public.my_profile();
create function public.my_profile()
returns table (pseudo text, is_admin boolean, birth_year int, paused_until timestamptz, age_verified boolean, terms_version int)
language sql security definer set search_path = public stable as $$
  select pseudo, is_admin, birth_year, paused_until, age_verified_at is not null, terms_version from public.profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;
