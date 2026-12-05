import { NextResponse } from 'next/server';
import { checkRateLimit, getThrottleKey } from '@/lib/security/rate-limit';
import { submitReport } from '@/lib/reporting/service';
import type { ReportingMode, SafeContactMethod } from '@/lib/reporting/types';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';
import { requireVaultSession } from '@/lib/vault/auth-request';

export async function POST(request: Request) {
  const limit = checkRateLimit({
    key: getThrottleKey(request, 'report_submit'),
    limit: 15,
    windowMs: 60 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      reportingMode?: ReportingMode;
      categorySlug?: string;
      incidentSummary?: string;
      incidentTimeframe?: string;
      locationText?: string;
      immediateDanger?: boolean;
      assistanceRequested?: boolean;
      discloseIdentity?: boolean;
      reporterDisplayName?: string;
      safeContactMethod?: SafeContactMethod;
      safeContactValue?: string;
      consentGiven?: boolean;
      evidenceIds?: string[];
    };

    const reportingMode: ReportingMode =
      body.reportingMode === 'registered' ? 'registered' : 'anonymous';

    let userId: string | null = null;
    if (reportingMode === 'registered') {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: 'Authentication required to submit a registered report.' },
          { status: 401 }
        );
      }
      userId = user.id;
    }

    const evidenceIds = Array.isArray(body.evidenceIds)
      ? body.evidenceIds.filter((id): id is string => typeof id === 'string')
      : [];

    let vaultId: string | undefined;
    if (evidenceIds.length > 0) {
      const vaultSession = requireVaultSession(request);
      if (!vaultSession) {
        return NextResponse.json(
          { error: 'Authorized vault session required to attach evidence.' },
          { status: 401 }
        );
      }
      vaultId = vaultSession.vaultId;
    }

    const result = await submitReport({
      channel: 'web',
      reportingMode,
      userId,
      categorySlug: body.categorySlug ?? '',
      incidentSummary: body.incidentSummary ?? '',
      incidentTimeframe: body.incidentTimeframe,
      locationText: body.locationText,
      immediateDanger: Boolean(body.immediateDanger),
      assistanceRequested: Boolean(body.assistanceRequested),
      discloseIdentity:
        reportingMode === 'registered' ? Boolean(body.discloseIdentity) : false,
      reporterDisplayName: body.reporterDisplayName,
      safeContactMethod: body.safeContactMethod,
      safeContactValue: body.safeContactValue,
      consentGiven: Boolean(body.consentGiven),
      evidenceIds,
      vaultId,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit report.' },
      { status: 400 }
    );
  }
}
