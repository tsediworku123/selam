import { NextResponse } from 'next/server';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { trackReportStatus } from '@/lib/reporting/service';

export async function POST(request: Request) {
  const limit = checkRateLimit({
    key: getThrottleKey(request, 'report_track'),
    limit: 25,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many tracking requests. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      referenceCode?: string;
      passcode?: string;
    };

    if (!body.referenceCode || !body.passcode) {
      return NextResponse.json(
        { error: 'Reference code and tracking passcode are required.' },
        { status: 400 }
      );
    }

    const status = await trackReportStatus({
      referenceCode: body.referenceCode,
      passcode: body.passcode,
    });

    return NextResponse.json(status, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid tracking credentials.' },
      { status: 401 }
    );
  }
}
