import { getSupabaseAdmin } from '@/lib/supabase/admin';
import {
  generateTrackingCredentials,
  hashSecret,
  normalizeSecretInput,
  verifySecret,
} from '@/lib/security/crypto';
import { writeAuditLog } from '@/lib/security/rate-limit';
import {
  CANONICAL_REPORT_CATEGORIES,
  validateReportInput,
  type ReportCategory,
  type ReportStatus,
  type SubmitReportInput,
} from '@/lib/reporting/types';

const MAX_FAILED_TRACK_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function listReportCategories(): Promise<ReportCategory[]> {
  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('report_categories')
      .select('id, slug, label, description, ussd_code')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return CANONICAL_REPORT_CATEGORIES;
    }

    return data.map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      label: row.label as string,
      description: row.description as string,
      ussdCode: row.ussd_code as string,
    }));
  } catch {
    return CANONICAL_REPORT_CATEGORIES;
  }
}

export async function submitReport(input: SubmitReportInput): Promise<{
  reportId: string;
  referenceCode: string;
  trackingPasscode: string;
  status: ReportStatus;
  attachedEvidenceCount: number;
  createdAt: string;
}> {
  const validation = validateReportInput(input);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const admin = getSupabaseAdmin();
  const channel = input.channel ?? 'web';

  // Resolve category row
  const { data: categoryRow, error: catError } = await admin
    .from('report_categories')
    .select('id, slug')
    .eq('slug', input.categorySlug)
    .eq('is_active', true)
    .single();

  if (catError || !categoryRow) {
    throw new Error('Selected incident category could not be verified.');
  }

  // Validate any attached vault evidence BEFORE creating the report
  const requestedEvidenceIds = Array.from(new Set(input.evidenceIds ?? []));
  if (requestedEvidenceIds.length > 0) {
    if (!input.vaultId) {
      throw new Error('Authorized vault session required to attach evidence.');
    }

    const { data: evidenceRows, error: evError } = await admin
      .from('vault_evidence')
      .select('id, vault_id, verification_status, scan_status, deleted_at')
      .in('id', requestedEvidenceIds);

    if (evError || !evidenceRows || evidenceRows.length !== requestedEvidenceIds.length) {
      throw new Error('One or more selected evidence items were not found.');
    }

    for (const row of evidenceRows) {
      if (row.vault_id !== input.vaultId || row.deleted_at !== null) {
        throw new Error('Unauthorized or deleted evidence item cannot be attached.');
      }
      if (row.verification_status !== 'verified' || row.scan_status !== 'clean') {
        throw new Error('Only verified, clean evidence items can be attached to a report.');
      }
    }
  }

  const { referenceCode, passcode } = generateTrackingCredentials();
  const { hash: passcodeHash, salt } = await hashSecret(passcode);

  const { data: reportRow, error: reportError } = await admin
    .from('reports')
    .insert({
      reference_code: referenceCode,
      channel,
      category_id: categoryRow.id,
      incident_summary: validation.cleanSummary,
      incident_timeframe: input.incidentTimeframe?.trim() || null,
      location_text: input.locationText?.trim() || null,
      immediate_danger: Boolean(input.immediateDanger),
      consent_given: true,
      status: 'submitted',
    })
    .select('id, reference_code, status, created_at')
    .single();

  if (reportError || !reportRow) {
    throw new Error(
      `Failed to record report submission (${reportError?.message ?? 'database error'}).`
    );
  }

  const reportId = reportRow.id as string;

  // Store hashed tracking credentials (never plaintext)
  const { error: credError } = await admin
    .from('report_tracking_credentials')
    .insert({
      report_id: reportId,
      reference_code: referenceCode,
      passcode_hash: passcodeHash,
      salt,
    });

  if (credError) {
    await admin.from('reports').delete().eq('id', reportId);
    throw new Error('Failed to issue secure tracking credentials.');
  }

  // Record initial status history
  await admin.from('report_status_history').insert({
    report_id: reportId,
    from_status: null,
    to_status: 'submitted',
    actor_type: channel === 'ussd' ? 'ussd' : 'system',
    note: 'Report received securely.',
  });

  // Link evidence ONLY after successful report creation
  let attachedCount = 0;
  if (requestedEvidenceIds.length > 0) {
    const linkRows = requestedEvidenceIds.map((evidenceId) => ({
      report_id: reportId,
      evidence_id: evidenceId,
    }));
    const { error: linkError } = await admin
      .from('report_evidence')
      .insert(linkRows);
    if (linkError) {
      throw new Error('Report was saved, but linking evidence failed.');
    }
    attachedCount = linkRows.length;
  }

  // Clear any saved unsubmitted draft inside the vault now that the formal report is submitted
  if (input.vaultId) {
    await admin
      .from('evidence_vaults')
      .update({ saved_draft: null, updated_at: new Date().toISOString() })
      .eq('id', input.vaultId);
  }

  await writeAuditLog({
    entityType: 'report',
    entityId: reportId,
    action: 'report_submitted',
    outcome: 'success',
    channel,
    metadata: {
      hasEvidence: attachedCount > 0,
      evidenceCount: attachedCount,
      immediateDanger: Boolean(input.immediateDanger),
    },
  });

  return {
    reportId,
    referenceCode,
    trackingPasscode: passcode,
    status: reportRow.status as ReportStatus,
    attachedEvidenceCount: attachedCount,
    createdAt: reportRow.created_at as string,
  };
}

