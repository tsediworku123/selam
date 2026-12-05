import { NextResponse } from 'next/server';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { createVault } from '@/lib/vault/service';

export async function POST(request: Request) {
  const limit = checkRateLimit({
    key: getThrottleKey(request, 'vault_create'),
    limit: 15,
    windowMs: 60 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many vault creation requests. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    let vaultName: string | undefined;
    let pin: string | undefined;

    try {
      const body = (await request.json()) as { vaultName?: string; pin?: string };
      vaultName = body.vaultName;
      pin = body.pin;
    } catch {
      // Optional body for automatic urgent vault creation
    }

    const result = await createVault(pin ? { vaultName, pin } : undefined);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to create vault.' },
      { status: 400 }
    );
  }
}
