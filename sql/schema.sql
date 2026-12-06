-- =========================================================
-- TechCollect : schéma de la base Supabase
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- Profils (pseudo lié au compte) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  pseudo      text not null unique,
  created_at  timestamptz not null default now()
);

-- Crée le profil automatiquement à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, pseudo)
  values (new.id, lower(new.raw_user_meta_data->>'pseudo'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Appareils ----------
create table if not exists public.devices (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade default auth.uid(),
  category         text not null check (category in
                     ('computer','iphone','android','ipod','mp3','console')),
  brand            text,
  model            text not null,
  condition        text,                 -- neuf, excellent, bon, usé, pour pièces
  specs            jsonb not null default '{}'::jsonb,  -- champs propres à chaque catégorie
  photo_path       text,                 -- chemin dans le bucket "photos"
  rarity_score     int check (rarity_score between 0 and 100),
  estimated_price  numeric(10,2),
  status           text not null default 'owned' check (status in ('owned','sold')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists devices_user_idx on public.devices(user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists devices_touch on public.devices;
create trigger devices_touch before update on public.devices
  for each row execute function public.touch_updated_at();

-- ---------- Historique des changements ----------
create table if not exists public.device_events (
  id          uuid primary key default gen_random_uuid(),
  device_id   uuid not null references public.devices(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  type        text not null check (type in
                ('damage','repair','sale','battery','software','other')),
  description text,
  data        jsonb not null default '{}'::jsonb,   -- ex : ancienne/nouvelle Battery Health, prix de vente
  created_at  timestamptz not null default now()
);
create index if not exists events_device_idx on public.device_events(device_id);

-- ---------- Connexions (pour le WrappedUp) : une ligne par jour d'ouverture ----------
create table if not exists public.app_opens (
  user_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day      date not null default current_date,
  primary key (user_id, day)
);

-- ---------- Modèles ajoutés par les utilisateurs (liste commune) ----------
create table if not exists public.custom_models (
  id          uuid primary key default gen_random_uuid(),
  category    text not null,
  brand       text not null,
  model       text not null,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (category, brand, model)
);

-- =========================================================
-- Sécurité (Row Level Security) : chacun ne voit que ses données
-- =========================================================
alter table public.profiles      enable row level security;
alter table public.devices       enable row level security;
alter table public.device_events enable row level security;
alter table public.app_opens     enable row level security;
alter table public.custom_models enable row level security;

create policy "profil : lecture du sien"  on public.profiles
  for select using (id = auth.uid());

create policy "appareils : tout sur les siens" on public.devices
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "historique : tout sur le sien" on public.device_events
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "connexions : les siennes" on public.app_opens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "modèles : lecture pour tous les connectés" on public.custom_models
  for select to authenticated using (true);
create policy "modèles : ajout par un connecté" on public.custom_models
  for insert to authenticated with check (created_by = auth.uid());

-- =========================================================
-- Stockage des photos (bucket privé, un dossier par utilisateur)
-- =========================================================
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

create policy "photos : lecture des siennes" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos : envoi dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos : suppression des siennes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
