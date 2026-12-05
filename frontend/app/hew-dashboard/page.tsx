"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Building2,
  HeartPulse,
  Lock,
  Phone,
  PlusCircle,
  ShieldAlert,
} from "lucide-react";
import { AlertCard } from "@/components/hew/AlertCard";
import { HewShell } from "@/components/hew/HewShell";
import { useLanguage } from "@/lib/hew/i18n";
import {
  createCaseFromAlert,
  fetchAlerts,
  fetchSupportServices,
  fetchTeam5Referrals,
  simulateIncomingAlert,
  subscribeToAlerts,
  updateAlertStatus,
  updateTeam5ReferralStatus,
  type Team5ReferralSummary,
} from "@/lib/hew/store";
import type {
  AlertPriority,
  AlertRecord,
  AlertStatus,
  ResponderSession,
  SupportService,
} from "@/lib/types/hew";

function OverviewContent({ session }: { session: ResponderSession }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [services, setServices] = useState<SupportService[]>([]);
  const [referrals, setReferrals] = useState<Team5ReferralSummary[]>([]);
  const [filterPriority, setFilterPriority] = useState<
    "all" | AlertPriority
  >("all");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [loadedAlerts, loadedServices, loadedReferrals] = await Promise.all([
        fetchAlerts(session.mode, session.organization.id),
        fetchSupportServices(session.mode),
        fetchTeam5Referrals(),
      ]);
      if (!active) return;
      setAlerts(loadedAlerts);
      setServices(loadedServices);
      setReferrals(loadedReferrals);
    })();

    const unsubscribe = subscribeToAlerts(
      session.mode,
      (inserted) => {
        setAlerts((prev) => {
          if (prev.some((a) => a.id === inserted.id)) return prev;
          return [inserted, ...prev];
        });
        setHighlightedId(inserted.id);
      },
      (updated) => {
        setAlerts((prev) =>
          prev.map((a) => (a.id === updated.id ? updated : a))
        );
      }
    );

    const intervalId = window.setInterval(() => {
      void fetchTeam5Referrals().then((list) => {
        if (active) setReferrals(list);
      });
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      unsubscribe();
    };
  }, [session.mode, session.organization.id]);

  const counts = useMemo(
    () => ({
      urgent: alerts.filter((a) => a.priority === "urgent").length,
      medical: alerts.filter((a) => a.priority === "medical").length,
      standard: alerts.filter((a) => a.priority === "standard").length,
    }),
    [alerts]
  );

  const visibleAlerts = useMemo(() => {
    if (filterPriority === "all") return alerts;
    return alerts.filter((a) => a.priority === filterPriority);
  }, [alerts, filterPriority]);

  async function handleStatusChange(alertId: string, status: AlertStatus) {
    const updated = await updateAlertStatus(session.mode, alertId, status);
    setAlerts(updated);
  }

  async function handleOpenCase(alert: AlertRecord) {
    const created = await createCaseFromAlert(session.mode, alert, session);
    router.push(`/hew-dashboard/cases/${created.id}`);
  }

  async function handleReferralStatus(referenceCode: string, status: string) {
    const ok = await updateTeam5ReferralStatus(referenceCode, status);
    if (ok) {
      setReferrals((prev) =>
        prev.map((r) =>
          r.reference_code === referenceCode ? { ...r, status } : r
        )
      );
    }
  }

  async function handleSimulateAlert() {
    setSimulating(true);
    const created = await simulateIncomingAlert(
      session.mode,
      session.organization.id
    );
    setAlerts((prev) => {
      if (prev.some((a) => a.id === created.id)) return prev;
      return [created, ...prev];
    });
    setHighlightedId(created.id);
    setSimulating(false);
  }

  const filterChips: { value: "all" | AlertPriority; label: string }[] = [
    { value: "all", label: t.common.all },
    { value: "urgent", label: t.priorities.urgent },
    { value: "medical", label: t.priorities.medical },
    { value: "standard", label: t.priorities.standard },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {t.overview.title}
          </h1>
          <p className="text-sm text-slate-500">
            {t.overview.subtitlePrefix} {session.organization.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSimulateAlert}
          disabled={simulating}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
        >
          <PlusCircle className="h-4 w-4" />
          {simulating ? t.overview.simulatingBtn : t.overview.simulateBtn}
        </button>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-rose-700">
              {t.priorities.urgent}
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {counts.urgent}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t.overview.urgentDesc}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              {t.priorities.medical}
            </span>
            <HeartPulse className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {counts.medical}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {t.overview.medicalDesc}
          </p>
        </div>

        <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-sky-700">
              {t.priorities.standard}
            </span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {counts.standard}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {t.overview.standardDesc}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {t.overview.feedTitle}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {filterChips.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setFilterPriority(chip.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    filterPriority === chip.value
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {visibleAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <svg
                className="h-14 w-14 text-slate-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 13.5h3.86a2.25 2.25 0 0 1 2.012 1.244l.256.512a2.25 2.25 0 0 0 2.013 1.244h3.218a2.25 2.25 0 0 0 2.013-1.244l.256-.512a2.25 2.25 0 0 1 2.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 0 0-2.15-1.588H6.911a2.25 2.25 0 0 0-2.15 1.588L2.35 13.177a2.25 2.25 0 0 0-.1.661Z"
                />
              </svg>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                {t.overview.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t.overview.emptyDesc}
              </p>
            </div>
          ) : (
            <div id="alert-list" className="space-y-3">
              {visibleAlerts.map((alert) => (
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
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-purple-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Consented Referrals (Tila Support)
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void fetchTeam5Referrals().then(setReferrals);
                  }}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900"
                >
                  Refresh
                </button>
                <Link
                  href="/support/referral/status"
                  className="text-[11px] font-medium text-purple-800 hover:underline"
                >
                  Status page →
                </Link>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Incoming referrals from /support/referral. Status updates appear
              live for survivors.
            </p>

            {referrals.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                No referrals submitted yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {referrals.slice(0, 5).map((ref) => (
                  <div
                    key={ref.reference_code}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-purple-900">
                        {ref.reference_code}
                      </span>
                      <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-purple-900">
                        {ref.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">
                      {ref.service_name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ref.region}
                      {ref.kebele_or_area ? ` · ${ref.kebele_or_area}` : ""} ·{" "}
                      {ref.urgency}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(["accepted", "in_progress", "completed"] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              handleReferralStatus(ref.reference_code, st)
                            }
                            className={`rounded border px-2 py-0.5 text-[10px] font-medium transition ${
                              ref.status === st
                                ? "border-purple-700 bg-purple-800 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-purple-50"
                            }`}
                          >
                            {st.replace("_", " ")}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  {t.overview.servicesTitle}
                </h2>
              </div>
              <Link
                href="/support/services"
                className="text-[11px] font-medium text-purple-800 hover:underline"
              >
                Full directory →
              </Link>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {t.overview.servicesDesc}
            </p>

            <div className="mt-4 space-y-3">
              {services.slice(0, 6).map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">
                      {svc.name}
                    </p>
                    <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 border border-slate-200">
                      {svc.category}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    {svc.region} · {svc.availability}
                  </p>
                  {svc.address_hidden_for_safety ? (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-800">
                      <Lock className="h-3 w-3" />
                      {t.common.addressHidden}
                    </p>
                  ) : (
                    svc.phone && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <Phone className="h-3 w-3" />
                        {svc.phone}
                      </p>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function HewDashboardPage() {
  return <HewShell>{(session) => <OverviewContent session={session} />}</HewShell>;
}
