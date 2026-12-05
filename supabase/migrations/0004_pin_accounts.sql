-- Phase 4: Username + 4-digit PIN Accounts integrated with Supabase Auth & /support access gate

create table if not exists public.pin_accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  username_normalized text not null unique
    check (char_length(username_normalized) >= 2 and char_length(username_normalized) <= 40),
  display_username text not null
    check (char_length(display_username) >= 2 and char_length(display_username) <= 40),
  pin_hash text not null,
  pin_salt text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pin_accounts_username
  on public.pin_accounts (username_normalized);

-- Keep pin_accounts strictly accessible via server service_role only.
-- Never expose pin_hash or pin_salt to browser/PostgREST clients.
alter table public.pin_accounts enable row level security;
