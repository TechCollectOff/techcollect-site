-- =========================================================
-- TechCollect : mise à jour 009
--   1. Étagère (vidéos courtes de 60 s maximum, avec un objet de la collection joint)
--   2. SOS au modérateur (moins de 18 ans, depuis une discussion privée)
--   3. Messages d'aide du modérateur (textes prédéfinis uniquement) et pause de 30 minutes
--   4. Bannissement permanent par adresse IP et par appareil
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 0. Adresse IP de la requête (fournie par Supabase dans les en-têtes) ----------
create or replace function public.request_ip()
returns text language plpgsql stable set search_path = public as $$
declare h json; v text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then return null;
  end;
  if h is null then return null; end if;
  v := coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1));
  v := nullif(trim(v), '');
  return v;
end; $$;
revoke execute on function public.request_ip() from public, anon, authenticated;

-- =========================================================
-- 1. ÉTAGÈRE
-- =========================================================
create table if not exists public.shelf_videos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  video_path      text not null unique,
  poster_path     text,
  caption         text check (char_length(caption) <= 300),
  duration_s      numeric(5,2) not null check (duration_s > 0 and duration_s <= 60.5),
  device_id       uuid references public.devices(id) on delete set null,
  device_snapshot jsonb,          -- fiche de l'objet joint, recopiée par la base (impossible à falsifier)
  created_at      timestamptz not null default now()
);
create index if not exists shelf_videos_created_idx on public.shelf_videos(created_at desc);
alter table public.shelf_videos enable row level security;

