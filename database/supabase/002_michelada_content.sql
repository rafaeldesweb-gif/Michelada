create table if not exists public.categories (
  id text primary key,
  name text not null unique,
  active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  category_id text references public.categories(id),
  description text not null default '',
  latitude numeric(10,7),
  longitude numeric(10,7),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.business_plans (
  id text primary key,
  name text not null,
  max_photos integer not null,
  max_banners integer not null,
  max_promo_cards integer not null,
  allows_gif boolean not null default false,
  allows_video boolean not null default false,
  allows_calls boolean not null default false,
  includes_internet boolean not null default false,
  price_usd_cents integer not null,
  active boolean not null default true
);

create table if not exists public.business_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  plan_id text not null references public.business_plans(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table if not exists public.business_media (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  storage_path text not null,
  mime_type text not null,
  media_kind text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.business_banners (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  media_id uuid not null references public.business_media(id) on delete cascade,
  title text not null,
  body text,
  active boolean not null default true,
  sort_order integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz
);

create table if not exists public.promo_cards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  body text not null,
  price_text text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.story_posts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  media_id uuid references public.media_assets(id) on delete set null,
  text text not null default '',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references auth.users(id),
  starts_at timestamptz not null,
  guests integer not null default 1,
  notes text,
  status text not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.delivery_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references auth.users(id),
  items jsonb not null,
  delivery_address text not null,
  total_usd_cents integer not null,
  status text not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.job_offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  description text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_offer_id uuid not null references public.job_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text,
  status text not null default 'PENDING',
  created_at timestamptz not null default now(),
  unique(job_offer_id, user_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'DIRECT',
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(conversation_id, user_id)
);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'TEXT',
  body text,
  storage_path text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.floating_ads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete set null,
  title text not null,
  body text,
  target_url text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

insert into public.categories(id, name, sort_order) values
  ('hospedaje', 'Hospedaje', 1), ('desayunos', 'Desayunos', 2), ('almuerzos', 'Almuerzos', 3),
  ('comidas', 'Comidas', 4), ('reservas', 'Reservas', 5), ('turismo', 'Turismo', 6),
  ('compras', 'Compras', 7), ('abarrotes', 'Abarrotes', 8), ('ferreteria', 'Ferretería', 9)
on conflict (id) do nothing;

insert into public.business_plans(id, name, max_photos, max_banners, max_promo_cards, allows_gif, allows_video, allows_calls, includes_internet, price_usd_cents) values
  ('seed', 'Semilla', 3, 1, 0, false, false, false, false, 500),
  ('brisa', 'Brisa', 8, 2, 0, false, false, false, false, 1000),
  ('coral', 'Coral', 12, 3, 10, true, false, false, true, 1800),
  ('turquesa', 'Turquesa', 18, 4, 15, true, true, false, true, 2800),
  ('sol-caribe', 'Sol Caribe', 30, 5, 20, true, true, true, true, 4500)
on conflict (id) do nothing;

alter table public.businesses enable row level security;
alter table public.business_plans enable row level security;
alter table public.business_subscriptions enable row level security;
alter table public.business_media enable row level security;
alter table public.business_banners enable row level security;
alter table public.promo_cards enable row level security;
alter table public.story_posts enable row level security;
alter table public.reservations enable row level security;
alter table public.delivery_orders enable row level security;
alter table public.job_offers enable row level security;
alter table public.job_applications enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.conversation_messages enable row level security;
alter table public.announcements enable row level security;
alter table public.floating_ads enable row level security;
alter table public.notifications enable row level security;

drop policy if exists businesses_public_read on public.businesses;
create policy businesses_public_read on public.businesses for select using (active = true);
drop policy if exists plans_public_read on public.business_plans;
create policy plans_public_read on public.business_plans for select using (active = true);
drop policy if exists business_owner_write on public.businesses;
create policy business_owner_write on public.businesses for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists media_owner_write on public.business_media;
create policy media_owner_write on public.business_media for all using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
drop policy if exists stories_public_read on public.story_posts;
create policy stories_public_read on public.story_posts for select using (expires_at > now());
drop policy if exists notifications_self_access on public.notifications;
create policy notifications_self_access on public.notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists reservations_self_access on public.reservations;
create policy reservations_self_access on public.reservations for all using (user_id = auth.uid() or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())) with check (user_id = auth.uid());
drop policy if exists delivery_orders_self_access on public.delivery_orders;
create policy delivery_orders_self_access on public.delivery_orders for all using (user_id = auth.uid() or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())) with check (user_id = auth.uid());
drop policy if exists conversation_member_read on public.conversations;
create policy conversation_member_read on public.conversations for select using (exists (select 1 from public.conversation_members m where m.conversation_id = id and m.user_id = auth.uid()));
drop policy if exists conversation_message_member_read on public.conversation_messages;
create policy conversation_message_member_read on public.conversation_messages for select using (exists (select 1 from public.conversation_members m where m.conversation_id = conversation_id and m.user_id = auth.uid()));
