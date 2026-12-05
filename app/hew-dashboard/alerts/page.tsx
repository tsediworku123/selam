"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PlusCircle, Search } from "lucide-react";
import { AlertCard } from "@/components/hew/AlertCard";
import { HewShell } from "@/components/hew/HewShell";
import { useLanguage } from "@/lib/hew/i18n";
import {
  createCaseFromAlert,
  fetchAlerts,
  simulateIncomingAlert,
  subscribeToAlerts,
  updateAlertStatus,
} from "@/lib/hew/store";
import type {
  AlertChannel,
  AlertPriority,
  AlertRecord,
  AlertStatus,
  ResponderSession,
} from "@/lib/types/hew";

function AlertsContent({ session }: { session: ResponderSession }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState<"all" | AlertChannel>(
    "all"
  );
  const [priorityFilter, setPriorityFilter] = useState<"all" | AlertPriority>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | AlertStatus>("all");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAlerts(session.mode, session.organization.id).then((data) => {
      if (active) setAlerts(data);
    });

    const unsubscribe = subscribeToAlerts(
      session.mode,
      (inserted) => {
        setAlerts((prev) =>
          prev.some((a) => a.id === inserted.id) ? prev : [inserted, ...prev]
        );
        setHighlightedId(inserted.id);
      },
      (updated) => {
        setAlerts((prev) =>
          prev.map((a) => (a.id === updated.id ? updated : a))
        );
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [session.mode, session.organization.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((a) => {
      if (channelFilter !== "all" && a.channel !== channelFilter) return false;
      if (priorityFilter !== "all" && a.priority !== priorityFilter)
        return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.anon_ref.toLowerCase().includes(q) ||
        a.need_type.toLowerCase().includes(q) ||
        a.region.toLowerCase().includes(q) ||
        (a.kebele?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [alerts, search, channelFilter, priorityFilter, statusFilter]);

  async function handleStatusChange(alertId: string, status: AlertStatus) {
    const updated = await updateAlertStatus(session.mode, alertId, status);
    setAlerts(updated);
  }

  async function handleOpenCase(alert: AlertRecord) {
    const c = await createCaseFromAlert(session.mode, alert, session);
    router.push(`/hew-dashboard/cases/${c.id}`);
  }

  async function handleSimulate() {
    const created = await simulateIncomingAlert(
      session.mode,
      session.organization.id
    );
    setAlerts((prev) =>
      prev.some((a) => a.id === created.id) ? prev : [created, ...prev]
    );
    setHighlightedId(created.id);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {t.alertsPage.title}
          </h1>
          <p className="text-sm text-slate-500">{t.alertsPage.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleSimulate}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          <PlusCircle className="h-4 w-4" />
          {t.alertsPage.simulateBtn}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.alertsPage.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by channel"
          value={channelFilter}
          onChange={(e) =>
            setChannelFilter(e.target.value as "all" | AlertChannel)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="all">{t.alertsPage.allChannels}</option>
          <option value="ussd">{t.alertsPage.ussdChannel}</option>
          <option value="web">{t.alertsPage.webChannel}</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as "all" | AlertPriority)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="all">{t.alertsPage.allPriorities}</option>
          <option value="urgent">{t.priorities.urgent}</option>
          <option value="medical">{t.priorities.medical}</option>
          <option value="standard">{t.priorities.standard}</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | AlertStatus)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="all">{t.alertsPage.allStatuses}</option>
          <option value="new">{t.alertStatuses.new}</option>
          <option value="seen">{t.alertStatuses.seen}</option>
          <option value="followed_up">{t.alertStatuses.followed_up}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {t.alertsPage.empty}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              isNewHighlight={alert.id === highlightedId}
              onStatusChange={handleStatusChange}
              onOpenCase={handleOpenCase}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function HewAlertsPage() {
  return <HewShell>{(session) => <AlertsContent session={session} />}</HewShell>;
}
