"use client";

import { Clock, FolderPlus, MapPin } from "lucide-react";
import { ChannelChip, PriorityBadge } from "@/components/hew/StatusBadges";
import { useLanguage } from "@/lib/hew/i18n";
import { formatRelativeTime } from "@/lib/hew/store";
import type { AlertPriority, AlertRecord, AlertStatus } from "@/lib/types/hew";

interface AlertCardProps {
  alert: AlertRecord;
  isNewHighlight?: boolean;
  onStatusChange: (alertId: string, status: AlertStatus) => void;
  onOpenCase?: (alert: AlertRecord) => void;
}

const BORDER_BY_PRIORITY: Record<AlertPriority, string> = {
  urgent: "border-l-rose-500",
  medical: "border-l-amber-500",
  standard: "border-l-sky-500",
};

const STATUS_ACTIVE_CLASS: Record<AlertStatus, string> = {
  new: "bg-rose-600 text-white shadow-xs",
  seen: "bg-amber-500 text-white shadow-xs",
  followed_up: "bg-emerald-600 text-white shadow-xs",
};

export function AlertCard({
  alert,
  isNewHighlight = false,
  onStatusChange,
  onOpenCase,
}: AlertCardProps) {
  const { t } = useLanguage();
  const statuses: AlertStatus[] = ["new", "seen", "followed_up"];

  return (
    <article
      className={`rounded-xl border border-slate-200 border-l-4 ${
        BORDER_BY_PRIORITY[alert.priority]
      } bg-white p-4 shadow-xs transition hover:shadow-sm ${
        isNewHighlight ? "animate-hew-alert" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
            {alert.anon_ref}
          </span>
          <ChannelChip channel={alert.channel} />
          <PriorityBadge priority={alert.priority} />
          {alert.is_simulated && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {t.common.simulated}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          {formatRelativeTime(alert.created_at)}
        </span>
      </div>

      <div className="mt-3 space-y-1.5 text-sm text-slate-700">
        <p className="flex items-center gap-1.5 text-xs text-slate-600">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            <strong className="font-medium text-slate-700">
              {t.common.consentLocation}
            </strong>{" "}
            {alert.region}
            {alert.kebele ? ` · ${alert.kebele}` : ""}
          </span>
        </p>
        <p className="text-sm text-slate-900">
          <strong className="font-semibold">{t.common.needs}</strong>{" "}
          {alert.need_type}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div
          className="inline-flex rounded-lg bg-slate-100 p-0.5"
          role="group"
          aria-label={`Status for ${alert.anon_ref}`}
        >
          {statuses.map((value) => {
            const active = alert.status === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => onStatusChange(alert.id, value)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? STATUS_ACTIVE_CLASS[value]
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.alertStatuses[value]}
              </button>
            );
          })}
        </div>

        {onOpenCase && (
          <button
            type="button"
            onClick={() => onOpenCase(alert)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FolderPlus className="h-3.5 w-3.5 text-emerald-600" />
            {t.common.manageCase}
          </button>
        )}
      </div>
    </article>
  );
}
