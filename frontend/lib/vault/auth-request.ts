import { verifyVaultSessionToken, type VaultSessionPayload } from '@/lib/security/crypto';

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

export function requireVaultSession(request: Request): VaultSessionPayload | null {
  const token = extractBearerToken(request);
  return verifyVaultSessionToken(token);
}
