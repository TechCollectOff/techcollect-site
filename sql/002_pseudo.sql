-- =========================================================
-- TechCollect : mise à jour 002 (inscription par mail + pseudo)
-- À coller dans SQL Editor > New query > Run
-- =========================================================

-- Pseudo unique sans tenir compte des majuscules (Dash = dash)
create unique index if not exists profiles_pseudo_lower_idx on public.profiles (lower(pseudo));

-- Le profil garde le pseudo tel que l'utilisateur l'a écrit
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, pseudo)
  values (new.id, trim(new.raw_user_meta_data->>'pseudo'));
  return new;
end;
$$;

-- Indique seulement si un pseudo est libre (ne révèle ni mail ni autre info)
create or replace function public.pseudo_available(p text)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select not exists (select 1 from public.profiles where lower(pseudo) = lower(trim(p)));
$$;

grant execute on function public.pseudo_available(text) to anon, authenticated;
