-- Auth onboarding schema for Shop Dashboard.
-- Run in Supabase SQL editor.

create extension if not exists "pgcrypto";

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  shop_name text not null,
  phone text not null,
  created_at timestamptz not null default now(),
  status text not null default 'pending'
);

-- Optional migration for existing databases that still have the legacy column:
-- alter table public.leads drop column if exists area;

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  token text unique not null,
  shop_id uuid not null references public.shops(id) on delete cascade,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id text unique not null,
  shop_id uuid not null references public.shops(id),
  role text not null default 'owner',
  created_at timestamptz not null default now()
);

create index if not exists leads_status_idx on public.leads(status);
create index if not exists invites_token_idx on public.invites(token);
create index if not exists invites_shop_id_idx on public.invites(shop_id);
create index if not exists users_auth_user_id_idx on public.users(auth_user_id);
create index if not exists users_shop_id_idx on public.users(shop_id);

-- Optional migration for existing databases that still use the old identity column:
-- alter table public.users rename column legacy_user_id to auth_user_id;
