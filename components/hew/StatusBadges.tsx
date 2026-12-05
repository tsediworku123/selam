"use client";

import { useLanguage } from "@/lib/hew/i18n";
import type { AlertChannel, AlertPriority, CaseStatus } from "@/lib/types/hew";

export function PriorityBadge({ priority }: { priority: AlertPriority }) {
  const { t } = useLanguage();
  const styles: Record<AlertPriority, string> = {
    urgent: "bg-rose-100 text-rose-800 border-rose-200",
    medical: "bg-amber-100 text-amber-800 border-amber-200",
    standard: "bg-sky-100 text-sky-800 border-sky-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[priority]}`}
    >
      {t.priorities[priority]}
    </span>
  );
}

export function ChannelChip({ channel }: { channel: AlertChannel }) {
  const isUssd = channel === "ussd";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold tracking-wide uppercase ${
        isUssd
          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
          : "bg-purple-100 text-purple-800 border border-purple-200"
      }`}
    >
      {channel}
    </span>
  );
}

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  const { t } = useLanguage();
  const styles: Record<CaseStatus, string> = {
    New: "bg-rose-100 text-rose-800",
    Received: "bg-slate-100 text-slate-800",
    "Under Review": "bg-amber-100 text-amber-800",
    Assigned: "bg-indigo-100 text-indigo-800",
    "Referral Offered": "bg-purple-100 text-purple-800",
    "Support in Progress": "bg-emerald-100 text-emerald-800",
    Closed: "bg-zinc-200 text-zinc-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {t.caseStatuses[status]}
    </span>
  );
}
