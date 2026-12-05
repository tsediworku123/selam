import { NextResponse } from 'next/server';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { unlockVaultWithCredentials } from '@/lib/vault/service';

export async function POST(request: Request) {
  const limit = checkRateLimit({
    key: getThrottleKey(request, 'vault_unlock'),
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many unlock attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      vaultName?: string;
      pin?: string;
      accessKey?: string;
    };

    const session = await unlockVaultWithCredentials({
      vaultName: body.vaultName,
      pin: body.pin,
      accessKey: body.accessKey,
    });
    return NextResponse.json(session, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to unlock vault.' },
      { status: 401 }
    );
  }
}
