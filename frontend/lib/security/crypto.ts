import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as nodeScrypt,
  timingSafeEqual,
} from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(nodeScrypt);

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_TTL_SECONDS = 30 * 60; // 30 minutes

function assertServerOnly() {
  if (typeof window !== 'undefined') {
    throw new Error('Server crypto utilities cannot be used in browser code.');
  }
}

function getSigningSecret(): string {
  assertServerOnly();
  const secret =
    process.env.VAULT_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) {
    throw new Error('Missing server signing secret for vault session tokens.');
  }
  return secret;
}

function randomFromAlphabet(length: number): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}

/**
 * Normalizes a user-chosen vault name/word.
 */
export function normalizeVaultName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Validates a 4-digit numeric PIN.
 */
export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

/**
 * Derives a non-plaintext indexed lookup prefix for a user-chosen vault name.
 */
export function deriveVaultNamePrefix(vaultName: string): string {
  const normalized = normalizeVaultName(vaultName);
  const digest = createHash('sha256').update(normalized).digest('hex');
  return `PIN:${digest.slice(0, 12)}`;
}

/**
 * Combines vault name + 4-digit PIN into a canonical secret input for scrypt hashing.
 */
export function composeVaultPinSecret(vaultName: string, pin: string): string {
  return `${normalizeVaultName(vaultName)}:${pin.trim()}`;
}

/**
 * Normalizes user-entered keys/passcodes (removes spaces/hyphens, uppercases).
 */
export function normalizeSecretInput(input: string): string {
  return input.replace(/[\s-]+/g, '').toUpperCase();
}

/**
 * Generates a high-entropy vault access key (e.g. VLT-XXXX-XXXX-XXXX) and lookup prefix.
 */
export function generateVaultAccessKey(): { fullKey: string; prefix: string } {
  const part1 = randomFromAlphabet(4);
  const part2 = randomFromAlphabet(4);
  const part3 = randomFromAlphabet(4);
  const fullKey = `VLT-${part1}-${part2}-${part3}`;
  return {
    fullKey,
    prefix: `VLT${part1}`,
  };
}

/**
 * Generates a high-entropy vault recovery key (e.g. RCV-XXXX-XXXX-XXXX-XXXX).
 */
export function generateVaultRecoveryKey(): { fullKey: string; prefix: string } {
  const p1 = randomFromAlphabet(4);
  const p2 = randomFromAlphabet(4);
  const p3 = randomFromAlphabet(4);
  const p4 = randomFromAlphabet(4);
  const fullKey = `RCV-${p1}-${p2}-${p3}-${p4}`;
  return {
    fullKey,
    prefix: `RCV${p1}`,
  };
}

/**
 * Extracts the indexed prefix from a user-supplied access or recovery key.
 */
export function extractKeyPrefix(input: string): string {
  const normalized = normalizeSecretInput(input);
  return normalized.slice(0, 7);
}

/**
 * Generates a non-sequential report reference code (e.g. RPT-XXXXXX) and tracking passcode.
 */
export function generateTrackingCredentials(): {
  referenceCode: string;
  passcode: string;
} {
  const ref = `RPT-${randomFromAlphabet(6)}`;
  const p1 = randomFromAlphabet(4);
  const p2 = randomFromAlphabet(4);
  return {
    referenceCode: ref,
    passcode: `${p1}-${p2}`,
  };
}

/**
 * Derives a one-way salted scrypt hash for secrets stored in PostgreSQL.
 */
export async function hashSecret(rawSecret: string): Promise<{
  hash: string;
  salt: string;
}> {
  assertServerOnly();
  const normalized = normalizeSecretInput(rawSecret);
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(normalized, salt, 64)) as Buffer;
  return {
    hash: derived.toString('hex'),
    salt,
  };
}

/**
 * Constant-time verification of a raw secret against its stored scrypt hash and salt.
 */
export async function verifySecret(
  rawSecret: string,
  storedHashHex: string,
  salt: string
): Promise<boolean> {
  assertServerOnly();
  const normalized = normalizeSecretInput(rawSecret);
  if (!normalized || !storedHashHex || !salt) {
    return false;
  }

  const derived = (await scryptAsync(normalized, salt, 64)) as Buffer;
  const expected = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

export type VaultSessionPayload = {
  vaultId: string;
  exp: number;
  nonce: string;
};

/**
 * Issues a short-lived signed bearer token held strictly in browser memory.
 */
export function signVaultSessionToken(vaultId: string): {
  token: string;
  expiresAt: string;
} {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload: VaultSessionPayload = {
    vaultId,
    exp,
    nonce: randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

/**
 * Verifies a vault session bearer token in constant time and checks expiry.
 */
export function verifyVaultSessionToken(
  token: string | null | undefined
): VaultSessionPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return null;
  }

  const expectedSig = createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as VaultSessionPayload;

    if (
      !payload.vaultId ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
