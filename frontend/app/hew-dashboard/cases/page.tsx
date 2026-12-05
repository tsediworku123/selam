"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, MapPin, UserCheck } from "lucide-react";
import { HewShell } from "@/components/hew/HewShell";
import { CaseStatusBadge, PriorityBadge } from "@/components/hew/StatusBadges";
import { useLanguage } from "@/lib/hew/i18n";
import { fetchCases, formatRelativeTime } from "@/lib/hew/store";
import {
  CASE_STATUSES,
  type CaseAssignment,
  type CaseStatus,
  type ResponderSession,
} from "@/lib/types/hew";

function CasesContent({ session }: { session: ResponderSession }) {
  const { t } = useLanguage();
  const [cases, setCases] = useState<CaseAssignment[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | CaseStatus>("all");

  useEffect(() => {
    let active = true;
    fetchCases(session.mode, session.organization.id).then((data) => {
      if (active) setCases(data);
    });
    return () => {
      active = false;
    };
  }, [session.mode, session.organization.id]);

  const visible = useMemo(() => {
    if (statusFilter === "all") return cases;
    return cases.filter((c) => c.status === statusFilter);
  }, [cases, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {t.casesPage.title}
          </h1>
          <p className="text-sm text-slate-500">{t.casesPage.subtitle}</p>
        </div>

        <select
          aria-label="Filter cases by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | CaseStatus)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="all">{t.casesPage.allStatuses}</option>
          {CASE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.caseStatuses[s]}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {t.casesPage.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {visible.map((item) => (
            <Link
              key={item.id}
              href={`/hew-dashboard/cases/${item.id}`}
              className="group rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300 hover:shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                    {item.case_ref}
                  </span>
                  <PriorityBadge priority={item.priority} />
                  <CaseStatusBadge status={item.status} />
                </div>
                <span className="text-xs text-slate-500">
                  {t.casesPage.updated} {formatRelativeTime(item.updated_at)}
                </span>
              </div>

              <p className="mt-3 text-sm font-medium text-slate-900">
                {item.need_summary}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {item.region}
                    {item.kebele ? ` · ${item.kebele}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                    {item.assigned_member_name ?? t.casesPage.unassigned}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 group-hover:translate-x-0.5 transition">
                  {t.casesPage.openCase}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HewCasesPage() {
  return <HewShell>{(session) => <CasesContent session={session} />}</HewShell>;
}
