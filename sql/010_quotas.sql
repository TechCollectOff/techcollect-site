-- =========================================================
-- TechCollect : mise à jour 010 (tenir dans l'offre gratuite de Supabase)
--   Offre gratuite : 1 Go de fichiers (photos + vidéos ensemble), 5 Go de téléchargements par mois,
--   0,5 Go de base de données (les fichiers n'y comptent pas).
--   1. Vidéos de l'Étagère supprimées après 24 h
--   2. Budget de stockage commun Brocante (photos) + Étagère (vidéos) : quand il est plein,
--      les vidéos les moins vues sont supprimées pour faire de la place
--   3. Plafond mensuel de téléchargement des vidéos (sinon le quota de 5 Go saute en quelques jours)
--   4. Nettoyage des fichiers orphelins, fait par les applications elles-mêmes
--   Une vidéo signalée et pas encore traitée n'est jamais effacée : c'est une preuve pour le modérateur.
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 0. Réglages (modifiables ici si tu passes à une offre payante) ----------
create table if not exists public.app_limits (key text primary key, value bigint not null);
alter table public.app_limits enable row level security;
revoke all on public.app_limits from anon, authenticated;
insert into public.app_limits (key, value) values
  ('storage_budget', 900::bigint * 1024 * 1024),      -- 900 Mo sur 1 Go : marge de sécurité
  ('video_budget',   550::bigint * 1024 * 1024),      -- part maximale des vidéos
  ('photo_room',     950::bigint * 1024 * 1024),      -- au-delà, plus aucun envoi de photo
  ('video_max_bytes', 20::bigint * 1024 * 1024),      -- une vidéo compressée pèse ~6 Mo
  ('video_ttl_hours', 24),
  ('videos_per_day', 3),
  ('egress_month_video', 3000::bigint * 1024 * 1024)  -- 3 Go de vidéos par mois sur les 5 Go (le reste : photos, API)
on conflict (key) do nothing;

create or replace function public.app_limit(k text)
returns bigint language sql security definer set search_path = public stable as $$
  select value from public.app_limits where key = k;
$$;
revoke execute on function public.app_limit(text) from public, anon, authenticated;

-- Place occupée (taille enregistrée par Supabase dans les métadonnées de chaque fichier)
create or replace function public.storage_used(p_bucket text default null)
returns bigint language sql security definer set search_path = public, storage stable as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o
  where o.bucket_id in ('photos', 'videos') and (p_bucket is null or o.bucket_id = p_bucket);
$$;
revoke execute on function public.storage_used(text) from public, anon, authenticated;

-- Limites de taille par fichier
update storage.buckets set file_size_limit = 20::bigint * 1024 * 1024 where id = 'videos';
update storage.buckets set file_size_limit = 3::bigint * 1024 * 1024 where id = 'photos';

-- ---------- 1. Expiration et taille des vidéos ----------
alter table public.shelf_videos add column if not exists expires_at timestamptz;
alter table public.shelf_videos add column if not exists size_bytes bigint not null default 0;
update public.shelf_videos set expires_at = created_at + interval '24 hours' where expires_at is null;
create index if not exists shelf_videos_expires_idx on public.shelf_videos(expires_at);

create or replace function public.guard_shelf_insert()
returns trigger language plpgsql security definer set search_path = public, storage as $$
declare d public.devices; v_size bigint; v_poster bigint;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.expires_at := now() + make_interval(hours => public.app_limit('video_ttl_hours')::int);
  if new.video_path not like auth.uid()::text || '/%' or position('..' in new.video_path) > 0 then
    raise exception 'chemin de vidéo invalide';
  end if;
  if new.poster_path is not null and (new.poster_path not like auth.uid()::text || '/%' or position('..' in new.poster_path) > 0) then
    raise exception 'chemin de miniature invalide';
  end if;
  -- La taille vient du fichier réellement envoyé, pas de l'application
  select (metadata->>'size')::bigint into v_size from storage.objects where bucket_id = 'videos' and name = new.video_path;
  if v_size is null then raise exception 'vidéo introuvable : envoie le fichier avant de publier'; end if;
  if v_size > public.app_limit('video_max_bytes') then raise exception 'vidéo trop lourde'; end if;
  select coalesce((metadata->>'size')::bigint, 0) into v_poster from storage.objects where bucket_id = 'videos' and name = new.poster_path;
  new.size_bytes := v_size + coalesce(v_poster, 0);
  if new.device_id is not null then
    select * into d from public.devices where id = new.device_id and user_id = auth.uid();
    if d.id is null then raise exception 'objet introuvable dans ta collection'; end if;
    new.device_snapshot := jsonb_build_object(
      'category', d.category, 'brand', d.brand, 'model', d.model, 'condition', d.condition,
      'rarity_score', d.rarity_score, 'estimated_price', d.estimated_price, 'specs', d.specs);
  else
    new.device_snapshot := null;
  end if;
  if (select count(*) from public.shelf_videos where user_id = auth.uid() and created_at > now() - interval '24 hours')
     >= public.app_limit('videos_per_day') then
    raise exception 'trop de vidéos aujourd''hui, réessaie demain';
  end if;
  return new;
end; $$;

-- Vidéo signalée et pas encore traitée : on la garde (cachée) pour le modérateur
create or replace function public.video_under_review(p_video uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.reports where video_id = p_video and status = 'open');
$$;
revoke execute on function public.video_under_review(uuid) from public, anon, authenticated;

-- ---------- 2. Vues (une par personne et par vidéo) ----------
create table if not exists public.shelf_views (
  video_id   uuid not null references public.shelf_videos(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
alter table public.shelf_views enable row level security;
revoke all on public.shelf_views from anon, authenticated;   -- écrite seulement par shelf_open

create or replace function public.shelf_view_counts(p_ids uuid[])
returns table (video_id uuid, views bigint)
language sql security definer set search_path = public stable as $$
  select v.id, (select count(*) from public.shelf_views s where s.video_id = v.id and s.user_id <> v.user_id)
  from public.shelf_videos v
  where v.id = any(p_ids) and v.expires_at > now()
    and (v.user_id = auth.uid() or public.is_admin() or (public.same_group(v.user_id) and not public.report_hidden_video(v.id)));
$$;
revoke execute on function public.shelf_view_counts(uuid[]) from public, anon;
grant execute on function public.shelf_view_counts(uuid[]) to authenticated;

-- ---------- 3. Budget commun photos + vidéos : les vidéos les moins vues partent en premier ----------
create or replace function public.shelf_make_room()
returns trigger language plpgsql security definer set search_path = public, storage as $$
declare
  v_photos bigint := public.storage_used('photos');
  v_live bigint;
  v_victim record;
begin
  -- Les vidéos expirées partent d'abord (leurs fichiers deviennent orphelins et sont effacés par les apps)
  delete from public.shelf_videos where expires_at <= now() and not public.video_under_review(id);
  loop
    select coalesce(sum(size_bytes), 0) into v_live from public.shelf_videos;
    exit when v_photos + v_live <= public.app_limit('storage_budget') and v_live <= public.app_limit('video_budget');
    select v.id into v_victim
    from public.shelf_videos v
    where v.id <> new.id and not public.video_under_review(v.id)
    order by (select count(*) from public.shelf_views s where s.video_id = v.id and s.user_id <> v.user_id) asc, v.created_at asc
    limit 1;
    if v_victim.id is null then
      raise exception 'Étagère pleine : plus assez de place, réessaie plus tard';
    end if;
    delete from public.shelf_videos where id = v_victim.id;
    v_victim := null;
  end loop;
  return new;
end; $$;
drop trigger if exists shelf_room on public.shelf_videos;
create trigger shelf_room after insert on public.shelf_videos
  for each row execute function public.shelf_make_room();

-- Plus aucune photo quand le stockage est presque plein (les vidéos se libèrent seules en 24 h)
create or replace function public.photo_room_ok()
returns boolean language sql security definer set search_path = public, storage stable as $$
  select public.storage_used('photos') + coalesce((select sum(size_bytes) from public.shelf_videos), 0) < public.app_limit('photo_room');
$$;
revoke execute on function public.photo_room_ok() from public, anon;
grant execute on function public.photo_room_ok() to authenticated;
drop policy if exists "photos : envoi dans son dossier" on storage.objects;
create policy "photos : envoi dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text and public.photo_room_ok());

-- ---------- 4. Visibilité : une vidéo expirée disparaît aussitôt ----------
drop policy if exists "étagère : voir" on public.shelf_videos;
create policy "étagère : voir" on public.shelf_videos
  for select to authenticated
  using (public.is_admin()
         or (expires_at > now()
             and (user_id = auth.uid() or (public.same_group(user_id) and not public.report_hidden_video(id)))));

-- ---------- 5. Plafond mensuel de téléchargement ----------
-- Avant de recevoir le lien d'une vidéo, l'app demande l'autorisation : la vue est comptée,
-- et la taille de la vidéo est ajoutée au compteur du mois. Au-delà du plafond, les vidéos
-- font une pause jusqu'au 1er du mois suivant (les miniatures restent visibles).
create table if not exists public.shelf_egress (month date primary key, bytes bigint not null default 0);
alter table public.shelf_egress enable row level security;
revoke all on public.shelf_egress from anon, authenticated;

create or replace function public.shelf_open(p_video uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v public.shelf_videos; m date := date_trunc('month', now())::date; used bigint;
begin
  select * into v from public.shelf_videos x
  where x.id = p_video and x.expires_at > now()
    and (x.user_id = auth.uid() or public.is_admin() or (public.same_group(x.user_id) and not public.report_hidden_video(x.id)));
  if v.id is null then return 'absent'; end if;
  if exists (select 1 from public.shelf_views where video_id = p_video and user_id = auth.uid()) then return 'ok'; end if;
  select coalesce((select bytes from public.shelf_egress where month = m), 0) into used;
  if used + v.size_bytes > public.app_limit('egress_month_video') and v.user_id <> auth.uid() and not public.is_admin() then
    return 'quota';
  end if;
  insert into public.shelf_views (video_id, user_id) values (p_video, auth.uid()) on conflict do nothing;
  insert into public.shelf_egress (month, bytes) values (m, v.size_bytes)
  on conflict (month) do update set bytes = public.shelf_egress.bytes + excluded.bytes;
  return 'ok';
end; $$;
revoke execute on function public.shelf_open(uuid) from public, anon;
grant execute on function public.shelf_open(uuid) to authenticated;

create or replace function public.shelf_viewed(p_video uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.shelf_views where video_id = p_video and user_id = auth.uid());
$$;
revoke execute on function public.shelf_viewed(uuid) from public, anon;
grant execute on function public.shelf_viewed(uuid) to authenticated;

-- Un fichier vidéo dont la publication a expiré ou a été supprimée devient « orphelin ».
-- N'importe quelle app de l'espace peut le supprimer (après 10 minutes, pour ne jamais
-- toucher une vidéo en cours d'envoi). Aucune Edge Function ni tâche planifiée n'est nécessaire.
-- (seulement pour les apps du même espace d'âge que l'auteur du fichier)
create or replace function public.video_orphan(p_name text)
returns boolean language sql security definer set search_path = public, storage stable as $$
  select exists (select 1 from storage.objects o where o.bucket_id = 'videos' and o.name = p_name and o.created_at < now() - interval '10 minutes')
     and not exists (select 1 from public.shelf_videos v where v.video_path = p_name or v.poster_path = p_name)
     and split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$'
     and (public.same_group(split_part(p_name, '/', 1)::uuid)
          or not exists (select 1 from public.profiles p where p.id = split_part(p_name, '/', 1)::uuid));
$$;
revoke execute on function public.video_orphan(text) from public, anon;
grant execute on function public.video_orphan(text) to authenticated;

-- Le fichier vidéo n'est lisible qu'après shelf_open (la miniature, elle, est toujours lisible)
drop policy if exists "vidéos : lecture si visible" on storage.objects;
create policy "vidéos : lecture si visible" on storage.objects
  for select to authenticated
  using (bucket_id = 'videos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
    or exists (select 1 from public.shelf_videos v where v.poster_path = storage.objects.name)
    or exists (select 1 from public.shelf_videos v where v.video_path = storage.objects.name
               and public.shelf_viewed(v.id))
    or public.video_orphan(name)));

-- ---------- 6. Nettoyage des fichiers ----------
drop policy if exists "vidéos : suppression" on storage.objects;
create policy "vidéos : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'videos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin() or public.video_orphan(name)));

-- Supprime les publications expirées et renvoie les fichiers orphelins à effacer (ceux de son espace)
create or replace function public.shelf_cleanup()
returns setof text language plpgsql security definer set search_path = public, storage as $$
begin
  delete from public.shelf_videos where expires_at <= now() and not public.video_under_review(id);
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'videos' and o.created_at < now() - interval '10 minutes'
      and not exists (select 1 from public.shelf_videos v where v.video_path = o.name or v.poster_path = o.name)
      and (storage.foldername(o.name))[1] ~ '^[0-9a-f-]{36}$'
      and ((storage.foldername(o.name))[1]::uuid = auth.uid() or public.is_admin()
           or public.same_group((storage.foldername(o.name))[1]::uuid)
           or not exists (select 1 from public.profiles p where p.id = (storage.foldername(o.name))[1]::uuid))
    limit 200;
end; $$;
revoke execute on function public.shelf_cleanup() from public, anon;
grant execute on function public.shelf_cleanup() to authenticated;

-- ---------- 7. Jauge pour l'admin ----------
create or replace function public.admin_storage()
returns table (photos bigint, videos bigint, budget bigint, egress_month bigint, egress_cap bigint, active_videos bigint)
language sql security definer set search_path = public, storage stable as $$
  select public.storage_used('photos'), public.storage_used('videos'), public.app_limit('storage_budget'),
         coalesce((select bytes from public.shelf_egress where month = date_trunc('month', now())::date), 0),
         public.app_limit('egress_month_video'),
         (select count(*) from public.shelf_videos where expires_at > now())
  where public.is_admin();
$$;
revoke execute on function public.admin_storage() from public, anon;
grant execute on function public.admin_storage() to authenticated;
