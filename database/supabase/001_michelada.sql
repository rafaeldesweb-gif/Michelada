create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  role text not null default 'USER' check (role in ('USER', 'BUSINESS', 'ADMIN', 'SUPERADMIN')),
  accepted_legal_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.media_assets enable row level security;

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select using (id = auth.uid());

drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists media_owner_read on public.media_assets;
create policy media_owner_read on public.media_assets for select using (owner_id = auth.uid());

drop policy if exists media_owner_insert on public.media_assets;
create policy media_owner_insert on public.media_assets for insert with check (owner_id = auth.uid());
