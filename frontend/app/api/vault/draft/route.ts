import { NextResponse } from 'next/server';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { clearVaultDraft, saveVaultDraft } from '@/lib/vault/service';

export async function PUT(request: Request) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      categorySlug?: string;
      incidentSummary?: string;
      incidentTimeframe?: string;
      locationText?: string;
      immediateDanger?: boolean;
      selectedEvidenceIds?: string[];
    };

    const savedDraft = await saveVaultDraft(session.vaultId, {
      categorySlug: body.categorySlug ?? '',
      incidentSummary: body.incidentSummary ?? '',
      incidentTimeframe: body.incidentTimeframe ?? '',
      locationText: body.locationText ?? '',
      immediateDanger: Boolean(body.immediateDanger),
      selectedEvidenceIds: body.selectedEvidenceIds ?? [],
    });

    return NextResponse.json({ savedDraft }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to save draft.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  try {
    await clearVaultDraft(session.vaultId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
