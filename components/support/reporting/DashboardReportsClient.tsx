'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import {
  FileCheck2,
  FolderLock,
  Plus,
  Search,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { exitSupportSession } from '@/lib/support/actions';
import type {
  DashboardReportSummary,
  RegisteredUserProfile,
  TrustedContact,
} from '@/lib/reporting/service';
import type { ReportStatus, SafeContactMethod } from '@/lib/reporting/types';

const STATUS_LABELS: Record<ReportStatus, { label: string; style: string }> = {
  submitted: {
    label: 'Submitted',
    style: 'border-[#5b349a]/25 bg-[#f3effc] text-[#5b349a]',
  },
  under_review: {
    label: 'Under Review',
    style: 'border-[#0f5e53]/25 bg-[#eaf6f4] text-[#0f5e53]',
  },
  referred: {
    label: 'Referred to Support',
    style: 'border-[#2563eb]/25 bg-[#eff6ff] text-[#1d4ed8]',
  },
  resolved: {
    label: 'Resolved',
    style: 'border-[#15803d]/25 bg-[#f0fdf4] text-[#15803d]',
  },
  closed: {
    label: 'Closed',
    style: 'border-[#6b7280]/25 bg-[#f3f4f6] text-[#4b5563]',
  },
};

const CONTACT_METHOD_OPTIONS: Array<{ value: SafeContactMethod; label: string }> = [
  { value: 'none', label: 'Do not contact' },
  { value: 'phone', label: 'Safe phone call / SMS' },
  { value: 'email', label: 'Safe email' },
  { value: 'trusted_contact', label: 'Via trusted contact' },
  { value: 'in_person', label: 'In-person support center' },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function DashboardReportsClient() {
  const router = useRouter();
  const [reports, setReports] = useState<DashboardReportSummary[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  // Correction / Deletion request modal/inline state
  const [requestTargetId, setRequestTargetId] = useState<string | null>(null);
  const [requestType, setRequestType] = useState<'correction' | 'deletion'>('correction');
  const [requestReason, setRequestReason] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<string | null>(null);

  // Profile & Trusted contacts state
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [profile, setProfile] = useState<RegisteredUserProfile>({
    displayName: '',
    preferredContactMethod: 'none',
    preferredContactValue: '',
    trustedContacts: [],
  });
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [newContact, setNewContact] = useState<TrustedContact>({
    name: '',
    relationship: '',
    contact: '',
  });

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    setReportsError(null);
    try {
      const res = await fetch('/api/dashboard/reports', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.replace('/support/auth?next=/dashboard/reports');
          return;
        }
        throw new Error(data.error || 'Could not load your reports.');
      }
      setReports(data.reports ?? []);
    } catch (err) {
      setReportsError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoadingReports(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;

    async function initDashboard() {
      try {
        const [reportsRes, profileRes] = await Promise.all([
          fetch('/api/dashboard/reports', { cache: 'no-store' }),
          fetch('/api/dashboard/profile', { cache: 'no-store' }),
        ]);

        if (!active) return;

        if (reportsRes.status === 401) {
          router.replace('/support/auth?next=/dashboard/reports');
          return;
        }

        const reportsData = await reportsRes.json();
        if (!reportsRes.ok) {
          setReportsError(reportsData.error || 'Could not load your reports.');
        } else {
          setReports(reportsData.reports ?? []);
        }

        if (profileRes.ok) {
          const profileData = await profileRes.json();
          if (profileData.profile && active) {
            setProfile(profileData.profile);
          }
        }
      } catch (err) {
        if (active) {
          setReportsError(err instanceof Error ? err.message : 'Unable to load reports.');
        }
      } finally {
        if (active) {
          setLoadingReports(false);
          setLoadingProfile(false);
        }
      }
    }

    void initDashboard();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSignOut = async () => {
    await exitSupportSession();
    router.replace('/recipes');
    router.refresh();
  };

  const handleSubmitRequest = async (reportId: string) => {
    if (requestReason.trim().length < 5) {
      setRequestFeedback('Please provide at least a brief reason (5+ characters).');
      return;
    }

    setRequestBusy(true);
    setRequestFeedback(null);
    try {
      const res = await fetch(`/api/dashboard/reports/${encodeURIComponent(reportId)}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType,
          reason: requestReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit request.');
      }
      setRequestReason('');
      setRequestTargetId(null);
      setRequestFeedback(
        `${requestType === 'deletion' ? 'Deletion' : 'Correction'} request recorded securely.`
      );
      await loadReports();
    } catch (err) {
      setRequestFeedback(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setRequestBusy(false);
    }
  };

  const handleAddTrustedContact = () => {
    if (!newContact.name.trim() || !newContact.contact.trim()) {
      return;
    }
    setProfile((prev) => ({
      ...prev,
      trustedContacts: [
        ...prev.trustedContacts,
        {
          name: newContact.name.trim(),
          relationship: newContact.relationship.trim() || 'Trusted person',
          contact: newContact.contact.trim(),
        },
      ],
    }));
    setNewContact({ name: '', relationship: '', contact: '' });
  };

  const handleRemoveTrustedContact = (idx: number) => {
    setProfile((prev) => ({
      ...prev,
      trustedContacts: prev.trustedContacts.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileStatus(null);
    try {
      const res = await fetch('/api/dashboard/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings.');
      }
      setProfile(data.profile ?? profile);
      setProfileStatus('Account safety preferences updated.');
    } catch (err) {
      setProfileStatus(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <SupportShell
      mode="registered"
      title="Your Report Dashboard"
      subtitle="Review your submitted reports, check status updates without re-entering codes, or update your safe contact preferences."
    >
      <div className="space-y-6">
        {/* Summary Stats */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#e3dbf3] bg-white p-4 shadow-xs">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f3effc] text-[#5b349a]">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#6f6387]">Submitted Reports</p>
              <p className="text-xl font-bold text-[#1e1433]">{reports.length}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-[#e3dbf3] bg-white p-4 shadow-xs">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eef8f6] text-[#0f766e]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#6f6387]">Active / Open</p>
              <p className="text-xl font-bold text-[#1e1433]">
                {reports.filter((r) => r.status !== 'resolved' && r.status !== 'closed').length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-[#e3dbf3] bg-white p-4 shadow-xs">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f3effc] text-[#5b349a]">
              <FolderLock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#6f6387]">Vault Evidence Linked</p>
              <p className="text-xl font-bold text-[#1e1433]">
                {reports.reduce((acc, r) => acc + r.evidenceCount, 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3dbf3] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/support/report/registered/category"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5b349a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#492780]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Registered Report</span>
            </Link>
            <Link
              href="/support/vault"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d6c9ef] bg-[#faf7ff] px-4 py-2.5 text-sm font-medium text-[#4a2b7c] transition hover:bg-[#f1eafa]"
            >
              <FolderLock className="h-4 w-4" aria-hidden="true" />
              <span>Private Vault</span>
            </Link>
            <Link
              href="/support/track"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d6c9ef] bg-white px-4 py-2.5 text-sm font-medium text-[#4a2b7c] transition hover:bg-[#faf7ff]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Track by Code</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6c9ef] bg-white px-3.5 py-2 text-xs font-semibold text-[#5b349a] transition hover:bg-[#faf7ff]"
            >
              <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Profile &amp; PIN</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowProfilePanel((v) => !v)}
              className="rounded-xl border border-[#e3dbf3] bg-white px-3.5 py-2 text-xs font-medium text-[#5d5375] transition hover:bg-[#faf7ff]"
            >
              {showProfilePanel ? 'Hide Quick Edit' : 'Quick Edit Contacts'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-xl border border-[#e5d8f5] bg-[#fdfbff] px-3.5 py-2 text-xs font-semibold text-[#5d5375] transition hover:bg-[#f5effc]"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Optional Profile & Trusted Emergency Contacts Drawer */}
        {showProfilePanel && (
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-2xl border border-[#dfd5f4] bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#efeaf9] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#2b1a4d]">
                  Account Safety Preferences &amp; Trusted Contacts
                </h2>
                <p className="text-xs text-[#5d5375]">
                  These optional details are stored only for your account and are never shared unless
                  you choose disclosure during reporting.
                </p>
              </div>
              {loadingProfile && <span className="text-xs text-[#6f6387]">Loading...</span>}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#3f2c65]">Preferred Name / Alias</span>
                <input
                  type="text"
                  maxLength={100}
                  value={profile.displayName}
                  onChange={(e) => setProfile((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Optional safe name"
                  className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3 py-2 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#3f2c65]">Safe Contact Method</span>
                <select
                  value={profile.preferredContactMethod}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      preferredContactMethod: e.target.value as SafeContactMethod,
                    }))
                  }
                  className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3 py-2 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                >
                  {CONTACT_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#3f2c65]">Safe Contact Details</span>
                <input
                  type="text"
                  maxLength={160}
                  value={profile.preferredContactValue}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, preferredContactValue: e.target.value }))
                  }
                  placeholder="Phone, email, or safe hours"
                  className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3 py-2 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-3 rounded-xl border border-[#ebe4f7] bg-[#faf8fe] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-[#5b349a]">
                  Trusted Emergency Contacts
                </span>
                <span className="text-xs text-[#6f6387]">
                  {profile.trustedContacts.length} saved
                </span>
              </div>

              {profile.trustedContacts.length > 0 && (
                <ul className="space-y-2">
                  {profile.trustedContacts.map((tc, idx) => (
                    <li
                      key={`${tc.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3dbf3] bg-white px-3 py-2 text-xs"
                    >
                      <div className="text-[#2b1a4d]">
                        <span className="font-semibold">{tc.name}</span>{' '}
                        <span className="text-[#6f6387]">({tc.relationship})</span> —{' '}
                        <span>{tc.contact}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTrustedContact(idx)}
                        className="font-medium text-[#b91c1c] hover:underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={newContact.name}
                  onChange={(e) => setNewContact((c) => ({ ...c, name: e.target.value }))}
                  placeholder="Contact name"
                  className="rounded-lg border border-[#d9cef0] bg-white px-3 py-1.5 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                />
                <input
                  type="text"
                  value={newContact.relationship}
                  onChange={(e) => setNewContact((c) => ({ ...c, relationship: e.target.value }))}
                  placeholder="Relationship (e.g. Sister)"
                  className="rounded-lg border border-[#d9cef0] bg-white px-3 py-1.5 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                />
                <input
                  type="text"
                  value={newContact.contact}
                  onChange={(e) => setNewContact((c) => ({ ...c, contact: e.target.value }))}
                  placeholder="Phone or safe note"
                  className="rounded-lg border border-[#d9cef0] bg-white px-3 py-1.5 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddTrustedContact}
                  className="rounded-lg border border-[#5b349a]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#5b349a] hover:bg-[#f4effc]"
                >
                  + Add Contact
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {profileStatus ? (
                <p className="text-xs font-medium text-[#137365]">{profileStatus}</p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-[#137365] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f5e53] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        )}

        {requestFeedback && (
          <div className="rounded-xl border border-[#bce0d8] bg-[#eef8f6] px-4 py-3 text-sm text-[#0f5e53]">
            {requestFeedback}
          </div>
        )}

        {reportsError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {reportsError}
          </div>
        )}

        {/* Reports List */}
        {loadingReports ? (
          <div className="rounded-2xl border border-[#e3dbf3] bg-white p-8 text-center text-sm text-[#5d5375]">
            Loading your reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-[#e3dbf3] bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-[#2b1a4d]">No registered reports yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#5d5375]">
              Reports submitted while signed in appear here automatically. You can also continue
              using anonymous reporting at any time without storing report history in an account.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                href="/support/report/registered/category"
                className="rounded-xl bg-[#5b349a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#492780]"
              >
                Start Registered Report
              </Link>
              <Link
                href="/support/report/anonymous"
                className="rounded-xl border border-[#d6c9ef] bg-white px-5 py-2.5 text-sm font-semibold text-[#4a2b7c] hover:bg-[#faf7ff]"
              >
                Switch to Anonymous Report
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => {
              const statusMeta = STATUS_LABELS[report.status] ?? STATUS_LABELS.submitted;
              const isExpanded = expandedReportId === report.id;
              const isRequesting = requestTargetId === report.id;

              return (
                <article
                  key={report.id}
                  className="rounded-2xl border border-[#e3dbf3] bg-white p-5 shadow-sm transition hover:border-[#cbbbe9]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#f4effc] px-2.5 py-1 font-mono text-xs font-bold text-[#4a2b7c]">
                          {report.referenceCode}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.style}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            report.hasEvidence
                              ? 'border-[#137365]/25 bg-[#eef8f6] text-[#0f5e53]'
                              : 'border-[#e5e7eb] bg-[#f9fafb] text-[#6b7280]'
                          }`}
                        >
                          {report.hasEvidence
                            ? `Evidence attached (${report.evidenceCount})`
                            : 'No evidence attached'}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-[#2b1a4d]">
                        {report.categoryLabel}
                      </h3>
                      <p className="text-xs text-[#6f6387]">
                        Submitted {formatDate(report.createdAt)} · Last updated{' '}
                        {formatDate(report.updatedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReportId(isExpanded ? null : report.id)
                        }
                        className="rounded-xl border border-[#d6c9ef] bg-[#faf7ff] px-3.5 py-2 text-xs font-semibold text-[#5b349a] hover:bg-[#efe8fb]"
                      >
                        {isExpanded ? 'Hide Details' : 'View Details & Updates'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRequestTargetId(isRequesting ? null : report.id);
                          setRequestReason('');
                          setRequestFeedback(null);
                        }}
                        className="rounded-xl border border-[#e3dbf3] bg-white px-3.5 py-2 text-xs font-medium text-[#5d5375] hover:bg-[#faf7ff]"
                      >
                        Request Change / Deletion
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details & Status History */}
                  {isExpanded && (
                    <div className="mt-4 space-y-4 border-t border-[#efeaf9] pt-4">
                      <div className="grid gap-3 text-sm sm:grid-cols-2">
                        <div className="rounded-xl bg-[#faf8fe] p-3.5 sm:col-span-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#6f6387]">
                            Incident Summary
                          </span>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[#2b1a4d]">
                            {report.incidentSummary}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#faf8fe] p-3.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#6f6387]">
                            Timeframe &amp; Location
                          </span>
                          <p className="mt-1 text-xs text-[#2b1a4d]">
                            Timeframe: {report.incidentTimeframe || 'Not provided'}
                          </p>
                          <p className="mt-0.5 text-xs text-[#2b1a4d]">
                            Area: {report.locationText || 'Not provided'}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#faf8fe] p-3.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#6f6387]">
                            Privacy &amp; Safety Settings
                          </span>
                          <p className="mt-1 text-xs text-[#2b1a4d]">
                            Identity shared with responder:{' '}
                            <strong>{report.discloseIdentity ? 'Yes (chosen)' : 'No (kept private)'}</strong>
                          </p>
                          <p className="mt-0.5 text-xs text-[#2b1a4d]">
                            Immediate danger flagged:{' '}
                            <strong>{report.immediateDanger ? 'Yes' : 'No'}</strong> · Assistance requested:{' '}
                            <strong>{report.assistanceRequested ? 'Yes' : 'No'}</strong>
                          </p>
                          <p className="mt-0.5 text-xs text-[#2b1a4d]">
                            Preferred contact: {report.safeContactMethod || 'none'}
                          </p>
                        </div>
                      </div>

                      {/* Permitted Status Updates */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-[#5b349a]">
                          Status History
                        </h4>
                        {report.history.length === 0 ? (
                          <p className="mt-1 text-xs text-[#6f6387]">
                            No status updates recorded yet.
                          </p>
                        ) : (
                          <ol className="mt-2 space-y-2">
                            {report.history.map((item, idx) => (
                              <li
                                key={`${item.createdAt}-${idx}`}
                                className="rounded-lg border border-[#ebe4f7] bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#2b1a4d]">
                                    {STATUS_LABELS[item.status]?.label ?? item.status}
                                  </span>
                                  <span className="text-[#6f6387]">
                                    {formatDate(item.createdAt)}
                                  </span>
                                </div>
                                {item.note && (
                                  <p className="mt-1 text-[#5d5375]">{item.note}</p>
                                )}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>

                      {report.requests.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-[#5b349a]">
                            Submitted Correction / Deletion Requests
                          </h4>
                          <ul className="mt-2 space-y-1.5">
                            {report.requests.map((req) => (
                              <li
                                key={req.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ebe4f7] bg-[#fcfbfe] px-3 py-2 text-xs"
                              >
                                <span className="text-[#2b1a4d]">
                                  <strong className="capitalize">{req.requestType}</strong>:{' '}
                                  {req.reason}
                                </span>
                                <span className="rounded-full bg-[#f3effc] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#5b349a]">
                                  {req.status}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efeaf9] pt-3 text-xs">
                        <span className="text-[#6f6387]">
                          Evidence files are stored encrypted in the vault and never exposed inline
                          in dashboards.
                        </span>
                        <Link
                          href="/support/track"
                          className="font-semibold text-[#137365] hover:underline"
                        >
                          Open Public Tracking Page →
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Correction or Deletion Request Form */}
                  {isRequesting && (
                    <div className="mt-4 space-y-3 rounded-xl border border-[#dfd5f4] bg-[#faf8fe] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#2b1a4d]">
                          Secure Report Change / Deletion Request ({report.referenceCode})
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setRequestType('correction')}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              requestType === 'correction'
                                ? 'bg-[#5b349a] text-white'
                                : 'border border-[#d6c9ef] bg-white text-[#5d5375]'
                            }`}
                          >
                            Request Correction
                          </button>
                          <button
                            type="button"
                            onClick={() => setRequestType('deletion')}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              requestType === 'deletion'
                                ? 'bg-[#b91c1c] text-white'
                                : 'border border-[#d6c9ef] bg-white text-[#5d5375]'
                            }`}
                          >
                            Request Deletion
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        maxLength={500}
                        value={requestReason}
                        onChange={(e) => setRequestReason(e.target.value)}
                        placeholder={
                          requestType === 'deletion'
                            ? 'Explain why you are requesting deletion where policy permits...'
                            : 'Describe what information needs to be corrected...'
                        }
                        className="w-full rounded-xl border border-[#d9cef0] bg-white p-2.5 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                      />

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRequestTargetId(null)}
                          className="rounded-lg border border-[#d6c9ef] bg-white px-3 py-1.5 text-xs font-medium text-[#5d5375]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={requestBusy}
                          onClick={() => handleSubmitRequest(report.id)}
                          className="rounded-lg bg-[#5b349a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#492780] disabled:opacity-60"
                        >
                          {requestBusy ? 'Sending...' : 'Submit Request'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </SupportShell>
  );
}
