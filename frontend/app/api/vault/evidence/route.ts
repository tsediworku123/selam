import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { listVaultEvidence } from '@/lib/vault/service';

export async function GET(request: Request) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const data = await listVaultEvidence(session.vaultId);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load vault evidence.' },
      { status: 500 }
    );
  }
}
