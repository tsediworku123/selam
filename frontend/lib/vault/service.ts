import { randomUUID } from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import {
  composeVaultPinSecret,
  deriveVaultNamePrefix,
  extractKeyPrefix,
  generateVaultAccessKey,
  generateVaultRecoveryKey,
  hashSecret,
  isValidFourDigitPin,
  normalizeVaultName,
  signVaultSessionToken,
  verifySecret,
} from '@/lib/security/crypto';
import {
  computeSha256Hex,
  detectMimeFromBuffer,
  isCompatibleMime,
  validateDeclaredFileMeta,
  type CaptureSource,
  type MediaType,
} from '@/lib/security/file-validation';
import { scanUploadedBuffer } from '@/lib/security/malware-scan';
import { writeAuditLog } from '@/lib/security/rate-limit';

const BUCKET = 'report-evidence';
const MAX_FAILED_UNLOCK_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export type VaultEvidenceItem = {
  id: string;
  mediaType: MediaType;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  capturedVia: CaptureSource;
  label: string | null;
  verificationStatus: 'pending' | 'verified' | 'failed';
  scanStatus: 'pending' | 'clean' | 'quarantined' | 'error';
  localCleanupConfirmed: boolean;
  createdAt: string;
  retentionUntil: string;
};

export type PendingUploadSessionItem = {
  id: string;
  declaredMimeType: string;
  expectedSizeBytes: number;
  expectedSha256: string;
  capturedVia: CaptureSource;
  status: string;
  failureReason: string | null;
  createdAt: string;
  expiresAt: string;
};

export async function createVault(options?: {
  vaultName?: string;
  pin?: string;
}): Promise<{
  vaultId: string;
  accessKey: string | null;
  pinConfigured: boolean;
  recoveryKey: string;
  sessionToken: string;
  expiresAt: string;
}> {
  const admin = getSupabaseAdmin();

  const hasPin = Boolean(options?.pin?.trim());
  let accessPrefix = '';
  let accessSecret = '';
  let generatedAccessKey: string | null = null;

  if (hasPin) {
    const pin = options!.pin!.trim();
    if (!isValidFourDigitPin(pin)) {
      throw new Error('PIN must be exactly 4 digits (0-9).');
    }
    const cleanName = normalizeVaultName(options?.vaultName ?? '') || 'personal';
    accessPrefix = deriveVaultNamePrefix(cleanName);
    accessSecret = composeVaultPinSecret(cleanName, pin);

    // Prevent two active vaults from sharing the exact same (vaultName + 4-digit PIN)
    const { data: existing } = await admin
      .from('evidence_access_credentials')
      .select('id, secret_hash, salt')
      .eq('credential_type', 'access_key')
      .eq('key_prefix', accessPrefix)
      .eq('status', 'active');

    if (existing && existing.length > 0) {
      for (const row of existing) {
        if (
          await verifySecret(
            accessSecret,
            row.secret_hash as string,
            row.salt as string
          )
        ) {
          throw new Error(
            'That Vault Name + PIN combination is already in use. Please pick a different 4-digit PIN or add a personal Vault Name.'
          );
        }
      }
    }
  } else {
    const access = generateVaultAccessKey();
    accessPrefix = access.prefix;
    accessSecret = access.fullKey;
    generatedAccessKey = access.fullKey;
  }

  const { data: vaultRow, error: vaultError } = await admin
    .from('evidence_vaults')
    .insert({ status: 'active' })
    .select('id')
    .single();

  if (vaultError || !vaultRow) {
    throw new Error(
      `Could not initialize private evidence vault (${vaultError?.message ?? 'missing table or invalid Supabase key'}).`
    );
  }

  const vaultId = vaultRow.id as string;
  const recovery = generateVaultRecoveryKey();

  const [accessHashed, recoveryHashed] = await Promise.all([
    hashSecret(accessSecret),
    hashSecret(recovery.fullKey),
  ]);

  const { error: credError } = await admin
    .from('evidence_access_credentials')
    .insert([
      {
        vault_id: vaultId,
        credential_type: 'access_key',
        key_prefix: accessPrefix,
        secret_hash: accessHashed.hash,
        salt: accessHashed.salt,
        status: 'active',
      },
      {
        vault_id: vaultId,
        credential_type: 'recovery_key',
        key_prefix: recovery.prefix,
        secret_hash: recoveryHashed.hash,
        salt: recoveryHashed.salt,
        status: 'active',
      },
    ]);

  if (credError) {
    await admin.from('evidence_vaults').delete().eq('id', vaultId);
    throw new Error(
      `Could not generate secure vault credentials (${credError.message}).`
    );
  }

  const { token, expiresAt } = signVaultSessionToken(vaultId);

  await writeAuditLog({
    entityType: 'vault',
    entityId: vaultId,
    action: hasPin ? 'vault_created_with_pin' : 'vault_created',
    outcome: 'success',
  });

  return {
    vaultId,
    accessKey: generatedAccessKey,
    pinConfigured: hasPin,
    recoveryKey: recovery.fullKey,
    sessionToken: token,
    expiresAt,
  };
}

