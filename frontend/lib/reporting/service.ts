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
  type ReportingMode,
  type SafeContactMethod,
  type SubmitReportInput,
} from '@/lib/reporting/types';

const MAX_FAILED_TRACK_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export type TrustedContact = {
  name: string;
  relationship: string;
  contact: string;
};

export type RegisteredUserProfile = {
  displayName: string;
  preferredContactMethod: SafeContactMethod;
  preferredContactValue: string;
  trustedContacts: TrustedContact[];
};

export type DashboardReportSummary = {
  id: string;
  referenceCode: string;
  categoryLabel: string;
  categorySlug: string;
  status: ReportStatus;
  incidentSummary: string;
  incidentTimeframe: string | null;
  locationText: string | null;
  immediateDanger: boolean;
  assistanceRequested: boolean;
  discloseIdentity: boolean;
  safeContactMethod: SafeContactMethod | null;
  hasEvidence: boolean;
  evidenceCount: number;
  createdAt: string;
  updatedAt: string;
  history: Array<{
    status: ReportStatus;
    note: string | null;
    createdAt: string;
  }>;
  requests: Array<{
    id: string;
    requestType: 'correction' | 'deletion';
    reason: string;
    status: string;
    createdAt: string;
  }>;
};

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
  reportingMode: ReportingMode;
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
  const reportingMode: ReportingMode = input.reportingMode ?? 'anonymous';
  const resolvedUserId = reportingMode === 'registered' ? input.userId ?? null : null;
  const discloseIdentity =
    reportingMode === 'registered' && Boolean(resolvedUserId)
      ? Boolean(input.discloseIdentity)
      : false;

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

  const safeContactMethod: SafeContactMethod =
    input.safeContactMethod ?? 'none';
  const cleanContactValue =
    safeContactMethod === 'none' || safeContactMethod === 'in_person'
      ? null
      : input.safeContactValue?.trim().slice(0, 160) || null;
  const cleanDisplayName =
    reportingMode === 'registered' && discloseIdentity
      ? input.reporterDisplayName?.trim().slice(0, 120) || null
      : null;

  const { data: reportRow, error: reportError } = await admin
    .from('reports')
    .insert({
      reference_code: referenceCode,
      channel,
      reporting_mode: reportingMode,
      user_id: resolvedUserId,
      disclose_identity: discloseIdentity,
      reporter_display_name: cleanDisplayName,
      safe_contact_method: safeContactMethod,
      safe_contact_value: cleanContactValue,
      assistance_requested: Boolean(input.assistanceRequested),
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
      reportingMode,
      hasEvidence: attachedCount > 0,
      evidenceCount: attachedCount,
      immediateDanger: Boolean(input.immediateDanger),
      discloseIdentity,
    },
  });

  return {
    reportId,
    reportingMode,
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
      .select('to_status, note, created_at, actor_type')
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
      // Never expose internal responder notes on anonymous tracking
      note:
        h.actor_type === 'responder'
          ? 'Status updated by review team.'
          : ((h.note as string | null) ?? null),
      createdAt: h.created_at as string,
    })),
  };
}

