import { NextResponse } from 'next/server';
import type { CaptureSource } from '@/lib/security/file-validation';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { requireVaultSession } from '@/lib/vault/auth-request';
import { createUploadSession } from '@/lib/vault/service';

export async function POST(request: Request) {
  const session = requireVaultSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized vault session.' }, { status: 401 });
  }

  const limit = checkRateLimit({
    key: getThrottleKey(request, `upload_init:${session.vaultId}`),
    limit: 40,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many upload requests. Please wait briefly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      mimeType?: string;
      sizeBytes?: number;
      sha256?: string;
      capturedVia?: CaptureSource;
    };

    const capturedVia: CaptureSource =
      body.capturedVia === 'camera' ||
      body.capturedVia === 'microphone' ||
      body.capturedVia === 'file_picker'
        ? body.capturedVia
        : 'file_picker';

    const result = await createUploadSession({
      vaultId: session.vaultId,
      mimeType: body.mimeType ?? '',
      sizeBytes: Number(body.sizeBytes ?? 0),
      sha256: body.sha256 ?? '',
      capturedVia,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid upload request.' },
      { status: 400 }
    );
  }
}