export async function unlockVaultWithCredentials(input: {
  vaultName?: string;
  pin?: string;
  accessKey?: string;
}): Promise<{
  vaultId: string;
  sessionToken: string;
  expiresAt: string;
}> {
  let prefix = '';
  let secretToVerify = '';

  if (input.pin?.trim()) {
    const pin = input.pin.trim();
    if (!isValidFourDigitPin(pin)) {
      throw new Error('Please enter a valid 4-digit PIN.');
    }
    const cleanName = normalizeVaultName(input.vaultName ?? '') || 'personal';
    prefix = deriveVaultNamePrefix(cleanName);
    secretToVerify = composeVaultPinSecret(cleanName, pin);
  } else if (input.accessKey?.trim()) {
    prefix = extractKeyPrefix(input.accessKey);
    secretToVerify = input.accessKey;
    if (prefix.length < 7) {
      throw new Error('Invalid vault access key.');
    }
  } else {
    throw new Error('Please enter your 4-digit PIN or vault access key.');
  }

  const admin = getSupabaseAdmin();
  const { data: candidates, error } = await admin
    .from('evidence_access_credentials')
    .select('id, vault_id, secret_hash, salt, failed_attempts, locked_until')
    .eq('credential_type', 'access_key')
    .eq('key_prefix', prefix)
    .eq('status', 'active');

  if (error || !candidates || candidates.length === 0) {
    await writeAuditLog({
      entityType: 'vault',
      action: 'vault_unlock_denied',
      outcome: 'denied',
    });
    throw new Error('Invalid vault PIN or vault name.');
  }

  for (const cred of candidates) {
    if (cred.locked_until && new Date(cred.locked_until as string).getTime() > Date.now()) {
      throw new Error('Vault access temporarily locked due to repeated invalid attempts.');
    }

    const ok = await verifySecret(
      secretToVerify,
      cred.secret_hash as string,
      cred.salt as string
    );

    if (ok) {
      const vaultId = cred.vault_id as string;
      const { data: vault } = await admin
        .from('evidence_vaults')
        .select('id, status')
        .eq('id', vaultId)
        .single();

      if (!vault || vault.status !== 'active') {
        throw new Error('This vault is no longer active.');
      }

      const now = new Date().toISOString();
      await Promise.all([
        admin
          .from('evidence_access_credentials')
          .update({ failed_attempts: 0, locked_until: null, last_used_at: now })
          .eq('id', cred.id),
        admin
          .from('evidence_vaults')
          .update({ last_accessed_at: now, updated_at: now })
          .eq('id', vaultId),
      ]);

      const { token, expiresAt } = signVaultSessionToken(vaultId);

      await writeAuditLog({
        entityType: 'vault',
        entityId: vaultId,
        action: 'vault_unlocked',
        outcome: 'success',
      });

      return { vaultId, sessionToken: token, expiresAt };
    }

    const nextAttempts = (cred.failed_attempts as number) + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_UNLOCK_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
        : null;

    await admin
      .from('evidence_access_credentials')
      .update({ failed_attempts: nextAttempts, locked_until: lockedUntil })
      .eq('id', cred.id);
  }

  await writeAuditLog({
    entityType: 'vault',
    action: 'vault_unlock_denied',
    outcome: 'denied',
  });
  throw new Error('Invalid vault PIN or vault name.');
}

