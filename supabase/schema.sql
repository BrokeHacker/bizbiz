-- =====================================================================
-- BzzBzz : comptes joueurs, sauvegarde cloud, amis, classements.
-- À coller une fois dans Supabase → SQL Editor → Run.
-- =====================================================================

-- Profil public (visible dans les classements)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null default 'Moustique' check (char_length(pseudo) between 1 and 16),
  avatar text not null default 'classique',
  code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  stars int not null default 0,
  best int not null default 0,
  wins int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists profiles_stars on public.profiles (stars desc);
create index if not exists profiles_best on public.profiles (best desc);

-- Sauvegarde complète du jeu (privée)
create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  at bigint not null,
  updated_at timestamptz not null default now()
);

-- Amitiés (stockées dans les deux sens)
create table if not exists public.friends (
  user_id uuid references auth.users(id) on delete cascade,
  friend_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.friends enable row level security;

-- Profils : tout le monde lit (classement Monde), chacun n'écrit que le sien.
drop policy if exists "profils lisibles" on public.profiles;
create policy "profils lisibles" on public.profiles for select using (true);
drop policy if exists "mon profil" on public.profiles;
create policy "mon profil" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "maj mon profil" on public.profiles;
create policy "maj mon profil" on public.profiles for update using (auth.uid() = id);

-- Sauvegardes : uniquement la sienne.
drop policy if exists "ma sauvegarde" on public.saves;
create policy "ma sauvegarde" on public.saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Amis : on lit ses propres lignes ; l'ajout et le retrait passent par les fonctions ci-dessous.
drop policy if exists "mes amis" on public.friends;
create policy "mes amis" on public.friends for select using (auth.uid() = user_id);

-- Ajout d'ami par code (les deux sens d'un coup)
create or replace function public.add_friend(friend_code text) returns json
language plpgsql security definer set search_path = public as $$
declare f public.profiles;
begin
  select * into f from public.profiles where code = upper(trim(friend_code));
  if f.id is null then return json_build_object('error', 'Aucun joueur avec ce code.'); end if;
  if f.id = auth.uid() then return json_build_object('error', 'C’est ton propre code !'); end if;
  if exists (select 1 from public.friends where user_id = auth.uid() and friend_id = f.id) then
    return json_build_object('error', f.pseudo || ' est déjà ton ami.'); end if;
  insert into public.friends (user_id, friend_id) values (auth.uid(), f.id), (f.id, auth.uid()) on conflict do nothing;
  return json_build_object('profile', json_build_object('uid', f.id, 'pseudo', f.pseudo, 'avatar', f.avatar, 'code', f.code, 'stars', f.stars, 'best', f.best, 'wins', f.wins));
end $$;

create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.friends where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid());
$$;

-- Suppression du compte depuis le jeu (obligatoire pour l'App Store)
create or replace function public.delete_me() returns void
language sql security definer set search_path = public, auth as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.add_friend(text), public.remove_friend(uuid), public.delete_me() from public, anon;
grant execute on function public.add_friend(text), public.remove_friend(uuid), public.delete_me() to authenticated;

-- Droits d'accès via l'API (les nouveaux projets Supabase ne les donnent plus automatiquement)
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.saves to authenticated;
grant select on public.friends to authenticated;
