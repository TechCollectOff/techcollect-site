-- =========================================================
-- TechCollect : mise à jour 008 (signalements dans l'espace moins de 18 ans)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 1. Table des signalements ----------
create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target_user  uuid not null references public.profiles(id) on delete cascade,
  device_id    uuid references public.devices(id) on delete set null,
  device_label text,                       -- copie du nom du post, gardée même si le post est supprimé
  reason       text not null check (reason in
                 ('violence','sexuel','harcelement','infos_perso','danger','haine','arnaque','adulte','autre')),
  details      text check (char_length(details) <= 1000),
  quoted       text check (char_length(quoted) <= 4000),  -- messages joints volontairement par l'enfant
  status       text not null default 'open' check (status in ('open','done')),
  created_at   timestamptz not null default now()
);
create index if not exists reports_device_idx on public.reports(device_id) where device_id is not null;
create index if not exists reports_reporter_idx on public.reports(reporter, created_at);
create unique index if not exists reports_once_per_post on public.reports(reporter, device_id) where device_id is not null;
alter table public.reports enable row level security;

-- Valeurs imposées par la base : l'auteur, la date, l'état et le nom du post ne se falsifient pas
create or replace function public.guard_report_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.reporter := auth.uid();
  new.status := 'open';
  new.created_at := now();
  if new.device_id is not null then
    select trim(coalesce(d.brand, '') || ' ' || d.model) into new.device_label
    from public.devices d where d.id = new.device_id and d.user_id = new.target_user;
    if new.device_label is null then raise exception 'post introuvable'; end if;
  else
    new.device_label := null;
  end if;
  -- Anti-abus : 20 signalements par 24 h au maximum
  if (select count(*) from public.reports where reporter = auth.uid() and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'trop de signalements aujourd''hui, réessaie demain';
  end if;
  return new;
end; $$;
drop trigger if exists reports_guard on public.reports;
create trigger reports_guard before insert on public.reports
  for each row execute function public.guard_report_insert();

-- Vrai si le compte connecté est dans l'espace moins de 18 ans
create or replace function public.i_am_minor()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce(public.age_group(auth.uid()) = 'minor', false);
$$;
revoke execute on function public.i_am_minor() from public, anon;
grant execute on function public.i_am_minor() to authenticated;

-- Envoyer : seulement un mineur, sur quelqu'un de son espace qu'il peut voir, et sur un post visible
drop policy if exists "signalements : envoyer (mineurs)" on public.reports;
create policy "signalements : envoyer (mineurs)" on public.reports
  for insert to authenticated
  with check (
    public.i_am_minor()
    and target_user <> auth.uid()
    and public.same_group(target_user)
    and (device_id is null or exists (select 1 from public.devices d where d.id = device_id and d.user_id = target_user))
  );
-- Lire : ses propres signalements (pour masquer les posts signalés), et tout pour l'admin
drop policy if exists "signalements : lire" on public.reports;
create policy "signalements : lire" on public.reports
  for select to authenticated using (reporter = auth.uid() or public.is_admin());
-- Traiter et supprimer : admin uniquement
drop policy if exists "signalements : traiter (admin)" on public.reports;
create policy "signalements : traiter (admin)" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "signalements : supprimer (admin)" on public.reports;
create policy "signalements : supprimer (admin)" on public.reports
  for delete to authenticated using (public.is_admin());

revoke all on public.reports from anon, authenticated;
grant select, delete on public.reports to authenticated;
grant insert (target_user, device_id, reason, details, quoted) on public.reports to authenticated;
grant update (status) on public.reports to authenticated;

-- ---------- 2. Protection automatique ----------
-- Un post signalé disparaît tout de suite pour l'enfant qui l'a signalé,
-- et pour tout l'espace dès que 3 personnes différentes l'ont signalé (en attendant l'admin).
create or replace function public.report_hidden(p_device uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.reports where device_id = p_device and reporter = auth.uid())
      or (select count(distinct reporter) from public.reports where device_id = p_device and status = 'open') >= 3;
$$;
revoke execute on function public.report_hidden(uuid) from public, anon;
grant execute on function public.report_hidden(uuid) to authenticated;

drop policy if exists "appareils : visibles par les autres" on public.devices;
create policy "appareils : visibles par les autres" on public.devices
  for select to authenticated
  using (public.same_group(user_id)
         and (visibility = 'brocante' or (visibility = 'garage' and public.is_my_friend(user_id)))
         and not public.report_hidden(id));

-- Les photos suivent la même règle : la lecture des photos passe par la visibilité de l'appareil.

-- ---------- 3. Compteur pour l'admin ----------
create or replace function public.admin_open_reports()
returns bigint language sql security definer set search_path = public stable as $$
  select case when public.is_admin() then (select count(*) from public.reports where status = 'open') else 0 end;
$$;
revoke execute on function public.admin_open_reports() from public, anon;
grant execute on function public.admin_open_reports() to authenticated;
