-- =========================================================
-- TechCollect : mise à jour 003 (Cercle social, Brocante, messages)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- Pseudos visibles par les utilisateurs connectés (le mail, lui, reste privé) ----------
drop policy if exists "profil : lecture du sien" on public.profiles;
create policy "profils : lecture par les connectés" on public.profiles
  for select to authenticated using (true);

-- ---------- Visibilité des appareils ----------
-- grenier = personne · garage = amis seulement · brocante = tout le monde
alter table public.devices add column if not exists visibility text not null default 'garage'
  check (visibility in ('grenier', 'garage', 'brocante'));

-- ---------- Amitiés ----------
create table if not exists public.friendships (
  id          uuid primary key default gen_random_uuid(),
  requester   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  addressee   uuid not null references auth.users(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  check (requester <> addressee)
);
-- une seule relation par paire, dans un sens ou dans l'autre
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester, addressee), greatest(requester, addressee));

alter table public.friendships enable row level security;
create policy "amitiés : voir les siennes" on public.friendships
  for select to authenticated using (auth.uid() in (requester, addressee));
create policy "amitiés : envoyer une demande" on public.friendships
  for insert to authenticated with check (requester = auth.uid() and status = 'pending');
create policy "amitiés : accepter une demande reçue" on public.friendships
  for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid());
create policy "amitiés : retirer" on public.friendships
  for delete to authenticated using (auth.uid() in (requester, addressee));

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester = a and addressee = b) or (requester = b and addressee = a))
  );
$$;

-- ---------- Lecture des appareils des autres selon la visibilité ----------
create policy "appareils : visibles par les autres" on public.devices
  for select to authenticated
  using (visibility = 'brocante' or (visibility = 'garage' and public.are_friends(auth.uid(), user_id)));

-- Photos : visibles si l'appareil correspondant est visible
create policy "photos : lecture si appareil visible" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and exists (select 1 from public.devices d where d.photo_path = storage.objects.name));

-- ---------- Likes ----------
create table if not exists public.likes (
  device_id   uuid not null references public.devices(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (device_id, user_id)
);
alter table public.likes enable row level security;
create policy "likes : lecture" on public.likes for select to authenticated using (true);
create policy "likes : liker un appareil visible" on public.likes
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.devices d where d.id = device_id));
create policy "likes : retirer le sien" on public.likes
  for delete to authenticated using (user_id = auth.uid());

-- ---------- Messages privés (boîte de transit) ----------
-- Le serveur garde un message seulement jusqu'à sa livraison :
-- le destinataire le copie sur son appareil puis le supprime du serveur.
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  recipient   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index if not exists messages_recipient_idx on public.messages(recipient);
alter table public.messages enable row level security;
create policy "messages : envoyer à un ami" on public.messages
  for insert to authenticated with check (sender = auth.uid() and public.are_friends(sender, recipient));
create policy "messages : lire les siens reçus" on public.messages
  for select to authenticated using (recipient = auth.uid());
create policy "messages : supprimer après réception" on public.messages
  for delete to authenticated using (recipient = auth.uid());

-- Messages en direct
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.friendships;
exception when duplicate_object then null; end $$;
