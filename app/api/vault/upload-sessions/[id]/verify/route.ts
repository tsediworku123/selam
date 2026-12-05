import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { verifyAndSaveUpload } from '@/lib/vault/service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    let label: string | undefined;
    try {
      const body = (await request.json()) as { label?: string };
      label = body.label;
    } catch {
      label = undefined;
    }

    const item = await verifyAndSaveUpload({
      vaultId: session.vaultId,
      sessionId: id,
      label,
    });

    return NextResponse.json({ item }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload verification failed.' },
      { status: 422 }
    );
  }
}
