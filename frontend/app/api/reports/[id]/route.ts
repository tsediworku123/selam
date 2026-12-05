import { NextResponse } from "next/server";
import type { ReportStatus } from "@/lib/reports/types";
import { reportToPayload } from "@/lib/reports/serialization";
import { requirePartner } from "@/lib/supabase/require-partner";

const validStatuses = new Set<ReportStatus>([
  "Pending",
  "In Progress",
  "Resolved",
]);

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/reports/[id]">,
) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid report identifier." }, { status: 400 });
  }

  const partner = await requirePartner();
  if (!partner.ok) {
    return NextResponse.json(
      { error: partner.error },
      { status: partner.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("status" in body) ||
    typeof body.status !== "string" ||
    !validStatuses.has(body.status as ReportStatus)
  ) {
    return NextResponse.json({ error: "Invalid report status." }, { status: 400 });
  }

  const requestedStatus = body.status as ReportStatus;
  const { data: current, error: currentError } = await partner.supabase
    .from("reportss")
    .select("status")
    .eq("id", id)
    .maybeSingle();

  if (currentError) {
    console.error("Partner report status query failed:", currentError.code);
    return NextResponse.json(
      { error: "Unable to update this report right now." },
      { status: 500 },
    );
  }
  if (!current) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (current.status === requestedStatus) {
    const { data: unchanged, error: unchangedError } = await partner.supabase
      .from("reportss")
      .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
      .eq("id", id)
      .single();
    if (unchangedError) {
      console.error("Partner report query failed:", unchangedError.code);
      return NextResponse.json(
        { error: "Unable to load this report right now." },
        { status: 500 },
      );
    }
    return NextResponse.json({ report: reportToPayload(unchanged) });
  }

  const validTransition =
    (current.status === "Pending" &&
      (requestedStatus === "In Progress" || requestedStatus === "Resolved")) ||
    (current.status === "In Progress" && requestedStatus === "Resolved");
  if (!validTransition) {
    return NextResponse.json(
      { error: "This report can no longer be moved to that status." },
      { status: 409 },
    );
  }

  const { data, error } = await partner.supabase
    .from("reportss")
    .update({ status: requestedStatus })
    .eq("id", id)
    .eq("status", current.status)
    .select("id,case_id,tracking_code,category,location,region,city,contact_phone,latitude,longitude,status,source,created_at,messages")
    .maybeSingle();

  if (error) {
    console.error("Partner report update failed:", error.code);
    return NextResponse.json(
      { error: "Unable to update this report right now." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "The report changed before your update. Refresh and try again." },
      { status: 409 },
    );
  }

  return NextResponse.json(
    { report: reportToPayload(data) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
