import type { Report, ReportRowPayload } from "@/lib/reports/types";
import type { PartnerReportRow } from "@/lib/supabase/database.types";

export function reportFromRow(row: PartnerReportRow): Report {
  const messages = Array.isArray(row.messages)
    ? row.messages.filter((message): message is string => typeof message === "string")
    : [];

  return {
    id: row.id,
    caseId: row.case_id,
    trackingCode: row.tracking_code,
    category: row.category,
    location: row.location,
    region: row.region,
    city: row.city,
    phoneNumber: row.contact_phone,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    source: row.source,
    timestamp: new Date(row.created_at),
    messages,
  };
}

export function reportToPayload(row: PartnerReportRow): ReportRowPayload {
  const report = reportFromRow(row);
  return {
    id: report.id,
    case_id: report.caseId,
    tracking_code: report.trackingCode,
    category: report.category,
    location: report.location,
    region: report.region,
    city: report.city,
    contact_phone: report.phoneNumber,
    latitude: report.latitude,
    longitude: report.longitude,
    status: report.status,
    source: report.source,
    created_at: report.timestamp.toISOString(),
    messages: report.messages,
  };
}