export async function setVaultPin(params: {
  vaultId: string;
  vaultName?: string;
  pin: string;
}): Promise<void> {
  const pin = params.pin.trim();
  if (!isValidFourDigitPin(pin)) {
    throw new Error('PIN must be exactly 4 digits.');
  }

  const cleanName = normalizeVaultName(params.vaultName ?? '') || 'personal';
  const prefix = deriveVaultNamePrefix(cleanName);
  const secret = composeVaultPinSecret(cleanName, pin);
  const admin = getSupabaseAdmin();

  const { data: existing } = await admin
    .from('evidence_access_credentials')
    .select('id, vault_id, secret_hash, salt')
    .eq('credential_type', 'access_key')
    .eq('key_prefix', prefix)
    .eq('status', 'active');

  if (existing && existing.length > 0) {
    for (const row of existing) {
      if (
        row.vault_id !== params.vaultId &&
        (await verifySecret(secret, row.secret_hash as string, row.salt as string))
      ) {
        throw new Error(
          'That Vault Name + PIN combination is already in use. Please choose a different PIN or add a Vault Name.'
        );
      }
    }
  }

  const hashed = await hashSecret(secret);

  await admin
    .from('evidence_access_credentials')
    .update({ status: 'revoked' })
    .eq('vault_id', params.vaultId)
    .eq('credential_type', 'access_key')
    .eq('status', 'active');

  const { error } = await admin.from('evidence_access_credentials').insert({
    vault_id: params.vaultId,
    credential_type: 'access_key',
    key_prefix: prefix,
    secret_hash: hashed.hash,
    salt: hashed.salt,
    status: 'active',
  });

  if (error) {
    throw new Error(`Could not save 4-digit PIN (${error.message}).`);
  }

  await writeAuditLog({
    entityType: 'vault',
    entityId: params.vaultId,
    action: 'vault_pin_updated',
    outcome: 'success',
  });
}