create or replace function public.guard_shelf_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare d public.devices;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  -- Les fichiers doivent être dans le dossier de l'auteur
  if new.video_path not like auth.uid()::text || '/%' or position('..' in new.video_path) > 0 then
    raise exception 'chemin de vidéo invalide';
  end if;
  if new.poster_path is not null and (new.poster_path not like auth.uid()::text || '/%' or position('..' in new.poster_path) > 0) then
    raise exception 'chemin de miniature invalide';
  end if;
  -- Objet joint : seulement un objet de sa propre collection ; la fiche est recopiée ici
  if new.device_id is not null then
    select * into d from public.devices where id = new.device_id and user_id = auth.uid();
    if d.id is null then raise exception 'objet introuvable dans ta collection'; end if;
    new.device_snapshot := jsonb_build_object(
      'category', d.category, 'brand', d.brand, 'model', d.model, 'condition', d.condition,
      'rarity_score', d.rarity_score, 'estimated_price', d.estimated_price, 'specs', d.specs);
  else
    new.device_snapshot := null;
  end if;
  -- Anti-abus : 10 vidéos par 24 h
  if (select count(*) from public.shelf_videos where user_id = auth.uid() and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'trop de vidéos aujourd''hui, réessaie demain';
  end if;
  return new;
end; $$;
drop trigger if exists shelf_guard on public.shelf_videos;
create trigger shelf_guard before insert on public.shelf_videos
  for each row execute function public.guard_shelf_insert();

-- Masquée pour l'enfant qui l'a signalée, et pour tout l'espace à 3 signalements en attente
alter table public.reports add column if not exists video_id uuid references public.shelf_videos(id) on delete set null;
create unique index if not exists reports_once_per_video on public.reports(reporter, video_id) where video_id is not null;
create index if not exists reports_video_idx on public.reports(video_id) where video_id is not null;

create or replace function public.report_hidden_video(p_video uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.reports where video_id = p_video and reporter = auth.uid())
      or (select count(distinct reporter) from public.reports where video_id = p_video and status = 'open') >= 3;
$$;
revoke execute on function public.report_hidden_video(uuid) from public, anon;
grant execute on function public.report_hidden_video(uuid) to authenticated;

drop policy if exists "étagère : voir" on public.shelf_videos;
create policy "étagère : voir" on public.shelf_videos
  for select to authenticated
  using (user_id = auth.uid()
         or public.is_admin()
         or (public.same_group(user_id) and not public.report_hidden_video(id)));
drop policy if exists "étagère : publier" on public.shelf_videos;
create policy "étagère : publier" on public.shelf_videos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "étagère : supprimer" on public.shelf_videos;
create policy "étagère : supprimer" on public.shelf_videos
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.shelf_videos from anon, authenticated;
grant select, delete on public.shelf_videos to authenticated;
grant insert (video_path, poster_path, caption, duration_s, device_id) on public.shelf_videos to authenticated;

-- J'aime
create table if not exists public.shelf_likes (
  video_id   uuid not null references public.shelf_videos(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
alter table public.shelf_likes enable row level security;
drop policy if exists "étagère likes : lire" on public.shelf_likes;
create policy "étagère likes : lire" on public.shelf_likes
  for select to authenticated using (exists (select 1 from public.shelf_videos v where v.id = video_id));
drop policy if exists "étagère likes : aimer" on public.shelf_likes;
create policy "étagère likes : aimer" on public.shelf_likes
  for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.shelf_videos v where v.id = video_id));
drop policy if exists "étagère likes : retirer" on public.shelf_likes;
create policy "étagère likes : retirer" on public.shelf_likes
  for delete to authenticated using (user_id = auth.uid());
revoke all on public.shelf_likes from anon, authenticated;
grant select, delete on public.shelf_likes to authenticated;
grant insert (video_id) on public.shelf_likes to authenticated;

-- Stockage : dossier « videos » privé, 50 Mo par fichier (maximum de l'offre gratuite), vidéos et miniatures seulement
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vidéos : envoi dans son dossier" on storage.objects;
create policy "vidéos : envoi dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "vidéos : lecture si visible" on storage.objects;
create policy "vidéos : lecture si visible" on storage.objects
  for select to authenticated
  using (bucket_id = 'videos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.shelf_videos v where v.video_path = storage.objects.name or v.poster_path = storage.objects.name)));
drop policy if exists "vidéos : suppression" on storage.objects;
create policy "vidéos : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'videos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Signalements : accepter aussi une vidéo de l'Étagère
create or replace function public.guard_report_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.reporter := auth.uid();
  new.status := 'open';
  new.created_at := now();
  if new.device_id is not null and new.video_id is not null then raise exception 'un seul contenu par signalement'; end if;
  if new.device_id is not null then
    select trim(coalesce(d.brand, '') || ' ' || d.model) into new.device_label
    from public.devices d where d.id = new.device_id and d.user_id = new.target_user;
    if new.device_label is null then raise exception 'post introuvable'; end if;
  elsif new.video_id is not null then
    select '🎬 ' || coalesce(nullif(left(v.caption, 60), ''), 'Vidéo de l''Étagère') into new.device_label
    from public.shelf_videos v where v.id = new.video_id and v.user_id = new.target_user;
    if new.device_label is null then raise exception 'vidéo introuvable'; end if;
  else
    new.device_label := null;
  end if;
  if (select count(*) from public.reports where reporter = auth.uid() and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'trop de signalements aujourd''hui, réessaie demain';
  end if;
  return new;
end; $$;

drop policy if exists "signalements : envoyer (mineurs)" on public.reports;
create policy "signalements : envoyer (mineurs)" on public.reports
  for insert to authenticated
  with check (
    public.i_am_minor()
    and target_user <> auth.uid()
    and public.same_group(target_user)
    and (device_id is null or exists (select 1 from public.devices d where d.id = device_id and d.user_id = target_user))
    and (video_id is null or exists (select 1 from public.shelf_videos v where v.id = video_id and v.user_id = target_user))
  );
grant insert (target_user, device_id, video_id, reason, details, quoted) on public.reports to authenticated;

-- =========================================================
-- 2. SOS AU MODÉRATEUR
-- =========================================================
-- La conversation est conservée même si l'un des comptes est supprimé (preuve pour les autorités).
create table if not exists public.sos_alerts (
  id              uuid primary key default gen_random_uuid(),
  reporter        uuid default auth.uid() references public.profiles(id) on delete set null,
  reporter_pseudo text,
  target_user     uuid references public.profiles(id) on delete set null,
  target_pseudo   text,
  transcript      text not null check (char_length(transcript) between 1 and 100000),
  status          text not null default 'open' check (status in ('open','done')),
  actions         text[] not null default '{}',     -- journal des décisions du modérateur
  created_at      timestamptz not null default now()
);
alter table public.sos_alerts enable row level security;

create or replace function public.guard_sos_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.reporter := auth.uid();
  new.status := 'open';
  new.actions := '{}';
  new.created_at := now();
  select pseudo into new.reporter_pseudo from public.profiles where id = auth.uid();
  select pseudo into new.target_pseudo from public.profiles where id = new.target_user;
  if (select count(*) from public.sos_alerts where reporter = auth.uid() and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'trop d''alertes aujourd''hui : en cas de danger, appelle le 17 ou le 119';
  end if;
  return new;
end; $$;
drop trigger if exists sos_guard on public.sos_alerts;
create trigger sos_guard before insert on public.sos_alerts
  for each row execute function public.guard_sos_insert();

-- Contact coupé tout de suite : l'amitié est retirée, l'autre personne ne peut plus écrire
create or replace function public.sos_cut_contact()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.friendships
  where (requester = new.reporter and addressee = new.target_user)
     or (requester = new.target_user and addressee = new.reporter);
  return new;
end; $$;
drop trigger if exists sos_cut on public.sos_alerts;
create trigger sos_cut after insert on public.sos_alerts
  for each row execute function public.sos_cut_contact();

drop policy if exists "sos : envoyer (mineurs)" on public.sos_alerts;
create policy "sos : envoyer (mineurs)" on public.sos_alerts
  for insert to authenticated
  with check (public.i_am_minor() and target_user <> auth.uid() and public.same_group(target_user));
drop policy if exists "sos : lire (admin)" on public.sos_alerts;
create policy "sos : lire (admin)" on public.sos_alerts
  for select to authenticated using (public.is_admin());
drop policy if exists "sos : traiter (admin)" on public.sos_alerts;
create policy "sos : traiter (admin)" on public.sos_alerts
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.sos_alerts from anon, authenticated;
grant select on public.sos_alerts to authenticated;
grant insert (target_user, transcript) on public.sos_alerts to authenticated;
grant update (status, actions) on public.sos_alerts to authenticated;

-- =========================================================
-- 3. MESSAGES D'AIDE DU MODÉRATEUR ET PAUSE
-- =========================================================
-- Seulement des modèles prédéfinis : le modérateur ne peut pas écrire librement à un mineur.
create table if not exists public.mod_notices (
  id          uuid primary key default gen_random_uuid(),
  recipient   uuid not null references public.profiles(id) on delete cascade,
  template    text not null check (template in ('soutien', 'pause')),
  sos_id      uuid references public.sos_alerts(id) on delete set null,
  answer      text check (answer in ('oui', 'non')),
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  answered_at timestamptz
);
alter table public.mod_notices enable row level security;
drop policy if exists "avis : envoyer (admin)" on public.mod_notices;
create policy "avis : envoyer (admin)" on public.mod_notices
  for insert to authenticated with check (public.is_admin());
drop policy if exists "avis : lire" on public.mod_notices;
create policy "avis : lire" on public.mod_notices
  for select to authenticated using (recipient = auth.uid() or public.is_admin());
drop policy if exists "avis : répondre" on public.mod_notices;
create policy "avis : répondre" on public.mod_notices
  for update to authenticated using (recipient = auth.uid()) with check (recipient = auth.uid());
revoke all on public.mod_notices from anon, authenticated;
grant select on public.mod_notices to authenticated;
grant insert (recipient, template, sos_id) on public.mod_notices to authenticated;
grant update (read_at, answer, answered_at) on public.mod_notices to authenticated;

-- Pause : l'app affiche un écran de respiration jusqu'à cette heure
alter table public.profiles add column if not exists paused_until timestamptz;

create or replace function public.admin_pause(target uuid, minutes int default 30)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if minutes not between 5 and 120 then raise exception 'durée invalide'; end if;
  update public.profiles set paused_until = now() + make_interval(mins => minutes) where id = target;
  insert into public.mod_notices (recipient, template) values (target, 'pause');
end; $$;
revoke execute on function public.admin_pause(uuid, int) from public, anon;
grant execute on function public.admin_pause(uuid, int) to authenticated;

-- Son propre profil, avec la fin de pause éventuelle
drop function if exists public.my_profile();
create function public.my_profile()
returns table (pseudo text, is_admin boolean, birth_year int, paused_until timestamptz)
language sql security definer set search_path = public stable as $$
  select pseudo, is_admin, birth_year, paused_until from public.profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- =========================================================
-- 4. BANNISSEMENT PAR IP ET PAR APPAREIL (permanent, débloquable par l'admin)
-- =========================================================
-- Dernière IP et identifiant d'appareil de chaque compte : servent uniquement à bannir.
create table if not exists public.account_clients (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  ip        text,
  device_id text check (device_id ~ '^[a-zA-Z0-9-]{8,64}$'),
  seen_at   timestamptz not null default now()
);
alter table public.account_clients enable row level security;
revoke all on public.account_clients from anon, authenticated;   -- personne ne lit les IP, pas même l'admin

create table if not exists public.banned_clients (
  id         uuid primary key default gen_random_uuid(),
  ip         text,
  device_id  text,
  pseudo     text,
  reason     text,
  banned_by  uuid,
  created_at timestamptz not null default now()
);
create index if not exists banned_clients_ip_idx on public.banned_clients(ip);
create index if not exists banned_clients_device_idx on public.banned_clients(device_id);
alter table public.banned_clients enable row level security;
revoke all on public.banned_clients from anon, authenticated;

-- Appelée à chaque ouverture de l'app (connecté)
create or replace function public.touch_client(p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if p_device is not null and p_device !~ '^[a-zA-Z0-9-]{8,64}$' then p_device := null; end if;
  insert into public.account_clients (user_id, ip, device_id, seen_at)
  values (auth.uid(), public.request_ip(), p_device, now())
  on conflict (user_id) do update set ip = coalesce(excluded.ip, account_clients.ip),
    device_id = coalesce(excluded.device_id, account_clients.device_id), seen_at = now();
end; $$;
revoke execute on function public.touch_client(text) from public, anon;
grant execute on function public.touch_client(text) to authenticated;

-- L'appareil ou la connexion actuelle sont-ils bannis ? (interrogeable sans compte)
create or replace function public.client_banned(p_device text default null)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.banned_clients b
    where (b.ip is not null and b.ip = public.request_ip())
       or (p_device is not null and b.device_id = p_device));
$$;
grant execute on function public.client_banned(text) to anon, authenticated;

-- Bannir par IP et appareil, puis supprimer le compte (et afficher le message de ban)
create or replace function public.admin_ban_client(target uuid, reason text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare c public.account_clients; v_pseudo text;
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  select * into c from public.account_clients where user_id = target;
  select pseudo into v_pseudo from public.profiles where id = target;
  if c.ip is not null and c.ip = public.request_ip() then
    raise exception 'cette personne utilise la même connexion que toi : ban IP impossible, utilise le bannissement simple';
  end if;
  if c.ip is not null or c.device_id is not null then
    insert into public.banned_clients (ip, device_id, pseudo, reason, banned_by)
    values (c.ip, c.device_id, v_pseudo, trim(reason), auth.uid());
  end if;
  perform public.admin_ban(target, reason);
end; $$;
revoke execute on function public.admin_ban_client(uuid, text) from public, anon;
grant execute on function public.admin_ban_client(uuid, text) to authenticated;

-- Liste pour l'admin (IP masquée) et déblocage
create or replace function public.admin_banned_clients()
returns table (id uuid, pseudo text, ip_masked text, has_device boolean, reason text, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select b.id, b.pseudo,
         case when b.ip is null then null
              when b.ip like '%:%' then split_part(b.ip, ':', 1) || ':' || split_part(b.ip, ':', 2) || ':…'
              else split_part(b.ip, '.', 1) || '.' || split_part(b.ip, '.', 2) || '.x.x' end,
         b.device_id is not null, b.reason, b.created_at
  from public.banned_clients b where public.is_admin() order by b.created_at desc;
$$;
revoke execute on function public.admin_banned_clients() from public, anon;
grant execute on function public.admin_banned_clients() to authenticated;

create or replace function public.admin_unban_client(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  delete from public.banned_clients where id = p_id;
end; $$;
revoke execute on function public.admin_unban_client(uuid) from public, anon;
grant execute on function public.admin_unban_client(uuid) to authenticated;

-- Blocage au niveau de l'API : toute requête venant d'une IP bannie est refusée
-- (sauf pour l'administrateur, pour ne jamais s'enfermer dehors).
create or replace function public.check_banned_client()
returns void language plpgsql security definer set search_path = public as $$
declare v_ip text;
begin
  v_ip := public.request_ip();
  if v_ip is null then return; end if;
  if exists (select 1 from public.banned_clients where ip = v_ip) then
    if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and is_admin) then return; end if;
    -- client_banned et ban_notice restent appelables, pour que l'app affiche l'écran « Accès interdit » et le message de ban
    if coalesce(current_setting('request.path', true), '') ~ '/rpc/(client_banned|ban_notice)$' then return; end if;
    raise exception 'Accès interdit' using errcode = '42501';
  end if;
end; $$;
revoke execute on function public.check_banned_client() from public;
grant execute on function public.check_banned_client() to anon, authenticated;

-- Active le contrôle avant chaque requête de l'API (PostgREST).
-- S'il n'est pas autorisé sur ce projet, le reste du script fonctionne quand même :
-- l'app affiche alors l'écran « Accès interdit » grâce à client_banned.
do $$ begin
  execute 'alter role authenticator set pgrst.db_pre_request = ''public.check_banned_client''';
  perform pg_notify('pgrst', 'reload config');
exception when others then
  raise notice 'Blocage au niveau de l''API non activé : %', sqlerrm;
end $$;

-- Compteurs pour l'admin
create or replace function public.admin_open_sos()
returns bigint language sql security definer set search_path = public stable as $$
  select case when public.is_admin() then (select count(*) from public.sos_alerts where status = 'open') else 0 end;
$$;
revoke execute on function public.admin_open_sos() from public, anon;
grant execute on function public.admin_open_sos() to authenticated;
