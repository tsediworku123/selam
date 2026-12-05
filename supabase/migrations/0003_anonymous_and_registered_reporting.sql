-- Phase 3: Support both Anonymous and Registered User Reporting + Dashboard

-- 1. Extend reports table for anonymous vs registered reporting modes
alter table public.reports
  add column if not exists reporting_mode text not null default 'anonymous'
    check (reporting_mode in ('anonymous', 'registered')),
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists disclose_identity boolean not null default false,
  add column if not exists reporter_display_name text,
  add column if not exists safe_contact_method text
    check (safe_contact_method is null or safe_contact_method in ('none', 'phone', 'email', 'trusted_contact', 'in_person')),
  add column if not exists safe_contact_value text,
  add column if not exists assistance_requested boolean not null default false;

create index if not exists idx_reports_user_created
  on public.reports (user_id, created_at desc)
  where user_id is not null;

-- 2. Registered user optional profile & trusted emergency contacts
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_contact_method text
    check (preferred_contact_method is null or preferred_contact_method in ('none', 'phone', 'email', 'trusted_contact', 'in_person')),
  preferred_contact_value text,
  trusted_contacts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Secure correction / deletion requests for submitted reports
create table if not exists public.report_requests (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  request_type text not null check (request_type in ('correction', 'deletion')),
  reason text not null check (char_length(reason) >= 5 and char_length(reason) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'completed', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_report_requests_report
  on public.report_requests (report_id, created_at desc);

-- 4. Row Level Security for Registered Users (Anonymous reports remain invisible to direct queries)
alter table public.user_profiles enable row level security;
alter table public.report_requests enable row level security;

drop policy if exists "Registered user manage own profile" on public.user_profiles;
create policy "Registered user manage own profile"
  on public.user_profiles
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Registered user read own reports" on public.reports;
create policy "Registered user read own reports"
  on public.reports
  for select
  to authenticated
  using (auth.uid() = user_id and reporting_mode = 'registered');

drop policy if exists "Registered user read own status history" on public.report_status_history;
create policy "Registered user read own status history"
  on public.report_status_history
  for select
  to authenticated
  using (
    exists (
      select 1 from public.reports r
      where r.id = report_id
        and r.user_id = auth.uid()
        and r.reporting_mode = 'registered'
    )
  );

drop policy if exists "Registered user read own evidence links" on public.report_evidence;
create policy "Registered user read own evidence links"
  on public.report_evidence
  for select
  to authenticated
  using (
    exists (
      select 1 from public.reports r
      where r.id = report_id
        and r.user_id = auth.uid()
        and r.reporting_mode = 'registered'
    )
  );

drop policy if exists "Registered user read own requests" on public.report_requests;
create policy "Registered user read own requests"
  on public.report_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Registered user insert own requests" on public.report_requests;
create policy "Registered user insert own requests"
  on public.report_requests
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.reports r
      where r.id = report_id
        and r.user_id = auth.uid()
    )
  );

notify pgrst, 'reload schema';