export async function recoverVaultWithKey(
  recoveryKey: string,
  newPinOptions?: { vaultName?: string; pin?: string }
): Promise<{
  vaultId: string;
  newAccessKey: string | null;
  newRecoveryKey: string;
  sessionToken: string;
  expiresAt: string;
}> {
  const prefix = extractKeyPrefix(recoveryKey);
  if (prefix.length < 7) {
    throw new Error('Invalid vault recovery key.');
  }

  if (newPinOptions?.pin && !isValidFourDigitPin(newPinOptions.pin)) {
    throw new Error('New PIN must be exactly 4 digits.');
  }

  const admin = getSupabaseAdmin();
  const { data: candidates, error } = await admin
    .from('evidence_access_credentials')
    .select('id, vault_id, secret_hash, salt, failed_attempts, locked_until')
    .eq('credential_type', 'recovery_key')
    .eq('key_prefix', prefix)
    .eq('status', 'active');

  if (error || !candidates || candidates.length === 0) {
    await writeAuditLog({
      entityType: 'vault',
      action: 'vault_recovery_denied',
      outcome: 'denied',
    });
    throw new Error('Invalid vault recovery key.');
  }

  for (const cred of candidates) {
    if (cred.locked_until && new Date(cred.locked_until as string).getTime() > Date.now()) {
      throw new Error('Recovery temporarily locked due to repeated invalid attempts.');
    }

    const ok = await verifySecret(
      recoveryKey,
      cred.secret_hash as string,
      cred.salt as string
    );

    if (ok) {
      const vaultId = cred.vault_id as string;

      let nextAccessPrefix = '';
      let nextAccessSecret = '';
      let returnedAccessKey: string | null = null;

      if (newPinOptions?.pin) {
        const cleanName =
          normalizeVaultName(newPinOptions.vaultName ?? '') || 'personal';
        nextAccessPrefix = deriveVaultNamePrefix(cleanName);
        nextAccessSecret = composeVaultPinSecret(cleanName, newPinOptions.pin);
      } else {
        const newAccess = generateVaultAccessKey();
        nextAccessPrefix = newAccess.prefix;
        nextAccessSecret = newAccess.fullKey;
        returnedAccessKey = newAccess.fullKey;
      }

      const newRecovery = generateVaultRecoveryKey();
      const [accessHashed, recoveryHashed] = await Promise.all([
        hashSecret(nextAccessSecret),
        hashSecret(newRecovery.fullKey),
      ]);

      await admin
        .from('evidence_access_credentials')
        .update({ status: 'revoked' })
        .eq('vault_id', vaultId)
        .eq('credential_type', 'access_key')
        .eq('status', 'active');

      await admin
        .from('evidence_access_credentials')
        .update({ status: 'used', last_used_at: new Date().toISOString() })
        .eq('id', cred.id);

      await admin.from('evidence_access_credentials').insert([
        {
          vault_id: vaultId,
          credential_type: 'access_key',
          key_prefix: nextAccessPrefix,
          secret_hash: accessHashed.hash,
          salt: accessHashed.salt,
          status: 'active',
        },
        {
          vault_id: vaultId,
          credential_type: 'recovery_key',
          key_prefix: newRecovery.prefix,
          secret_hash: recoveryHashed.hash,
          salt: recoveryHashed.salt,
          status: 'active',
        },
      ]);

      const { token, expiresAt } = signVaultSessionToken(vaultId);

      await writeAuditLog({
        entityType: 'vault',
        entityId: vaultId,
        action: 'vault_recovered_rotated_keys',
        outcome: 'success',
      });

      return {
        vaultId,
        newAccessKey: returnedAccessKey,
        newRecoveryKey: newRecovery.fullKey,
        sessionToken: token,
        expiresAt,
      };
    }

    const nextAttempts = (cred.failed_attempts as number) + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_UNLOCK_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
        : null;

    await admin
      .from('evidence_access_credentials')
      .update({ failed_attempts: nextAttempts, locked_until: lockedUntil })
      .eq('id', cred.id);
  }

  throw new Error('Invalid vault recovery key.');
}

