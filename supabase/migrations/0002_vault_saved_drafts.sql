-- Phase 2: Store optional unsubmitted report drafts inside private vaults
-- Keeps browser storage completely empty while preserving user progress until submitted.

alter table public.evidence_vaults
  add column if not exists saved_draft jsonb;

notify pgrst, 'reload schema';
