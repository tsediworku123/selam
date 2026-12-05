"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  Lock,
  MapPin,
  Send,
  UserCheck,
} from "lucide-react";
import { HewShell } from "@/components/hew/HewShell";
import { CaseStatusBadge, PriorityBadge } from "@/components/hew/StatusBadges";
import { useLanguage } from "@/lib/hew/i18n";
import {
  fetchCaseDetail,
  fetchOrgMembers,
  fetchSupportServices,
  formatRelativeTime,
  updateCaseRecord,
} from "@/lib/hew/store";
import {
  CASE_STATUSES,
  type CaseActivityLog,
  type CaseAssignment,
  type CaseStatus,
  type OrganizationMember,
  type ResponderSession,
  type SupportService,
} from "@/lib/types/hew";

function CaseDetailContent({ session }: { session: ResponderSession }) {
  const params = useParams<{ id: string }>();
  const caseId = params.id;
  const { t } = useLanguage();

  const [caseItem, setCaseItem] = useState<CaseAssignment | null>(null);
  const [logs, setLogs] = useState<CaseActivityLog[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [services, setServices] = useState<SupportService[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const [detail, orgMembers, svcList] = await Promise.all([
        fetchCaseDetail(session.mode, caseId),
        fetchOrgMembers(session.mode, session.organization.id),
        fetchSupportServices(session.mode),
      ]);
      if (!active) return;
      setCaseItem(detail.caseItem);
      setLogs(detail.logs);
      setMembers(orgMembers);
      setServices(svcList);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [session.mode, session.organization.id, caseId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        {t.caseDetail.loading}
      </div>
    );
  }

  if (!caseItem) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-slate-700">
          {t.caseDetail.notFound}
        </p>
        <Link
          href="/hew-dashboard/cases"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.caseDetail.backToCases}
        </Link>
      </div>
    );
  }

  async function handleStatusChange(nextStatus: CaseStatus) {
    if (!caseItem) return;
    const prev = caseItem.status;
    const res = await updateCaseRecord(
      session.mode,
      caseItem.id,
      { status: nextStatus },
      {
        actor_member_id: session.member.id,
        actor_name: session.member.full_name,
        action_type: "status_change",
        note: `Updated case status from ${prev} to ${nextStatus}.`,
        previous_status: prev,
        new_status: nextStatus,
      }
    );
    setCaseItem(res.caseItem);
    setLogs(res.logs);
  }

  async function handleAssignMember(memberId: string) {
    if (!caseItem) return;
    const chosen = members.find((m) => m.id === memberId);
    const res = await updateCaseRecord(
      session.mode,
      caseItem.id,
      {
        assigned_member_id: memberId,
        assigned_member_name: chosen?.full_name ?? "Responder",
      },
      {
        actor_member_id: session.member.id,
        actor_name: session.member.full_name,
        action_type: "assignment",
        note: `Assigned case to ${chosen?.full_name ?? "responder"}.`,
      }
    );
    setCaseItem(res.caseItem);
    setLogs(res.logs);
  }

  async function handleOfferReferral(serviceId: string) {
    if (!caseItem) return;
    const svc = services.find((s) => s.id === serviceId);
    const res = await updateCaseRecord(
      session.mode,
      caseItem.id,
      {
        referred_service_id: serviceId,
        status: "Referral Offered",
      },
      {
        actor_member_id: session.member.id,
        actor_name: session.member.full_name,
        action_type: "referral_offered",
        note: `Offered referral to ${svc?.name ?? "support service"}.`,
        previous_status: caseItem.status,
        new_status: "Referral Offered",
      }
    );
    setCaseItem(res.caseItem);
    setLogs(res.logs);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!caseItem || !note.trim()) return;
    const res = await updateCaseRecord(
      session.mode,
      caseItem.id,
      {},
      {
        actor_member_id: session.member.id,
        actor_name: session.member.full_name,
        action_type: "follow_up_note",
        note: note.trim(),
      }
    );
    setCaseItem(res.caseItem);
    setLogs(res.logs);
    setNote("");
  }

  const referredService = services.find(
    (s) => s.id === caseItem.referred_service_id
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/hew-dashboard/cases"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.caseDetail.backToCases}
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-xl font-bold text-slate-900">
              {caseItem.case_ref}
            </h1>
            <PriorityBadge priority={caseItem.priority} />
            <CaseStatusBadge status={caseItem.status} />
          </div>
          <span className="text-xs text-slate-500">
            {t.casesPage.updated} {formatRelativeTime(caseItem.updated_at)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              {t.caseDetail.permittedInfo}
            </h2>
            <p className="mt-2 text-sm text-slate-700">
              {caseItem.need_summary}
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              <span>
                <strong>{t.common.consentLocation}</strong> {caseItem.region}
                {caseItem.kebele ? ` · ${caseItem.kebele}` : ""}
              </span>
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ClipboardList className="h-4 w-4 text-emerald-700" />
              {t.caseDetail.recordFollowUp}
            </h2>
            <form onSubmit={handleAddNote} className="mt-3 space-y-3">
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.caseDetail.notePlaceholder}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Send className="h-3.5 w-3.5" />
                {t.caseDetail.saveNote}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              {t.caseDetail.activityHistory}
            </h2>
            {logs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                {t.caseDetail.noActivity}
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {logs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {log.actor_name}
                      </span>
                      <span className="text-slate-500">
                        {formatRelativeTime(log.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{log.note}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
            <div>
              <label
                htmlFor="case-status"
                className="block text-xs font-bold text-slate-800"
              >
                {t.caseDetail.caseStatus}
              </label>
              <select
                id="case-status"
                value={caseItem.status}
                onChange={(e) =>
                  handleStatusChange(e.target.value as CaseStatus)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {CASE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t.caseStatuses[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="assigned-member"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
              >
                <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                {t.caseDetail.assignedResponder}
              </label>
              <select
                id="assigned-member"
                value={caseItem.assigned_member_id ?? ""}
                onChange={(e) => handleAssignMember(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="" disabled>
                  {t.caseDetail.selectResponder}
                </option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="referral-service"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
              >
                <Building2 className="h-3.5 w-3.5 text-emerald-700" />
                {t.caseDetail.serviceReferral}
              </label>
              <select
                id="referral-service"
                value={caseItem.referred_service_id ?? ""}
                onChange={(e) => handleOfferReferral(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="" disabled>
                  {t.caseDetail.selectService}
                </option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.category})
                  </option>
                ))}
              </select>

              {referredService && (
                <div className="mt-2.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px] text-slate-600">
                  <p className="font-semibold text-slate-800">
                    {referredService.name}
                  </p>
                  <p className="mt-0.5">{referredService.availability}</p>
                  {referredService.address_hidden_for_safety && (
                    <p className="mt-1 inline-flex items-center gap-1 font-medium text-amber-800">
                      <Lock className="h-3 w-3" />
                      {t.common.shelterWithheld}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function HewCaseDetailPage() {
  return (
    <HewShell>{(session) => <CaseDetailContent session={session} />}</HewShell>
  );
}