export async function createUploadSession(params: {
  vaultId: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  capturedVia: CaptureSource;
}): Promise<{
  sessionId: string;
  storagePath: string;
  signedUploadUrl: string;
  uploadToken: string;
  expiresAt: string;
}> {
  const check = validateDeclaredFileMeta({
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    sha256: params.sha256,
  });

  if (!check.ok) {
    throw new Error(check.error);
  }

  const admin = getSupabaseAdmin();
  const objectId = randomUUID();
  const storagePath = `vaults/${params.vaultId}/${objectId}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { data: sessionRow, error: sessionError } = await admin
    .from('evidence_upload_sessions')
    .insert({
      vault_id: params.vaultId,
      storage_bucket: BUCKET,
      storage_path: storagePath,
      declared_mime_type: check.normalizedMime,
      expected_size_bytes: params.sizeBytes,
      expected_sha256: params.sha256.toLowerCase(),
      captured_via: params.capturedVia,
      status: 'initiated',
      expires_at: expiresAt,
    })
    .select('id')
    .single();

  if (sessionError || !sessionRow) {
    throw new Error('Unable to create upload session.');
  }

  const { data: signedData, error: signedError } = await admin.storage
    .from(BUCKET)
    .createSignedUploadUrl(storagePath);

  if (signedError || !signedData) {
    await admin
      .from('evidence_upload_sessions')
      .update({ status: 'failed', failure_reason: 'Signed URL creation failed' })
      .eq('id', sessionRow.id);
    throw new Error('Unable to authorize cloud storage upload.');
  }

  return {
    sessionId: sessionRow.id as string,
    storagePath,
    signedUploadUrl: signedData.signedUrl,
    uploadToken: signedData.token,
    expiresAt,
  };
}

export async function verifyAndSaveUpload(params: {
  vaultId: string;
  sessionId: string;
  label?: string;
}): Promise<VaultEvidenceItem> {
  const admin = getSupabaseAdmin();

  const { data: session, error: fetchError } = await admin
    .from('evidence_upload_sessions')
    .select('*')
    .eq('id', params.sessionId)
    .eq('vault_id', params.vaultId)
    .single();

  if (fetchError || !session) {
    throw new Error('Upload session not found.');
  }

  // Return existing verified item idempotently if already verified
  if (session.status === 'verified') {
    const { data: existing } = await admin
      .from('vault_evidence')
      .select('*')
      .eq('upload_session_id', session.id)
      .single();
    if (existing) {
      return mapEvidenceRow(existing);
    }
  }

  await admin
    .from('evidence_upload_sessions')
    .update({ status: 'verifying' })
    .eq('id', session.id);

  const storagePath = session.storage_path as string;

  // 1. Verify cloud object existence by downloading it server-side
  const { data: blob, error: downloadError } = await admin.storage
    .from(BUCKET)
    .download(storagePath);

  if (downloadError || !blob) {
    await failSession(admin, session.id as string, 'Uploaded object not found in private storage.');
    throw new Error('Upload verification failed: file was not found in cloud storage.');
  }

  const buffer = Buffer.from(await blob.arrayBuffer());

  // 2. Verify exact file size
  if (buffer.length !== Number(session.expected_size_bytes)) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    await failSession(
      admin,
      session.id as string,
      `Size mismatch: expected ${session.expected_size_bytes}, received ${buffer.length}.`
    );
    throw new Error('Upload verification failed: file size mismatch (interrupted upload).');
  }

  // 3. Verify SHA-256 hash integrity
  const actualSha256 = computeSha256Hex(buffer);
  if (actualSha256 !== (session.expected_sha256 as string).toLowerCase()) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    await failSession(admin, session.id as string, 'SHA-256 integrity checksum mismatch.');
    throw new Error('Upload verification failed: file integrity hash mismatch.');
  }

  // 4. Verify actual binary content (magic bytes)
  const declaredMime = session.declared_mime_type as string;
  const detectedMime = detectMimeFromBuffer(buffer, declaredMime);
  if (!isCompatibleMime(declaredMime, detectedMime)) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    await failSession(
      admin,
      session.id as string,
      `Content validation rejected: declared ${declaredMime}, detected ${detectedMime ?? 'unknown'}.`
    );
    throw new Error('Upload rejected: actual file content does not match an allowed format.');
  }

  // 5. Malware scan & quarantine check
  const scanResult = await scanUploadedBuffer({
    buffer,
    mimeType: detectedMime ?? declaredMime,
    sha256: actualSha256,
  });

  if (scanResult.status !== 'clean') {
    await admin.storage.from(BUCKET).remove([storagePath]);
    await failSession(
      admin,
      session.id as string,
      scanResult.reason ?? 'File quarantined during security scan.'
    );
    await writeAuditLog({
      entityType: 'evidence',
      entityId: params.vaultId,
      action: 'evidence_quarantined',
      outcome: 'denied',
      metadata: { scanStatus: scanResult.status },
    });
    throw new Error(scanResult.reason ?? 'File was quarantined during security scan.');
  }

  const metaCheck = validateDeclaredFileMeta({
    mimeType: declaredMime,
    sizeBytes: buffer.length,
    sha256: actualSha256,
  });
  if (!metaCheck.ok) {
    throw new Error(metaCheck.error);
  }

  const now = new Date().toISOString();
  await admin
    .from('evidence_upload_sessions')
    .update({
      detected_mime_type: detectedMime,
      actual_size_bytes: buffer.length,
      actual_sha256: actualSha256,
      status: 'verified',
      failure_reason: null,
      completed_at: now,
    })
    .eq('id', session.id);

  const cleanLabel = params.label?.trim().slice(0, 120) || null;

  const { data: evidenceRow, error: insertError } = await admin
    .from('vault_evidence')
    .insert({
      vault_id: params.vaultId,
      upload_session_id: session.id,
      media_type: metaCheck.mediaType,
      mime_type: detectedMime ?? declaredMime,
      size_bytes: buffer.length,
      sha256_hash: actualSha256,
      storage_bucket: BUCKET,
      storage_path: storagePath,
      captured_via: session.captured_via,
      label: cleanLabel,
      verification_status: 'verified',
      scan_status: 'clean',
    })
    .select('*')
    .single();

  if (insertError || !evidenceRow) {
    throw new Error('Failed to save verified evidence metadata.');
  }

  await writeAuditLog({
    entityType: 'evidence',
    entityId: evidenceRow.id as string,
    action: 'evidence_verified_saved',
    outcome: 'success',
    metadata: {
      mediaType: metaCheck.mediaType,
      sizeBytes: buffer.length,
    },
  });

  return mapEvidenceRow(evidenceRow);
}

export type SavedReportDraft = {
  categorySlug: string;
  incidentSummary: string;
  incidentTimeframe: string;
  locationText: string;
  immediateDanger: boolean;
  selectedEvidenceIds: string[];
  updatedAt: string;
};

export async function listVaultEvidence(vaultId: string): Promise<{
  items: VaultEvidenceItem[];
  incompleteSessions: PendingUploadSessionItem[];
  savedDraft: SavedReportDraft | null;
}> {
  const admin = getSupabaseAdmin();

  const [{ data: evidenceRows }, { data: sessionRows }, vaultRes] =
    await Promise.all([
      admin
        .from('vault_evidence')
        .select('*')
        .eq('vault_id', vaultId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false }),
      admin
        .from('evidence_upload_sessions')
        .select('*')
        .eq('vault_id', vaultId)
        .in('status', ['initiated', 'uploaded', 'failed'])
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(10),
      admin
        .from('evidence_vaults')
        .select('saved_draft')
        .eq('id', vaultId)
        .single(),
    ]);

  const rawDraft =
    !vaultRes.error && vaultRes.data?.saved_draft
      ? (vaultRes.data.saved_draft as SavedReportDraft)
      : null;

  return {
    items: (evidenceRows ?? []).map(mapEvidenceRow),
    incompleteSessions: (sessionRows ?? []).map((row) => ({
      id: row.id as string,
      declaredMimeType: row.declared_mime_type as string,
      expectedSizeBytes: Number(row.expected_size_bytes),
      expectedSha256: row.expected_sha256 as string,
      capturedVia: row.captured_via as CaptureSource,
      status: row.status as string,
      failureReason: (row.failure_reason as string | null) ?? null,
      createdAt: row.created_at as string,
      expiresAt: row.expires_at as string,
    })),
    savedDraft: rawDraft,
  };
}

export async function saveVaultDraft(
  vaultId: string,
  draft: Omit<SavedReportDraft, 'updatedAt'>
): Promise<SavedReportDraft> {
  const admin = getSupabaseAdmin();
  const payload: SavedReportDraft = {
    categorySlug: String(draft.categorySlug ?? '').slice(0, 64),
    incidentSummary: String(draft.incidentSummary ?? '').slice(0, 4000),
    incidentTimeframe: String(draft.incidentTimeframe ?? '').slice(0, 120),
    locationText: String(draft.locationText ?? '').slice(0, 200),
    immediateDanger: Boolean(draft.immediateDanger),
    selectedEvidenceIds: Array.isArray(draft.selectedEvidenceIds)
      ? draft.selectedEvidenceIds.filter((id): id is string => typeof id === 'string')
      : [],
    updatedAt: new Date().toISOString(),
  };

  const { error } = await admin
    .from('evidence_vaults')
    .update({
      saved_draft: payload,
      updated_at: payload.updatedAt,
    })
    .eq('id', vaultId);

  if (error) {
    throw new Error(
      `Unable to save draft to private vault (${error.message}).`
    );
  }

  return payload;
}

export async function clearVaultDraft(vaultId: string): Promise<void> {
  const admin = getSupabaseAdmin();
  await admin
    .from('evidence_vaults')
    .update({
      saved_draft: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', vaultId);
}

export async function getAuthorizedEvidenceSignedUrl(params: {
  vaultId: string;
  evidenceId: string;
}): Promise<{ signedUrl: string; expiresInSeconds: number }> {
  const admin = getSupabaseAdmin();
  const { data: row, error } = await admin
    .from('vault_evidence')
    .select('id, vault_id, storage_path, verification_status, scan_status, deleted_at')
    .eq('id', params.evidenceId)
    .single();

  if (error || !row || row.vault_id !== params.vaultId || row.deleted_at !== null) {
    await writeAuditLog({
      entityType: 'evidence',
      entityId: params.evidenceId,
      action: 'evidence_download_denied',
      outcome: 'denied',
    });
    throw new Error('Unauthorized evidence access.');
  }

  if (row.verification_status !== 'verified' || row.scan_status !== 'clean') {
    throw new Error('Evidence is not verified or clean for access.');
  }

  const ttlSeconds = 60;
  const { data: signed, error: signError } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(row.storage_path as string, ttlSeconds);

  if (signError || !signed) {
    throw new Error('Unable to generate short-lived access URL.');
  }

  await writeAuditLog({
    entityType: 'evidence',
    entityId: params.evidenceId,
    action: 'evidence_signed_url_issued',
    outcome: 'success',
  });

  return { signedUrl: signed.signedUrl, expiresInSeconds: ttlSeconds };
}

export async function markLocalCleanupConfirmed(params: {
  vaultId: string;
  evidenceId: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('vault_evidence')
    .update({ local_cleanup_confirmed: true })
    .eq('id', params.evidenceId)
    .eq('vault_id', params.vaultId)
    .eq('verification_status', 'verified')
    .is('deleted_at', null);

  if (error) {
    throw new Error('Could not update cleanup status.');
  }
}

export async function deleteVaultEvidence(params: {
  vaultId: string;
  evidenceId: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();

  const { data: row, error } = await admin
    .from('vault_evidence')
    .select('id, vault_id, storage_path, deleted_at')
    .eq('id', params.evidenceId)
    .single();

  if (error || !row || row.vault_id !== params.vaultId || row.deleted_at !== null) {
    throw new Error('Evidence item not found or unauthorized.');
  }

  // Prevent deleting evidence already linked to a submitted formal report
  const { count: linkedCount } = await admin
    .from('report_evidence')
    .select('id', { count: 'exact', head: true })
    .eq('evidence_id', params.evidenceId);

  if ((linkedCount ?? 0) > 0) {
    throw new Error(
      'This item is attached to a submitted report and cannot be deleted from the vault.'
    );
  }

  await admin.storage.from(BUCKET).remove([row.storage_path as string]);

  await admin
    .from('vault_evidence')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', params.evidenceId);

  await writeAuditLog({
    entityType: 'evidence',
    entityId: params.evidenceId,
    action: 'evidence_deleted',
    outcome: 'success',
  });
}

async function failSession(
  admin: ReturnType<typeof getSupabaseAdmin>,
  sessionId: string,
  reason: string
): Promise<void> {
  await admin
    .from('evidence_upload_sessions')
    .update({ status: 'failed', failure_reason: reason })
    .eq('id', sessionId);
}

function mapEvidenceRow(row: Record<string, unknown>): VaultEvidenceItem {
  return {
    id: row.id as string,
    mediaType: row.media_type as MediaType,
    mimeType: row.mime_type as string,
    sizeBytes: Number(row.size_bytes),
    sha256Hash: row.sha256_hash as string,
    capturedVia: row.captured_via as CaptureSource,
    label: (row.label as string | null) ?? null,
    verificationStatus: row.verification_status as 'pending' | 'verified' | 'failed',
    scanStatus: row.scan_status as 'pending' | 'clean' | 'quarantined' | 'error',
    localCleanupConfirmed: Boolean(row.local_cleanup_confirmed),
    createdAt: row.created_at as string,
    retentionUntil: row.retention_until as string,
  };
}
