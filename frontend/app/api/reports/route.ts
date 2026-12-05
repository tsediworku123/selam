import { createHmac, randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { reportToPayload } from "@/lib/reports/serialization";
import { submitReport } from "@/lib/reporting/service";
import type { ReportingMode, SafeContactMethod } from "@/lib/reporting/types";
import { checkRateLimit, getThrottleKey } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePartner } from "@/lib/supabase/require-partner";
import { validateNewReport } from "@/lib/reports/validation";
import type { PartnerReportRow } from "@/lib/supabase/database.types";
import { requireVaultSession } from "@/lib/vault/auth-request";

const MAX_BODY_BYTES = 8_192;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type TurnstileResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

async function verifyHuman(
  token: string | undefined,
  requestUrl: string,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV !== "production") return { ok: true };
    return {
      ok: false,
      status: 503,
      error: "Human verification is not configured. Please try again later.",
    };
  }

  if (!token) {
    return {
      ok: false,
      status: 400,
      error: "Complete the human-verification check before submitting.",
    };
  }

  const form = new URLSearchParams({ secret, response: token });
  let response: Response;
  try {
    response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: form,
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      },
    );
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Human verification is temporarily unavailable. Please try again.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: 503,
      error: "Human verification is temporarily unavailable. Please try again.",
    };
  }

  let result: { success?: boolean; hostname?: string };
  try {
    result = (await response.json()) as { success?: boolean; hostname?: string };
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Human verification is temporarily unavailable. Please try again.",
    };
  }

  const expectedHostname = process.env.TURNSTILE_EXPECTED_HOSTNAME;
  const requestHostname = new URL(requestUrl).hostname;
  if (
    !result.success ||
    (expectedHostname && result.hostname !== expectedHostname) ||
    (!expectedHostname && result.hostname !== requestHostname)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Human verification failed. Please try again.",
    };
  }

  return { ok: true };
}

async function parseRequestBody(request: Request): Promise<unknown | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) return null;

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) return null;

  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  try {
    const body = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(body)) as unknown;
  } catch {
    return null;
  }
}

function requestFingerprint(request: Request, secret: string) {
  const forwardedIp = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const ipAddress = request.headers.get("x-real-ip")?.trim() || forwardedIp || "unknown";
  return createHmac("sha256", secret).update(ipAddress).digest("hex");
}

function reportForSubmitter(
  row: PartnerReportRow,
) {
  const report = reportToPayload(row);
  return { ...report, latitude: null, longitude: null };
}

