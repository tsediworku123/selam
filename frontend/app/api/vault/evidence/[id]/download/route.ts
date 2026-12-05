import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { getAuthorizedEvidenceSignedUrl } from '@/lib/vault/service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const signed = await getAuthorizedEvidenceSignedUrl({
      vaultId: session.vaultId,
      evidenceId: id,
    });
    return NextResponse.json(signed, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Access denied.' },
      { status: 403 }
    );
  }
}
