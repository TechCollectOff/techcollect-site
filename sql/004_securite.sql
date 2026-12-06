-- =========================================================
-- TechCollect : mise à jour 004 (renforcement de la sécurité)
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- ---------- 1. Amitiés : on ne peut QUE accepter une demande reçue ----------
-- Avant : le destinataire pouvait modifier les autres colonnes d'une demande.
create or replace function public.guard_friendship_update()
returns trigger language plpgsql as $$
begin
  if new.requester <> old.requester or new.addressee <> old.addressee or new.created_at <> old.created_at then
    raise exception 'modification interdite';
  end if;
  if not (old.status = 'pending' and new.status = 'accepted') then
    raise exception 'seule l''acceptation d''une demande est permise';
  end if;
  return new;
end; $$;
drop trigger if exists friendships_guard on public.friendships;
create trigger friendships_guard before update on public.friendships
  for each row execute function public.guard_friendship_update();

-- ---------- 2. « Est-ce mon ami ? » sans pouvoir interroger les relations des autres ----------
create or replace function public.is_my_friend(other uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid()))
  );
$$;
revoke execute on function public.is_my_friend(uuid) from public, anon;
grant execute on function public.is_my_friend(uuid) to authenticated;

drop policy if exists "appareils : visibles par les autres" on public.devices;
create policy "appareils : visibles par les autres" on public.devices
  for select to authenticated
  using (visibility = 'brocante' or (visibility = 'garage' and public.is_my_friend(user_id)));

drop policy if exists "messages : envoyer à un ami" on public.messages;
create policy "messages : envoyer à un ami" on public.messages
  for insert to authenticated with check (sender = auth.uid() and public.is_my_friend(recipient));

drop function if exists public.are_friends(uuid, uuid);

-- ---------- 3. Messages chiffrés de bout en bout ----------
-- Le contenu stocké en transit est chiffré par l'app : le serveur ne peut pas le lire.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) between 1 and 8000);

-- Anti-spam : 30 messages maximum par minute et par expéditeur
create or replace function public.limit_messages()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.messages where sender = new.sender and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'trop de messages, patiente une minute';
  end if;
  return new;
end; $$;
drop trigger if exists messages_rate on public.messages;
create trigger messages_rate before insert on public.messages for each row execute function public.limit_messages();

-- Clé publique de chiffrement de chaque utilisateur (la clé privée ne quitte jamais son appareil)
alter table public.profiles add column if not exists public_key jsonb;
revoke update on public.profiles from anon, authenticated;
grant update (public_key) on public.profiles to authenticated;
drop policy if exists "profil : modifier sa clé" on public.profiles;
create policy "profil : modifier sa clé" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- 4. Historique : seulement sur ses propres appareils ----------
drop policy if exists "historique : tout sur le sien" on public.device_events;
create policy "historique : tout sur le sien" on public.device_events
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.devices d where d.id = device_id and d.user_id = auth.uid()));

-- ---------- 5. Limites de taille (contre le remplissage abusif) ----------
alter table public.devices drop constraint if exists devices_sizes_check;
alter table public.devices add constraint devices_sizes_check check (
  char_length(model) <= 120 and char_length(coalesce(brand, '')) <= 80 and pg_column_size(specs) <= 16000
);
alter table public.device_events drop constraint if exists events_sizes_check;
alter table public.device_events add constraint events_sizes_check check (
  char_length(coalesce(description, '')) <= 2000 and pg_column_size(data) <= 4000
);
alter table public.custom_models drop constraint if exists custom_models_sizes_check;
alter table public.custom_models add constraint custom_models_sizes_check check (
  char_length(brand) between 1 and 80 and char_length(model) between 1 and 120
);
alter table public.profiles drop constraint if exists profiles_pseudo_check;
alter table public.profiles add constraint profiles_pseudo_check check (pseudo ~ '^[A-Za-z0-9_.-]{3,20}$');

-- ---------- 6. Photos : images uniquement, 5 Mo maximum ----------
update storage.buckets
set public = false,
    file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'photos';

-- ---------- 7. Rien n'est accessible sans être connecté ----------
revoke all on public.devices, public.device_events, public.app_opens, public.custom_models,
              public.friendships, public.likes, public.messages, public.profiles from anon;
-- (pseudo_available reste ouvert : il sert pendant l'inscription et ne répond que « libre / pris »)
