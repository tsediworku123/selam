-- Phase 1: Discreet Evidence Vault & Secure Reporting Schema
-- Supports private evidence preservation separate from formal reporting,
-- plus multi-channel reporting readiness (web and future ussd).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Evidence Vaults (isolated from formal reports)
-- ---------------------------------------------------------------------------
create table if not exists public.evidence_vaults (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'active'
    check (status in ('active', 'locked', 'deleted')),
  saved_draft jsonb,
  retention_expires_at timestamptz not null default (now() + interval '180 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_accessed_at timestamptz
);

create index if not exists idx_evidence_vaults_status
  on public.evidence_vaults (status);

-- ---------------------------------------------------------------------------
-- 2. Vault Access & Recovery Credentials (one-way scrypt hashes only)
-- ---------------------------------------------------------------------------
create table if not exists public.evidence_access_credentials (
  id uuid primary key default gen_random_uuid(),
  vault_id uuid not null references public.evidence_vaults(id) on delete cascade,
  credential_type text not null
    check (credential_type in ('access_key', 'recovery_key')),
  key_prefix text not null,
  secret_hash text not null,
  salt text not null,
  status text not null default 'active'
    check (status in ('active', 'revoked', 'used')),
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists idx_evidence_access_credentials_lookup
  on public.evidence_access_credentials (credential_type, key_prefix, status);

create index if not exists idx_evidence_access_credentials_vault
  on public.evidence_access_credentials (vault_id);

-- ---------------------------------------------------------------------------
-- 3. Evidence Upload Sessions (tracks upload, verification, and retries)
-- ---------------------------------------------------------------------------
create table if not exists public.evidence_upload_sessions (
  id uuid primary key default gen_random_uuid(),
  vault_id uuid not null references public.evidence_vaults(id) on delete cascade,
  storage_bucket text not null default 'report-evidence',
  storage_path text not null unique,
  declared_mime_type text not null,
  detected_mime_type text,
  expected_size_bytes bigint not null check (expected_size_bytes > 0 and expected_size_bytes <= 52428800),
  actual_size_bytes bigint,
  expected_sha256 text not null check (expected_sha256 ~ '^[a-f0-9]{64}$'),
  actual_sha256 text,
  captured_via text not null default 'file_picker'
    check (captured_via in ('camera', 'microphone', 'file_picker')),
  status text not null default 'initiated'
    check (status in ('initiated', 'uploaded', 'verifying', 'verified', 'failed', 'expired')),
  failure_reason text,
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_evidence_upload_sessions_vault_status
  on public.evidence_upload_sessions (vault_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Vault Evidence (saved only after cloud & integrity verification)
-- ---------------------------------------------------------------------------
create table if not exists public.vault_evidence (
  id uuid primary key default gen_random_uuid(),
  vault_id uuid not null references public.evidence_vaults(id) on delete cascade,
  upload_session_id uuid not null unique references public.evidence_upload_sessions(id) on delete restrict,
  media_type text not null
    check (media_type in ('photo', 'video', 'audio', 'document')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  sha256_hash text not null check (sha256_hash ~ '^[a-f0-9]{64}$'),
  storage_bucket text not null default 'report-evidence',
  storage_path text not null unique,
  captured_via text not null
    check (captured_via in ('camera', 'microphone', 'file_picker')),
  label text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'failed')),
  scan_status text not null default 'pending'
    check (scan_status in ('pending', 'clean', 'quarantined', 'error')),
  local_cleanup_confirmed boolean not null default false,
  retention_until timestamptz not null default (now() + interval '180 days'),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_vault_evidence_vault_active
  on public.vault_evidence (vault_id, created_at desc)
  where deleted_at is null;

-- ---------------------------------------------------------------------------
-- 5. Report Categories (shared by Web and future USSD)
-- ---------------------------------------------------------------------------
create table if not exists public.report_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  description text not null,
  ussd_code text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.report_categories (slug, label, description, ussd_code, sort_order)
values
  ('physical-violence', 'Physical Violence', 'Physical harm, assault, or threats to bodily safety.', '1', 1),
  ('sexual-violence', 'Sexual Violence', 'Non-consensual sexual acts, coercion, or harassment.', '2', 2),
  ('psychological-abuse', 'Psychological Abuse', 'Intimidation, isolation, coercion, or ongoing emotional harm.', '3', 3),
  ('economic-abuse', 'Economic Abuse', 'Withholding money, documents, shelter, or basic resources.', '4', 4),
  ('digital-harassment', 'Digital Harassment', 'Stalking, threats, or non-consensual sharing via phone or online.', '5', 5),
  ('other', 'Other / Prefer Not to Say', 'Any other urgent situation where support or documentation is needed.', '6', 6)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 6. Reports (works with or without attached evidence)
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  channel text not null default 'web'
    check (channel in ('web', 'ussd')),
  category_id uuid not null references public.report_categories(id) on delete restrict,
  incident_summary text not null check (char_length(incident_summary) >= 5 and char_length(incident_summary) <= 4000),
  incident_timeframe text,
  location_text text,
  immediate_danger boolean not null default false,
  consent_given boolean not null default false check (consent_given = true),
  consent_at timestamptz not null default now(),
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'referred', 'resolved', 'closed')),
  retention_until timestamptz not null default (now() + interval '365 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_status_created
  on public.reports (status, created_at desc);

-- ---------------------------------------------------------------------------
-- 7. Report Evidence Link (created ONLY after successful report submission)
-- ---------------------------------------------------------------------------
create table if not exists public.report_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  evidence_id uuid not null references public.vault_evidence(id) on delete restrict,
  attached_at timestamptz not null default now(),
  unique (report_id, evidence_id)
);

create index if not exists idx_report_evidence_report
  on public.report_evidence (report_id);

-- ---------------------------------------------------------------------------
-- 8. Report Status History
-- ---------------------------------------------------------------------------
create table if not exists public.report_status_history (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  from_status text,
  to_status text not null
    check (to_status in ('submitted', 'under_review', 'referred', 'resolved', 'closed')),
  actor_type text not null default 'system'
    check (actor_type in ('system', 'responder', 'ussd')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_report_status_history_report
  on public.report_status_history (report_id, created_at asc);

-- ---------------------------------------------------------------------------
-- 9. Report Tracking Credentials (hashed passcode; never plaintext)
-- ---------------------------------------------------------------------------
create table if not exists public.report_tracking_credentials (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.reports(id) on delete cascade,
  reference_code text not null unique,
  passcode_hash text not null,
  salt text not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_checked_at timestamptz
);

-- ---------------------------------------------------------------------------
-- 10. Audit Logs (no sensitive content, no PII, no IPs)
-- ---------------------------------------------------------------------------
create table if not exists public.report_audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null
    check (entity_type in ('vault', 'evidence', 'report', 'tracking', 'ussd')),
  entity_id uuid,
  action text not null,
  outcome text not null
    check (outcome in ('success', 'denied', 'error')),
  channel text not null default 'web'
    check (channel in ('web', 'ussd', 'system')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_report_audit_logs_entity
  on public.report_audit_logs (entity_type, entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security (Default-deny for anon/authenticated; server routes use service_role)
-- ---------------------------------------------------------------------------
alter table public.evidence_vaults enable row level security;
alter table public.evidence_access_credentials enable row level security;
alter table public.evidence_upload_sessions enable row level security;
alter table public.vault_evidence enable row level security;
alter table public.report_categories enable row level security;
alter table public.reports enable row level security;
alter table public.report_evidence enable row level security;
alter table public.report_status_history enable row level security;
alter table public.report_tracking_credentials enable row level security;
alter table public.report_audit_logs enable row level security;

-- Public read access ONLY for active report categories
drop policy if exists "Allow read active categories" on public.report_categories;
create policy "Allow read active categories"
  on public.report_categories
  for select
  to anon, authenticated
  using (is_active = true);

-- Explicitly deny direct client access to all sensitive tables
drop policy if exists "Deny direct access evidence_vaults" on public.evidence_vaults;
create policy "Deny direct access evidence_vaults"
  on public.evidence_vaults for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access evidence_access_credentials" on public.evidence_access_credentials;
create policy "Deny direct access evidence_access_credentials"
  on public.evidence_access_credentials for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access evidence_upload_sessions" on public.evidence_upload_sessions;
create policy "Deny direct access evidence_upload_sessions"
  on public.evidence_upload_sessions for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access vault_evidence" on public.vault_evidence;
create policy "Deny direct access vault_evidence"
  on public.vault_evidence for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access reports" on public.reports;
create policy "Deny direct access reports"
  on public.reports for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access report_evidence" on public.report_evidence;
create policy "Deny direct access report_evidence"
  on public.report_evidence for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access report_status_history" on public.report_status_history;
create policy "Deny direct access report_status_history"
  on public.report_status_history for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access report_tracking_credentials" on public.report_tracking_credentials;
create policy "Deny direct access report_tracking_credentials"
  on public.report_tracking_credentials for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny direct access report_audit_logs" on public.report_audit_logs;
create policy "Deny direct access report_audit_logs"
  on public.report_audit_logs for all to anon, authenticated using (false) with check (false);

-- ---------------------------------------------------------------------------
-- Private Supabase Storage Bucket: report-evidence
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-evidence',
  'report-evidence',
  false,
  52428800,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'application/pdf'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Note: Supabase enables RLS on storage.objects by default and denies anon/authenticated
-- access unless a permissive policy explicitly grants it. Keeping public = false with no
-- permissive storage.objects policies for 'report-evidence' enforces private-only access
-- via short-lived server-signed URLs without requiring storage.objects table ownership.

notify pgrst, 'reload schema';
