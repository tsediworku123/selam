import { NextResponse } from 'next/server';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { recoverVaultWithKey } from '@/lib/vault/service';

export async function POST(request: Request) {
  const limit = checkRateLimit({
    key: getThrottleKey(request, 'vault_recover'),
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many recovery attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      recoveryKey?: string;
      vaultName?: string;
      pin?: string;
    };
    if (!body.recoveryKey || typeof body.recoveryKey !== 'string') {
      return NextResponse.json({ error: 'Recovery key is required.' }, { status: 400 });
    }

    const result = await recoverVaultWithKey(
      body.recoveryKey,
      body.pin ? { vaultName: body.vaultName, pin: body.pin } : undefined
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Recovery failed.' },
      { status: 401 }
    );
  }
}