export async function listRegisteredUserReports(
  userId: string
): Promise<DashboardReportSummary[]> {
  const admin = getSupabaseAdmin();

  const { data: reportRows, error } = await admin
    .from('reports')
    .select(
      'id, reference_code, category_id, status, incident_summary, incident_timeframe, location_text, immediate_danger, assistance_requested, disclose_identity, safe_contact_method, created_at, updated_at'
    )
    .eq('user_id', userId)
    .eq('reporting_mode', 'registered')
    .order('created_at', { ascending: false });

  if (error || !reportRows || reportRows.length === 0) {
    return [];
  }

  const categories = await listReportCategories();
  const categoryById = new Map(categories.map((c) => [c.id ?? c.slug, c]));

  const reportIds = reportRows.map((r) => r.id as string);

  const [{ data: historyRows }, { data: evidenceRows }, { data: requestRows }] =
    await Promise.all([
      admin
        .from('report_status_history')
        .select('report_id, to_status, note, actor_type, created_at')
        .in('report_id', reportIds)
        .order('created_at', { ascending: true }),
      admin
        .from('report_evidence')
        .select('report_id')
        .in('report_id', reportIds),
      admin
        .from('report_requests')
        .select('id, report_id, request_type, reason, status, created_at')
        .in('report_id', reportIds)
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

  const evidenceCountByReport = new Map<string, number>();
  for (const row of evidenceRows ?? []) {
    const rid = row.report_id as string;
    evidenceCountByReport.set(rid, (evidenceCountByReport.get(rid) ?? 0) + 1);
  }

  return reportRows.map((r) => {
    const rid = r.id as string;
    const cat = categoryById.get(r.category_id as string);
    const evCount = evidenceCountByReport.get(rid) ?? 0;

    return {
      id: rid,
      referenceCode: r.reference_code as string,
      categoryLabel: cat?.label ?? 'Incident Report',
      categorySlug: cat?.slug ?? 'other',
      status: r.status as ReportStatus,
      incidentSummary: r.incident_summary as string,
      incidentTimeframe: (r.incident_timeframe as string | null) ?? null,
      locationText: (r.location_text as string | null) ?? null,
      immediateDanger: Boolean(r.immediate_danger),
      assistanceRequested: Boolean(r.assistance_requested),
      discloseIdentity: Boolean(r.disclose_identity),
      safeContactMethod: (r.safe_contact_method as SafeContactMethod | null) ?? null,
      hasEvidence: evCount > 0,
      evidenceCount: evCount,
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
      history: (historyRows ?? [])
        .filter((h) => h.report_id === rid)
        .map((h) => ({
          status: h.to_status as ReportStatus,
          note:
            h.actor_type === 'responder'
              ? 'Status updated by review team.'
              : ((h.note as string | null) ?? null),
          createdAt: h.created_at as string,
        })),
      requests: (requestRows ?? [])
        .filter((req) => req.report_id === rid)
        .map((req) => ({
          id: req.id as string,
          requestType: req.request_type as 'correction' | 'deletion',
          reason: req.reason as string,
          status: req.status as string,
          createdAt: req.created_at as string,
        })),
    };
  });
}

export async function createReportChangeRequest(params: {
  userId: string;
  reportId: string;
  requestType: 'correction' | 'deletion';
  reason: string;
}): Promise<{ id: string; status: string; createdAt: string }> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 5 || cleanReason.length > 2000) {
    throw new Error('Request reason must be between 5 and 2,000 characters.');
  }

  const admin = getSupabaseAdmin();
  const { data: report } = await admin
    .from('reports')
    .select('id, user_id')
    .eq('id', params.reportId)
    .single();

  if (!report || report.user_id !== params.userId) {
    throw new Error('Unauthorized report access.');
  }

  const { data: inserted, error } = await admin
    .from('report_requests')
    .insert({
      report_id: params.reportId,
      user_id: params.userId,
      request_type: params.requestType,
      reason: cleanReason,
      status: 'pending',
    })
    .select('id, status, created_at')
    .single();

  if (error || !inserted) {
    throw new Error('Could not submit correction or deletion request.');
  }

  await writeAuditLog({
    entityType: 'report',
    entityId: params.reportId,
    action: `report_${params.requestType}_requested`,
    outcome: 'success',
  });

  return {
    id: inserted.id as string,
    status: inserted.status as string,
    createdAt: inserted.created_at as string,
  };
}

export async function getUserProfile(
  userId: string
): Promise<RegisteredUserProfile> {
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (!data) {
    return {
      displayName: '',
      preferredContactMethod: 'none',
      preferredContactValue: '',
      trustedContacts: [],
    };
  }

  return {
    displayName: (data.display_name as string | null) ?? '',
    preferredContactMethod:
      (data.preferred_contact_method as SafeContactMethod | null) ?? 'none',
    preferredContactValue: (data.preferred_contact_value as string | null) ?? '',
    trustedContacts: Array.isArray(data.trusted_contacts)
      ? (data.trusted_contacts as TrustedContact[])
      : [],
  };
}

export async function upsertUserProfile(
  userId: string,
  profile: RegisteredUserProfile
): Promise<RegisteredUserProfile> {
  const admin = getSupabaseAdmin();
  const cleanContacts = (profile.trustedContacts ?? [])
    .slice(0, 5)
    .map((c) => ({
      name: String(c.name ?? '').trim().slice(0, 80),
      relationship: String(c.relationship ?? '').trim().slice(0, 60),
      contact: String(c.contact ?? '').trim().slice(0, 120),
    }))
    .filter((c) => c.name && c.contact);

  const payload = {
    user_id: userId,
    display_name: profile.displayName.trim().slice(0, 120) || null,
    preferred_contact_method: profile.preferredContactMethod || 'none',
    preferred_contact_value:
      profile.preferredContactValue.trim().slice(0, 160) || null,
    trusted_contacts: cleanContacts,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin
    .from('user_profiles')
    .upsert(payload, { onConflict: 'user_id' });

  if (error) {
    throw new Error('Could not save profile preferences.');
  }

  return getUserProfile(userId);
}
