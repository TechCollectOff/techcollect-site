-- =========================================================
-- TechCollect : mise à jour 011 (le ban IP + appareil fonctionne vraiment)
-- Problèmes corrigés :
--   - Si la personne utilisait la même connexion que l'admin (même box, ou test avec deux comptes
--     sur le même téléphone), le ban était refusé en entier : rien n'était bloqué.
--   - Si elle utilisait le même appareil que l'admin, l'admin aurait pu se bloquer lui-même.
--   - Une personne bannie pouvait recréer un compte sur le même appareil ou la même connexion.
-- Maintenant : on bloque tout ce qui peut l'être sans toucher l'admin, on dit ce qui a été bloqué,
-- l'admin n'est jamais bloqué, et un nouveau compte sur un appareil ou une connexion bannis est bloqué aussitôt.
-- À coller en une fois dans SQL Editor > New query > Run
-- =========================================================

-- Connexion et appareil actuels de l'admin (pour ne jamais les bloquer)
drop function if exists public.admin_ban_client(uuid, text);
create function public.admin_ban_client(target uuid, reason text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  c public.account_clients;
  me public.account_clients;
  v_pseudo text;
  v_ip text;
  v_device text;
  v_ip_now text := public.request_ip();
  notes text[] := '{}';
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if coalesce(trim(reason), '') = '' then raise exception 'le message de bannissement est obligatoire'; end if;
  select * into c from public.account_clients where user_id = target;
  select * into me from public.account_clients where user_id = auth.uid();
  select pseudo into v_pseudo from public.profiles where id = target;

  v_ip := c.ip;
  if v_ip is not null and (v_ip = v_ip_now or v_ip = me.ip) then
    v_ip := null;
    notes := array_append(notes, 'connexion non bloquée : c''est aussi la tienne'::text);
  elsif v_ip is null then
    notes := array_append(notes, 'connexion inconnue'::text);
  else
    notes := array_append(notes, 'connexion bloquée'::text);
  end if;

  v_device := c.device_id;
  if v_device is not null and v_device = me.device_id then
    v_device := null;
    notes := array_append(notes, 'appareil non bloqué : c''est aussi le tien'::text);
  elsif v_device is null then
    notes := array_append(notes, 'appareil inconnu'::text);
  else
    notes := array_append(notes, 'appareil bloqué'::text);
  end if;

  if v_ip is not null or v_device is not null then
    insert into public.banned_clients (ip, device_id, pseudo, reason, banned_by)
    values (v_ip, v_device, v_pseudo, trim(reason), auth.uid());
  end if;
  perform public.admin_ban(target, reason);
  return 'Compte supprimé · ' || array_to_string(notes, ' · ');
end; $$;
revoke execute on function public.admin_ban_client(uuid, text) from public, anon;
grant execute on function public.admin_ban_client(uuid, text) to authenticated;

-- L'admin n'est jamais considéré comme banni
create or replace function public.client_banned(p_device text default null)
returns boolean language sql security definer set search_path = public stable as $$
  select not coalesce((select is_admin from public.profiles where id = auth.uid()), false)
     and exists (
       select 1 from public.banned_clients b
       where (b.ip is not null and b.ip = public.request_ip())
          or (p_device is not null and b.device_id = p_device));
$$;
grant execute on function public.client_banned(text) to anon, authenticated;

-- À chaque ouverture : on enregistre la connexion ; si l'appareil ou la connexion sont bannis,
-- le nouveau compte est signalé comme banni (et sa nouvelle connexion ajoutée au blocage)
drop function if exists public.touch_client(text);
create function public.touch_client(p_device text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_ip text := public.request_ip(); hit public.banned_clients;
begin
  if auth.uid() is null then return false; end if;
  if p_device is not null and p_device !~ '^[a-zA-Z0-9-]{8,64}$' then p_device := null; end if;
  insert into public.account_clients (user_id, ip, device_id, seen_at)
  values (auth.uid(), v_ip, p_device, now())
  on conflict (user_id) do update set ip = coalesce(excluded.ip, account_clients.ip),
    device_id = coalesce(excluded.device_id, account_clients.device_id), seen_at = now();
  if public.is_admin() then return false; end if;
  select * into hit from public.banned_clients b
  where (v_ip is not null and b.ip = v_ip) or (p_device is not null and b.device_id = p_device)
  limit 1;
  if hit.id is null then return false; end if;
  -- Appareil banni utilisé depuis une nouvelle connexion : la nouvelle connexion est bloquée aussi
  if p_device is not null and hit.device_id = p_device and v_ip is not null
     and not exists (select 1 from public.banned_clients where ip = v_ip)
     and not exists (select 1 from public.account_clients a join public.profiles p on p.id = a.user_id where p.is_admin and a.ip = v_ip) then
    insert into public.banned_clients (ip, device_id, pseudo, reason, banned_by)
    values (v_ip, p_device, hit.pseudo, hit.reason, hit.banned_by);
  end if;
  return true;
end; $$;
revoke execute on function public.touch_client(text) from public, anon;
grant execute on function public.touch_client(text) to authenticated;
