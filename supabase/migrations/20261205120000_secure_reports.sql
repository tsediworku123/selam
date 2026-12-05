create table public.partner_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.reportss (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  case_id text not null unique check (case_id ~ '^[0-9]{8}$'),
  category text not null check (
    category in (
      'Physical violence',
      'Harassment / Online abuse',
      'Early / Forced marriage',
      'Other',
      'SOS EMERGENCY'
    )
  ),
  location text not null check (char_length(location) between 1 and 160),
  latitude double precision,
  longitude double precision,
  status text not null default 'Pending'
    check (status in ('Pending', 'In Progress', 'Resolved')),
  source text not null check (source in ('USSD', 'Flash SOS')),
  messages jsonb not null default '[]'::jsonb
    check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check (latitude is null or latitude between -90 and 90),
  check (longitude is null or longitude between -180 and 180),
  check (
    (source = 'Flash SOS' and category = 'SOS EMERGENCY')
    or (source = 'USSD' and category <> 'SOS EMERGENCY')
  )
);

create index reportss_created_at_idx on public.reportss (created_at desc);

create table public.report_status_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reportss (id) on delete cascade,
  changed_by uuid references auth.users (id) on delete set null,
  previous_status text not null
    check (previous_status in ('Pending', 'In Progress', 'Resolved')),
  new_status text not null
    check (new_status in ('Pending', 'In Progress', 'Resolved')),
  created_at timestamptz not null default now()
);

create index report_status_events_report_idx
  on public.report_status_events (report_id, created_at desc);

create table public.report_submission_limits (
  fingerprint_hash text primary key check (fingerprint_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count > 0)
);

create index report_submission_limits_window_idx
  on public.report_submission_limits (window_started_at);

alter table public.partner_members enable row level security;
alter table public.reportss enable row level security;
alter table public.report_status_events enable row level security;
alter table public.report_submission_limits enable row level security;

revoke all on public.partner_members from public, anon, authenticated;
revoke all on public.reportss from public, anon, authenticated;
revoke all on public.report_status_events from public, anon, authenticated;
revoke all on public.report_submission_limits from public, anon, authenticated;

grant select on public.partner_members to authenticated;
grant select (
  id,
  case_id,
  category,
  location,
  latitude,
  longitude,
  status,
  source,
  messages,
  created_at
) on public.reportss to authenticated;
grant update (status) on public.reportss to authenticated;
grant select on public.report_status_events to authenticated;
grant insert, select on public.reportss to service_role;

create policy "Partners can read their own membership"
  on public.partner_members
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Authorized partners can read reports"
  on public.reportss
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.partner_members
      where partner_members.user_id = (select auth.uid())
    )
  );

create policy "Authorized partners can update report status"
  on public.reportss
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.partner_members
      where partner_members.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.partner_members
      where partner_members.user_id = (select auth.uid())
    )
  );

create policy "Authorized partners can read report status history"
  on public.report_status_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.partner_members
      where partner_members.user_id = (select auth.uid())
    )
  );

create or replace function public.audit_report_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if not (
    (old.status = 'Pending' and new.status in ('In Progress', 'Resolved'))
    or (old.status = 'In Progress' and new.status = 'Resolved')
  ) then
    raise exception 'Invalid report status transition'
      using errcode = '23514';
  end if;

  insert into public.report_status_events (
    report_id,
    changed_by,
    previous_status,
    new_status
  )
  values (
    new.id,
    auth.uid(),
    old.status,
    new.status
  );

  return new;
end;
$$;

revoke all on function public.audit_report_status_change() from public, anon, authenticated;

create trigger reportss_status_audit_before_update
  before update of status on public.reportss
  for each row
  execute function public.audit_report_status_change();

create or replace function public.consume_report_submission_limit(
  p_fingerprint_hash text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_window_start timestamptz := now() - make_interval(secs => p_window_seconds);
begin
  if p_fingerprint_hash !~ '^[a-f0-9]{64}$'
    or p_max_requests < 1
    or p_max_requests > 100
    or p_window_seconds < 1
    or p_window_seconds > 3600
  then
    raise exception 'Invalid rate limit parameters';
  end if;

  delete from public.report_submission_limits
  where window_started_at < now() - interval '24 hours';

  insert into public.report_submission_limits as current_limit (
    fingerprint_hash,
    window_started_at,
    request_count
  )
  values (p_fingerprint_hash, now(), 1)
  on conflict (fingerprint_hash) do update
  set
    window_started_at = case
      when current_limit.window_started_at <= v_window_start then now()
      else current_limit.window_started_at
    end,
    request_count = case
      when current_limit.window_started_at <= v_window_start then 1
      else current_limit.request_count + 1
    end
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

revoke all on function public.consume_report_submission_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_report_submission_limit(text, integer, integer)
  to service_role;

alter table public.reportss replica identity full;

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reportss'
  ) then
    execute 'alter publication supabase_realtime add table public.reportss';
  end if;
end;
$$;
