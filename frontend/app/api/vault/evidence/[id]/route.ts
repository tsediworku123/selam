import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import {
  deleteVaultEvidence,
  markLocalCleanupConfirmed,
} from '@/lib/vault/service';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { localCleanupConfirmed?: boolean };
    if (!body.localCleanupConfirmed) {
      return NextResponse.json({ error: 'Invalid cleanup confirmation.' }, { status: 400 });
    }
    await markLocalCleanupConfirmed({ vaultId: session.vaultId, evidenceId: id });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update evidence.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await deleteVaultEvidence({ vaultId: session.vaultId, evidenceId: id });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to delete evidence.' },
      { status: 400 }
    );
  }
}
