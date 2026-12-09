-- =========================================================
-- BACKSPACE : base de données (version 1 : posts texte, j'aime, signalements, admin)
-- Même projet Supabase que TechCollect : les comptes (profiles, âge, admin, bannissements,
-- bannissement IP / appareil, accord parental) sont ceux de TechCollect.
-- À coller en une fois dans SQL Editor > New query > Run.
--
-- Principe : les tables Backspace ne sont lisibles par PERSONNE directement.
-- Tout passe par des fonctions qui ne renvoient jamais l'auteur d'un post ni l'auteur d'un j'aime.
-- =========================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- 0. Clé secrète des UID (générée une fois, jamais lisible) ----------
create table if not exists public.bs_secret (
  id int primary key default 1 check (id = 1),
  k  bytea not null default extensions.gen_random_bytes(32)
);
insert into public.bs_secret default values on conflict do nothing;
alter table public.bs_secret enable row level security;
revoke all on public.bs_secret from anon, authenticated;

-- ---------- 1. Tables ----------
-- Comptes qui ont rejoint Backspace (et version des conditions acceptée)
create table if not exists public.bs_members (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  joined_at     timestamptz not null default now(),
  terms_version int not null,
  terms_at      timestamptz not null default now()
);

create table if not exists public.bs_posts (
  id         uuid primary key default gen_random_uuid(),
  author     uuid not null references auth.users(id) on delete cascade,
  space      text not null check (space in ('minor', 'adult')),
  body       text not null check (char_length(body) between 1 and 500),
  uid_tag    text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  hidden     boolean not null default false,   -- caché pour tout l'espace (3 signalements)
  removed    boolean not null default false    -- retiré (par l'auteur alors qu'il est signalé, ou par l'admin)
);
create index if not exists bs_posts_feed_idx on public.bs_posts(space, created_at desc);
create index if not exists bs_posts_author_idx on public.bs_posts(author, created_at desc);

create table if not exists public.bs_likes (
  post_id    uuid not null references public.bs_posts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists bs_likes_user_idx on public.bs_likes(user_id, created_at);

create table if not exists public.bs_reports (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.bs_posts(id) on delete cascade,
  reporter   uuid not null references auth.users(id) on delete cascade,
  cause      text not null check (cause in ('harcelement', 'sexuel', 'violence', 'haine', 'perso', 'illegal', 'arnaque', 'spam', 'autre')),
  status     text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter)
);
create index if not exists bs_reports_open_idx on public.bs_reports(status, created_at);
create index if not exists bs_reports_reporter_idx on public.bs_reports(reporter, created_at);

-- Données de connexion gardées un an (obligation légale des hébergeurs), lisibles par personne via l'API
create table if not exists public.bs_connexions (
  user_id uuid not null references auth.users(id) on delete cascade,
  ip      text,
  at      timestamptz not null default now()
);
create index if not exists bs_connexions_user_idx on public.bs_connexions(user_id, at desc);

do $$ declare t text; begin
  foreach t in array array['bs_members', 'bs_posts', 'bs_likes', 'bs_reports', 'bs_connexions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- 2. Âge, espace et droits ----------
create or replace function public.bs_age(p_user uuid)
returns int language sql security definer set search_path = public stable as $$
  select extract(year from now())::int - birth_year from public.profiles where id = p_user;
$$;
create or replace function public.bs_space(p_user uuid)
returns text language sql security definer set search_path = public stable as $$
  select case when public.bs_age(p_user) is null then null when public.bs_age(p_user) < 18 then 'minor' else 'adult' end;
$$;
-- Peut publier, aimer : membre, 13 ans ou plus, et accord parental validé sous 15 ans
create or replace function public.bs_can_write(p_user uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.bs_members m where m.user_id = p_user)
     and exists (select 1 from public.profiles p where p.id = p_user
                 and (p.is_admin or (p.birth_year is not null
                      and extract(year from now())::int - p.birth_year >= 13
                      and (extract(year from now())::int - p.birth_year >= 15 or p.age_verified_at is not null)))
                 and (p.paused_until is null or p.paused_until < now()));
$$;
revoke execute on function public.bs_age(uuid) from public, anon, authenticated;
revoke execute on function public.bs_space(uuid) from public, anon, authenticated;
revoke execute on function public.bs_can_write(uuid) from public, anon, authenticated;

-- UID affiché : HMAC(clé secrète, compte + post), différent à chaque post, impossible à relier
create or replace function public.bs_uid(p_author uuid, p_post uuid)
returns text language sql security definer set search_path = public, extensions stable as $$
  select '0x' || upper(substr(h, 1, 4) || '·' || substr(h, 5, 4) || '·' || substr(h, 9, 4))
  from (select encode(extensions.hmac(convert_to(p_author::text || ':' || p_post::text, 'UTF8'), (select k from public.bs_secret where id = 1), 'sha256'), 'hex') as h) x;
$$;
revoke execute on function public.bs_uid(uuid, uuid) from public, anon, authenticated;

-- ---------- 3. Mon compte ----------
create or replace function public.bs_me()
returns table (pseudo text, age int, space text, is_admin boolean, member boolean, terms_version int,
               can_write boolean, needs_parent boolean, too_young boolean, parent_status text, has_techcollect boolean, joined_at timestamptz)
language sql security definer set search_path = public stable as $$
  select p.pseudo, public.bs_age(p.id), public.bs_space(p.id), p.is_admin,
         m.user_id is not null, m.terms_version, public.bs_can_write(p.id),
         (public.bs_age(p.id) between 13 and 14 and p.age_verified_at is null and not p.is_admin),
         (coalesce(public.bs_age(p.id), 0) < 13 and not p.is_admin),
         (select r.status from public.age_parent_requests r where r.user_id = p.id order by r.created_at desc limit 1),
         exists (select 1 from public.devices d where d.user_id = p.id),
         m.joined_at
  from public.profiles p left join public.bs_members m on m.user_id = p.id
  where p.id = auth.uid();
$$;
revoke execute on function public.bs_me() from public, anon;
grant execute on function public.bs_me() to authenticated;

-- Rejoindre Backspace (ou accepter une nouvelle version des conditions)
create or replace function public.bs_join(p_terms int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if p_terms is null or p_terms < 1 then raise exception 'conditions invalides'; end if;
  if coalesce(public.bs_age(auth.uid()), 0) < 13 and not public.is_admin() then
    raise exception 'Backspace est réservé aux 13 ans et plus';
  end if;
  insert into public.bs_members (user_id, terms_version) values (auth.uid(), p_terms)
  on conflict (user_id) do update set terms_version = greatest(bs_members.terms_version, excluded.terms_version), terms_at = now();
end; $$;
revoke execute on function public.bs_join(int) from public, anon;
grant execute on function public.bs_join(int) to authenticated;

-- Trace de connexion (au plus une ligne par heure, ou si l'IP change)
create or replace function public.bs_touch()
returns void language plpgsql security definer set search_path = public as $$
declare v_ip text := public.request_ip(); last public.bs_connexions;
begin
  if auth.uid() is null then return; end if;
  select * into last from public.bs_connexions where user_id = auth.uid() order by at desc limit 1;
  if last.at is null or last.at < now() - interval '1 hour' or last.ip is distinct from v_ip then
    insert into public.bs_connexions (user_id, ip) values (auth.uid(), v_ip);
  end if;
end; $$;
revoke execute on function public.bs_touch() from public, anon;
grant execute on function public.bs_touch() to authenticated;

-- ---------- 4. Fil, publication, j'aime ----------
create or replace function public.bs_feed(p_before timestamptz default null)
returns table (id uuid, uid_tag text, body text, created_at timestamptz, expires_at timestamptz, likes int, liked boolean, mine boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.uid_tag, p.body, p.created_at, p.expires_at,
         (select count(*)::int from public.bs_likes l where l.post_id = p.id),
         exists (select 1 from public.bs_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         p.author = auth.uid()
  from public.bs_posts p
  where exists (select 1 from public.bs_members m where m.user_id = auth.uid())
    and p.space = public.bs_space(auth.uid())
    and p.expires_at > now() and not p.removed
    and (not p.hidden or p.author = auth.uid())
    and not exists (select 1 from public.bs_reports r where r.post_id = p.id and r.reporter = auth.uid())
    and (p_before is null or p.created_at < p_before)
  order by p.created_at desc
  limit 50;
$$;
revoke execute on function public.bs_feed(timestamptz) from public, anon;
grant execute on function public.bs_feed(timestamptz) to authenticated;

create or replace function public.bs_post_create(p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_body text := trim(p_body);
begin
  if not public.bs_can_write(auth.uid()) then raise exception 'tu ne peux pas encore publier'; end if;
  if v_body is null or char_length(v_body) = 0 then raise exception 'le post est vide'; end if;
  if char_length(v_body) > 500 then raise exception '500 caractères maximum'; end if;
  if v_body ~ '(^|[^[:alnum:]_&/])#[[:alnum:]_]' then raise exception 'les hashtags ne sont pas autorisés sur Backspace'; end if;
  if (select count(*) from public.bs_posts where author = auth.uid() and created_at > now() - interval '24 hours') >= 5 then
    raise exception '5 posts maximum par 24 heures';
  end if;
  insert into public.bs_posts (id, author, space, body, uid_tag)
  values (v_id, auth.uid(), public.bs_space(auth.uid()), v_body, public.bs_uid(auth.uid(), v_id));
  return v_id;
end; $$;
revoke execute on function public.bs_post_create(text) from public, anon;
grant execute on function public.bs_post_create(text) to authenticated;

-- Supprimer son post avant la fin (s'il est signalé, il reste visible pour l'admin seulement)
create or replace function public.bs_post_delete(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.bs_reports where post_id = p_id and status = 'open') then
    update public.bs_posts set removed = true where id = p_id and author = auth.uid();
  else
    delete from public.bs_posts where id = p_id and author = auth.uid();
  end if;
end; $$;
revoke execute on function public.bs_post_delete(uuid) from public, anon;
grant execute on function public.bs_post_delete(uuid) to authenticated;

create or replace function public.bs_like(p_id uuid, p_on boolean)
returns int language plpgsql security definer set search_path = public as $$
declare p public.bs_posts;
begin
  if not public.bs_can_write(auth.uid()) then raise exception 'tu ne peux pas encore aimer de posts'; end if;
  select * into p from public.bs_posts where id = p_id;
  if p.id is null or p.removed or p.hidden or p.expires_at <= now() or p.space <> public.bs_space(auth.uid()) then
    raise exception 'post introuvable';
  end if;
  if p.author = auth.uid() then raise exception 'tu ne peux pas aimer ton propre post'; end if;
  if p_on then
    if (select count(*) from public.bs_likes where user_id = auth.uid() and created_at > now() - interval '24 hours') >= 200 then
      raise exception '200 j''aime maximum par 24 heures';
    end if;
    insert into public.bs_likes (post_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
  else
    delete from public.bs_likes where post_id = p_id and user_id = auth.uid();
  end if;
  return (select count(*)::int from public.bs_likes where post_id = p_id);
end; $$;
revoke execute on function public.bs_like(uuid, boolean) from public, anon;
grant execute on function public.bs_like(uuid, boolean) to authenticated;

create or replace function public.bs_my_posts()
returns table (id uuid, uid_tag text, body text, created_at timestamptz, expires_at timestamptz, likes int, hidden boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.uid_tag, p.body, p.created_at, p.expires_at,
         (select count(*)::int from public.bs_likes l where l.post_id = p.id), p.hidden
  from public.bs_posts p
  where p.author = auth.uid() and p.expires_at > now() and not p.removed
  order by p.created_at desc;
$$;
revoke execute on function public.bs_my_posts() from public, anon;
grant execute on function public.bs_my_posts() to authenticated;

-- ---------- 5. Signalements ----------
create or replace function public.bs_report(p_id uuid, p_cause text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.bs_posts;
begin
  if not exists (select 1 from public.bs_members where user_id = auth.uid()) then raise exception 'non membre'; end if;
  select * into p from public.bs_posts where id = p_id;
  if p.id is null or p.space <> public.bs_space(auth.uid()) then raise exception 'post introuvable'; end if;
  if p.author = auth.uid() then raise exception 'tu ne peux pas signaler ton propre post'; end if;
  if (select count(*) from public.bs_reports where reporter = auth.uid() and created_at > now() - interval '24 hours') >= 20 then
    raise exception '20 signalements maximum par 24 heures';
  end if;
  insert into public.bs_reports (post_id, reporter, cause) values (p_id, auth.uid(), p_cause) on conflict do nothing;
  if (select count(*) from public.bs_reports where post_id = p_id and status = 'open') >= 3 then
    update public.bs_posts set hidden = true where id = p_id;
  end if;
end; $$;
revoke execute on function public.bs_report(uuid, text) from public, anon;
grant execute on function public.bs_report(uuid, text) to authenticated;

-- ---------- 6. Administration (compte admin de TechCollect, « dash ») ----------
create or replace function public.bs_admin_reports()
returns table (post_id uuid, uid_tag text, body text, space text, created_at timestamptz, expires_at timestamptz,
               hidden boolean, removed boolean, author uuid, author_pseudo text, author_age int,
               reports int, causes text[], last_report timestamptz, author_posts_24h int)
language sql security definer set search_path = public stable as $$
  select p.id, p.uid_tag, p.body, p.space, p.created_at, p.expires_at, p.hidden, p.removed,
         p.author, pr.pseudo, public.bs_age(p.author),
         count(r.id)::int, array_agg(distinct r.cause), max(r.created_at),
         (select count(*)::int from public.bs_posts q where q.author = p.author and q.created_at > now() - interval '24 hours')
  from public.bs_reports r
  join public.bs_posts p on p.id = r.post_id
  left join public.profiles pr on pr.id = p.author
  where public.is_admin() and r.status = 'open'
  group by p.id, pr.pseudo
  order by max(r.created_at) desc;
$$;
revoke execute on function public.bs_admin_reports() from public, anon;
grant execute on function public.bs_admin_reports() to authenticated;

-- Autres posts d'un auteur (pour juger d'un comportement), réservés à l'admin
create or replace function public.bs_admin_author_posts(p_author uuid)
returns table (id uuid, uid_tag text, body text, created_at timestamptz, removed boolean)
language sql security definer set search_path = public stable as $$
  select id, uid_tag, body, created_at, removed from public.bs_posts
  where public.is_admin() and author = p_author order by created_at desc limit 20;
$$;
revoke execute on function public.bs_admin_author_posts(uuid) from public, anon;
grant execute on function public.bs_admin_author_posts(uuid) to authenticated;

-- 'delete' : supprime le post ; 'dismiss' : classe sans suite (le post redevient visible)
create or replace function public.bs_admin_post(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if p_action = 'delete' then
    delete from public.bs_posts where id = p_id;
  elsif p_action = 'dismiss' then
    update public.bs_reports set status = 'done' where post_id = p_id;
    update public.bs_posts set hidden = false where id = p_id;
  else raise exception 'action inconnue'; end if;
end; $$;
revoke execute on function public.bs_admin_post(uuid, text) from public, anon;
grant execute on function public.bs_admin_post(uuid, text) to authenticated;

-- Nombre de signalements en attente (badge de l'admin)
create or replace function public.bs_admin_badge()
returns int language sql security definer set search_path = public stable as $$
  select case when public.is_admin() then (select count(distinct post_id)::int from public.bs_reports where status = 'open') else 0 end;
$$;
revoke execute on function public.bs_admin_badge() from public, anon;
grant execute on function public.bs_admin_badge() to authenticated;
-- Bannir : fonctions existantes de TechCollect, public.admin_ban (compte) et public.admin_ban_client (compte + IP + appareil)

-- ---------- 7. Accord parental (13 et 14 ans) ----------
-- Appelée par l'Edge Function « bs-parent-consent » (clé service) ; la réponse du parent passe par
-- public.parent_request_answer (TechCollect), qui valide le compte (age_verified_at).
create or replace function public.bs_parent_request_create(p_user uuid, p_email text, p_token_hash text)
returns text language plpgsql security definer set search_path = public as $$
declare v_age int := public.bs_age(p_user);
begin
  if v_age is null or v_age < 13 then return 'Backspace est réservé aux 13 ans et plus'; end if;
  if v_age >= 15 then return 'pas besoin d''accord parental à partir de 15 ans'; end if;
  if exists (select 1 from public.profiles where id = p_user and age_verified_at is not null) then return 'déjà validé'; end if;
  if (select count(*) from public.age_parent_requests where user_id = p_user and created_at > now() - interval '24 hours') >= 3 then
    return 'trop de demandes, réessaie demain';
  end if;
  update public.age_parent_requests set status = 'expired' where user_id = p_user and status = 'pending';
  insert into public.age_parent_requests (user_id, parent_email, token_hash) values (p_user, lower(trim(p_email)), p_token_hash);
  return 'ok';
end; $$;
revoke execute on function public.bs_parent_request_create(uuid, text, text) from public, anon, authenticated;
grant execute on function public.bs_parent_request_create(uuid, text, text) to service_role;

-- ---------- 8. Nettoyage automatique (toutes les 10 minutes) ----------
create or replace function public.bs_cleanup()
returns void language plpgsql security definer set search_path = public as $$
begin
  -- posts expirés, sauf ceux qui attendent une décision de l'admin
  delete from public.bs_posts p where p.expires_at < now()
    and not exists (select 1 from public.bs_reports r where r.post_id = p.id and r.status = 'open');
  delete from public.bs_connexions where at < now() - interval '1 year';
end; $$;
revoke execute on function public.bs_cleanup() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobname) from cron.job where jobname = 'bs-cleanup';
  perform cron.schedule('bs-cleanup', '*/10 * * * *', 'select public.bs_cleanup()');
exception when others then
  raise notice 'pg_cron indisponible, nettoyage non programmé : %', sqlerrm;
end $$;


-- ---------- 9. Supprimer son compte (droit à l'effacement) ----------
-- Efface le compte et tout ce qui y est lié (posts, j'aime, signalements envoyés, données TechCollect).
-- Les données de connexion sont effacées avec le compte.
create or replace function public.bs_delete_me()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if public.is_admin() then raise exception 'le compte administrateur ne peut pas être supprimé depuis l''app'; end if;
  delete from auth.users where id = auth.uid();
end; $$;
revoke execute on function public.bs_delete_me() from public, anon;
grant execute on function public.bs_delete_me() to authenticated;

-- Vérification : doit afficher la tâche « bs-cleanup »
select jobname, schedule from cron.job where jobname = 'bs-cleanup';
