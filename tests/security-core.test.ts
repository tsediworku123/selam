import test from 'node:test';
import assert from 'node:assert/strict';

import {
  composeVaultPinSecret,
  deriveVaultNamePrefix,
  extractKeyPrefix,
  generateTrackingCredentials,
  generateVaultAccessKey,
  generateVaultRecoveryKey,
  hashSecret,
  isValidFourDigitPin,
  signVaultSessionToken,
  verifySecret,
  verifyVaultSessionToken,
} from '../lib/security/crypto.ts';
import {
  computeSha256Hex,
  detectMimeFromBuffer,
  isCompatibleMime,
  validateDeclaredFileMeta,
} from '../lib/security/file-validation.ts';
import { scanUploadedBuffer } from '../lib/security/malware-scan.ts';
import { validateReportInput } from '../lib/reporting/types.ts';
import {
  clearSession,
  getSession,
  hasSession,
  setSession,
} from '../lib/report/session.ts';

process.env.VAULT_SESSION_SECRET = 'test-signing-secret-for-unit-tests-only';

test('vault access & recovery keys hash one-way and verify in constant time', async () => {
  const access = generateVaultAccessKey();
  const recovery = generateVaultRecoveryKey();

  assert.match(access.fullKey, /^VLT-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.match(recovery.fullKey, /^RCV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(extractKeyPrefix(access.fullKey), access.prefix);

  const hashed = await hashSecret(access.fullKey);
  assert.notEqual(hashed.hash, access.fullKey);
  assert.equal(await verifySecret(access.fullKey, hashed.hash, hashed.salt), true);
  assert.equal(
    await verifySecret(access.fullKey.toLowerCase().replace(/-/g, ' '), hashed.hash, hashed.salt),
    true
  );
  assert.equal(await verifySecret('VLT-AAAA-BBBB-CCCC', hashed.hash, hashed.salt), false);
});

test('user-chosen 4-digit PIN + vault name hashes one-way and verifies safely', async () => {
  assert.equal(isValidFourDigitPin('4829'), true);
  assert.equal(isValidFourDigitPin('123'), false);
  assert.equal(isValidFourDigitPin('abcd'), false);

  const prefixA = deriveVaultNamePrefix('Rose');
  const prefixB = deriveVaultNamePrefix('  rose ');
  assert.equal(prefixA, prefixB);
  assert.match(prefixA, /^PIN:[a-f0-9]{12}$/);

  const secret = composeVaultPinSecret('Rose', '4829');
  const hashed = await hashSecret(secret);
  assert.equal(await verifySecret(composeVaultPinSecret('rose', '4829'), hashed.hash, hashed.salt), true);
  assert.equal(await verifySecret(composeVaultPinSecret('rose', '9999'), hashed.hash, hashed.salt), false);
});

test('tracking credentials generate random reference and passcode and verify', async () => {
  const creds = generateTrackingCredentials();
  assert.match(creds.referenceCode, /^RPT-[A-Z0-9]{6}$/);
  assert.match(creds.passcode, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const hashed = await hashSecret(creds.passcode);
  assert.equal(await verifySecret(creds.passcode, hashed.hash, hashed.salt), true);
  assert.equal(await verifySecret('ZZZZ-ZZZZ', hashed.hash, hashed.salt), false);
});

test('vault session tokens reject tampering and verify valid signatures', () => {
  const { token } = signVaultSessionToken('11111111-1111-4111-8111-111111111111');
  const payload = verifyVaultSessionToken(token);
  assert.ok(payload);
  assert.equal(payload.vaultId, '11111111-1111-4111-8111-111111111111');

  const tampered = token.slice(0, -3) + 'abc';
  assert.equal(verifyVaultSessionToken(tampered), null);
  assert.equal(verifyVaultSessionToken('invalid'), null);
});

test('file validation and magic bytes reject spoofed or invalid files', () => {
  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const sha = computeSha256Hex(jpegBytes);

  const metaOk = validateDeclaredFileMeta({
    mimeType: 'image/jpeg',
    sizeBytes: jpegBytes.length,
    sha256: sha,
  });
  assert.equal(metaOk.ok, true);

  const detectedJpeg = detectMimeFromBuffer(jpegBytes, 'image/jpeg');
  assert.equal(detectedJpeg, 'image/jpeg');
  assert.equal(isCompatibleMime('image/jpeg', detectedJpeg), true);

  // Executable disguised as JPEG
  const exeBytes = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
  const detectedExe = detectMimeFromBuffer(exeBytes, 'image/jpeg');
  assert.equal(detectedExe, null);
  assert.equal(isCompatibleMime('image/jpeg', detectedExe), false);

  const badType = validateDeclaredFileMeta({
    mimeType: 'application/x-msdownload',
    sizeBytes: 100,
    sha256: sha,
  });
  assert.equal(badType.ok, false);
});

test('malware scanner quarantines executables and scripted PDFs while allowing clean files', async () => {
  const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const cleanResult = await scanUploadedBuffer({
    buffer: cleanPng,
    mimeType: 'image/png',
    sha256: computeSha256Hex(cleanPng),
  });
  assert.equal(cleanResult.status, 'clean');

  const mzPayload = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
  const mzResult = await scanUploadedBuffer({
    buffer: mzPayload,
    mimeType: 'image/jpeg',
    sha256: computeSha256Hex(mzPayload),
  });
  assert.equal(mzResult.status, 'quarantined');

  const badPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /OpenAction << /JS (alert(1)) >> >>', 'latin1');
  const pdfResult = await scanUploadedBuffer({
    buffer: badPdf,
    mimeType: 'application/pdf',
    sha256: computeSha256Hex(badPdf),
  });
  assert.equal(pdfResult.status, 'quarantined');
});

test('report validation enforces consent, allows reporting without evidence, and blocks unauthenticated evidenceIds', () => {
  const noConsent = validateReportInput({
    categorySlug: 'physical-violence',
    incidentSummary: 'Incident summary text.',
    consentGiven: false,
  });
  assert.equal(noConsent.ok, false);

  const validWithoutEvidence = validateReportInput({
    categorySlug: 'psychological-abuse',
    incidentSummary: 'Ongoing threats and intimidation at home.',
    consentGiven: true,
    evidenceIds: [],
  });
  assert.equal(validWithoutEvidence.ok, true);

  const evidenceWithoutVault = validateReportInput({
    categorySlug: 'physical-violence',
    incidentSummary: 'Attached evidence test.',
    consentGiven: true,
    evidenceIds: ['11111111-1111-4111-8111-111111111111'],
  });
  assert.equal(evidenceWithoutVault.ok, false);
});

test('in-memory handoff session stores and clears cleanly', () => {
  clearSession();
  assert.equal(hasSession(), false);
  setSession({ ref: 'MLU-4F2A', region: 'Oromia', woreda: 'Goba', kebele: 'Kebele 03' });
  assert.equal(hasSession(), true);
  assert.equal(getSession()?.ref, 'MLU-4F2A');
  clearSession();
  assert.equal(hasSession(), false);
  assert.equal(getSession(), null);
});
