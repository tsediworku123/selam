"use client";

import { useEffect, useState } from "react";
import { FileCheck2, Lock, MapPin, ShieldCheck } from "lucide-react";
import { HewShell } from "@/components/hew/HewShell";
import {
  CaseStatusBadge,
  ChannelChip,
  PriorityBadge,
} from "@/components/hew/StatusBadges";
import { useLanguage } from "@/lib/hew/i18n";
import { fetchConsentedReports, formatRelativeTime } from "@/lib/hew/store";
import type { ConsentedReport, ResponderSession } from "@/lib/types/hew";

function ReportsContent({ session }: { session: ResponderSession }) {
  const { t } = useLanguage();
  const [reports, setReports] = useState<ConsentedReport[]>([]);

  useEffect(() => {
    let active = true;
    fetchConsentedReports(session.mode, session.organization.id).then(
      (data) => {
        if (active) setReports(data);
      }
    );
    return () => {
      active = false;
    };
  }, [session.mode, session.organization.id]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          {t.reportsPage.title}
        </h1>
        <p className="text-sm text-slate-500">
          {t.reportsPage.subtitlePrefix}{" "}
          <strong>{session.organization.name}</strong>{" "}
          {t.reportsPage.subtitleSuffix}
        </p>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
          {t.reportsPage.accessNotice}
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {t.reportsPage.empty}
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article
              key={report.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                    {report.reference_code}
                  </span>
                  <ChannelChip channel={report.channel} />
                  <PriorityBadge priority={report.priority} />
                  <CaseStatusBadge status={report.status} />
                </div>
                <span className="text-xs text-slate-500">
                  {formatRelativeTime(report.created_at)}
                </span>
              </div>

              <div className="mt-3 space-y-2">
                <p className="text-sm font-semibold text-slate-900">
                  {t.reportsPage.category} {report.category}
                </p>
                <p className="text-sm text-slate-700">{report.summary}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {report.region}
                  {report.kebele ? ` · ${report.kebele}` : ""}
                </span>

                {report.has_evidence ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    {t.reportsPage.evidenceAttached}
                    {report.evidence_sha256 && (
                      <code className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                        SHA-256: {report.evidence_sha256.slice(0, 12)}…
                      </code>
                    )}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="h-3.5 w-3.5" />
                    {t.reportsPage.noAttachment}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HewReportsPage() {
  return (
    <HewShell>{(session) => <ReportsContent session={session} />}</HewShell>
  );
}