export async function trackReportStatus(params: {
  referenceCode: string;
  passcode: string;
}): Promise<{
  referenceCode: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  evidenceCount: number;
  history: Array<{
    status: ReportStatus;
    note: string | null;
    createdAt: string;
  }>;
}> {
  const cleanRef = params.referenceCode.trim().toUpperCase();
  const cleanPasscode = normalizeSecretInput(params.passcode);

  if (!cleanRef || !cleanPasscode) {
    throw new Error('Invalid reference code or tracking passcode.');
  }

  const admin = getSupabaseAdmin();

  const { data: cred, error: credError } = await admin
    .from('report_tracking_credentials')
    .select('id, report_id, reference_code, passcode_hash, salt, failed_attempts, locked_until')
    .eq('reference_code', cleanRef)
    .single();

  if (credError || !cred) {
    await writeAuditLog({
      entityType: 'tracking',
      action: 'track_lookup_unknown',
      outcome: 'denied',
    });
    throw new Error('Invalid reference code or tracking passcode.');
  }

  if (cred.locked_until && new Date(cred.locked_until as string).getTime() > Date.now()) {
    throw new Error('Tracking temporarily locked due to repeated invalid attempts.');
  }

  const valid = await verifySecret(
    cleanPasscode,
    cred.passcode_hash as string,
    cred.salt as string
  );

  if (!valid) {
    const nextAttempts = (cred.failed_attempts as number) + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_TRACK_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
        : null;

    await admin
      .from('report_tracking_credentials')
      .update({
        failed_attempts: nextAttempts,
        locked_until: lockedUntil,
      })
      .eq('id', cred.id);

    await writeAuditLog({
      entityType: 'tracking',
      entityId: cred.report_id as string,
      action: 'track_lookup_invalid_passcode',
      outcome: 'denied',
    });

    throw new Error('Invalid reference code or tracking passcode.');
  }

  await admin
    .from('report_tracking_credentials')
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_checked_at: new Date().toISOString(),
    })
    .eq('id', cred.id);

  const { data: report, error: reportError } = await admin
    .from('reports')
    .select('id, reference_code, status, created_at, updated_at')
    .eq('id', cred.report_id)
    .single();

  if (reportError || !report) {
    throw new Error('Unable to load report status.');
  }

  const [{ data: historyRows }, { count: evidenceCount }] = await Promise.all([
    admin
      .from('report_status_history')
      .select('to_status, note, created_at')
      .eq('report_id', report.id)
      .order('created_at', { ascending: true }),
    admin
      .from('report_evidence')
      .select('id', { count: 'exact', head: true })
      .eq('report_id', report.id),
  ]);

  await writeAuditLog({
    entityType: 'tracking',
    entityId: report.id as string,
    action: 'track_lookup_success',
    outcome: 'success',
  });

  return {
    referenceCode: report.reference_code as string,
    status: report.status as ReportStatus,
    createdAt: report.created_at as string,
    updatedAt: report.updated_at as string,
    evidenceCount: evidenceCount ?? 0,
    history: (historyRows ?? []).map((h) => ({
      status: h.to_status as ReportStatus,
      note: (h.note as string | null) ?? null,
      createdAt: h.created_at as string,
    })),
  };
}
