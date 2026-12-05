import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { setVaultPin } from '@/lib/vault/service';

export async function POST(request: Request) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { vaultName?: string; pin?: string };
    await setVaultPin({
      vaultId: session.vaultId,
      vaultName: body.vaultName,
      pin: body.pin ?? '',
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to set 4-digit PIN.' },
      { status: 400 }
    );
  }
}