export async function GET() {
  const partner = await requirePartner();
  if (!partner.ok) {
    return NextResponse.json(
      { error: partner.error },
      { status: partner.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data, error } = await partner.supabase
    .from("reportss")
    .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Partner report query failed:", error.code);
    return NextResponse.json(
      { error: "Unable to load reports right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { reports: data.map(reportToPayload) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const body = await parseRequestBody(request);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid or oversized request body." },
      { status: 400 },
    );
  }

  // Handle Team 3 web/vault confidential reporting payloads (origin/report)
  const record = body as Record<string, unknown>;
  if (
    "categorySlug" in record ||
    "incidentSummary" in record ||
    "reportingMode" in record
  ) {
    const limit = checkRateLimit({
      key: getThrottleKey(request, "report_submit"),
      limit: 15,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    try {
      const typed = record as {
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
        typed.reportingMode === "registered" ? "registered" : "anonymous";

      let userId: string | null = null;
      if (reportingMode === "registered") {
        const supabase = await createSupabaseServerClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          return NextResponse.json(
            { error: "Authentication required to submit a registered report." },
            { status: 401 },
          );
        }
        userId = user.id;
      }

      const evidenceIds = Array.isArray(typed.evidenceIds)
        ? typed.evidenceIds.filter((id): id is string => typeof id === "string")
        : [];

      let vaultId: string | undefined;
      if (evidenceIds.length > 0) {
        const vaultSession = requireVaultSession(request);
        if (!vaultSession) {
          return NextResponse.json(
            { error: "Authorized vault session required to attach evidence." },
            { status: 401 },
          );
        }
        vaultId = vaultSession.vaultId;
      }

      const result = await submitReport({
        channel: "web",
        reportingMode,
        userId,
        categorySlug: typed.categorySlug ?? "",
        incidentSummary: typed.incidentSummary ?? "",
        incidentTimeframe: typed.incidentTimeframe,
        locationText: typed.locationText,
        immediateDanger: Boolean(typed.immediateDanger),
        assistanceRequested: Boolean(typed.assistanceRequested),
        discloseIdentity:
          reportingMode === "registered" ? Boolean(typed.discloseIdentity) : false,
        reporterDisplayName: typed.reporterDisplayName,
        safeContactMethod: typed.safeContactMethod,
        safeContactValue: typed.safeContactValue,
        consentGiven: Boolean(typed.consentGiven),
        evidenceIds,
        vaultId,
      });

      return NextResponse.json(result, { status: 201 });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Unable to submit report." },
        { status: 400 },
      );
    }
  }

  const validation = validateNewReport(body);
  if (!validation.success) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const idempotencyKey = request.headers.get("idempotency-key");
  if (!idempotencyKey || !UUID_PATTERN.test(idempotencyKey)) {
    return NextResponse.json(
      { error: "A valid idempotency key is required." },
      { status: 400 },
    );
  }

  const captcha = await verifyHuman(
    validation.report.captchaToken,
    request.url,
  );
  if (!captcha.ok) {
    return NextResponse.json({ error: captcha.error }, { status: captcha.status });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "Report intake is not configured. Please try again later." },
      { status: 503 },
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json(
      { error: "Report intake is not configured. Please try again later." },
      { status: 503 },
    );
  }

  const fingerprintHash = requestFingerprint(request, serviceRoleKey);
  const { data: withinLimit, error: limitError } = await admin.rpc(
    "consume_report_submission_limit",
    {
      p_fingerprint_hash: fingerprintHash,
      p_max_requests: 10,
      p_window_seconds: 600,
    },
  );

  if (limitError) {
    console.error("Report rate limit check failed:", limitError.code);
    return NextResponse.json(
      { error: "Report intake is temporarily unavailable." },
      { status: 503 },
    );
  }
  if (!withinLimit) {
    return NextResponse.json(
      { error: "Too many reports from this connection. Please wait and try again." },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }

  const { data: previousSubmission, error: previousSubmissionError } = await admin
    .from("reportss")
    .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (previousSubmissionError) {
    console.error("Report idempotency lookup failed:", previousSubmissionError.code);
    return NextResponse.json(
      { error: "Report intake is temporarily unavailable." },
      { status: 503 },
    );
  }
  if (previousSubmission) {
    return NextResponse.json(
      { report: reportForSubmitter(previousSubmission) },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const caseId = String(randomInt(10_000_000, 100_000_000));
    const trackingCode = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const { data, error } = await admin
      .from("reportss")
      .insert({
        idempotency_key: idempotencyKey,
        case_id: caseId,
        tracking_code: trackingCode,
        category: validation.report.category,
        location: validation.report.location,
        region: validation.report.region ?? null,
        city: validation.report.city ?? null,
        contact_phone: validation.report.phoneNumber ?? null,
        latitude: validation.report.latitude ?? null,
        longitude: validation.report.longitude ?? null,
        source: validation.report.source,
        status: "Pending",
        messages: [],
      })
      .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
      .single();

    if (error?.code === "23505") {
      const { data: duplicateSubmission, error: duplicateLookupError } = await admin
        .from("reportss")
        .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();
      if (duplicateLookupError) {
        console.error("Duplicate report lookup failed:", duplicateLookupError.code);
        return NextResponse.json(
          { error: "Report intake is temporarily unavailable." },
          { status: 503 },
        );
      }
      if (duplicateSubmission) {
        return NextResponse.json(
          { report: reportForSubmitter(duplicateSubmission) },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      }
      continue;
    }
    if (error || !data) {
      console.error("Report insert failed:", error?.code ?? "empty-result");
      return NextResponse.json(
        { error: "Your report could not be saved. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { report: reportForSubmitter(data) },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { error: "A unique tracking code could not be generated. Please try again." },
    { status: 503 },
  );
}
