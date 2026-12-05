"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock3,
  FileText,
  HeartHandshake,
  LogOut,
  Radio,
  ShieldAlert,
} from "lucide-react";
import {
  useReports,
  type PartnerAccess,
  type Report,
  type ReportStatus,
} from "@/context/ReportContext";

function formatReportTime(date: Date) {
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: ReportStatus }) {
  const className =
    status === "Pending"
      ? "status-pending"
      : status === "In Progress"
        ? "status-progress"
        : "status-resolved";
  return <span className={`status-badge ${className}`}>{status}</span>;
}

function ReportRow({
  report,
  onStatusChange,
}: {
  report: Report;
  onStatusChange: (id: string, status: ReportStatus) => void;
}) {
  const isFlashSos = report.source === "Flash SOS";
  const isEmergency = report.category === "SOS EMERGENCY";
  return (
    <tr className={isFlashSos || isEmergency ? "sos-row" : undefined}>
      <td><span className="case-id">#{report.caseId}</span></td>
      <td><span className="case-id">{report.trackingCode}</span></td>
      <td>
        <span className={`source-badge ${isFlashSos ? "source-sos" : "source-ussd"}`}>
          {isFlashSos ? <ShieldAlert size={12} /> : <Radio size={12} />}
          {isFlashSos ? "SOS" : "USSD"}
        </span>
      </td>
      <td>{report.category}</td>
      <td>
        <span>{report.location}</span>
        {report.latitude !== null && report.longitude !== null && (
          <small className="location-coordinates">
            {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
          </small>
        )}
      </td>
      <td>
        {report.phoneNumber ? (
          <a href={`tel:${report.phoneNumber}`}>{report.phoneNumber}</a>
        ) : (
          "—"
        )}
      </td>
      <td>{formatReportTime(report.timestamp)}</td>
      <td><StatusBadge status={report.status} /></td>
      <td>
        <div className="table-actions">
          <button
            className="table-action"
            disabled={report.status !== "Pending"}
            onClick={() => onStatusChange(report.id, "In Progress")}
            type="button"
          >
            Start
          </button>
          <button
            className="table-action"
            disabled={report.status === "Resolved"}
            onClick={() => onStatusChange(report.id, "Resolved")}
            type="button"
          >
            Resolve
          </button>
        </div>
      </td>
    </tr>
  );
}

function AccessPanel({ access }: { access: PartnerAccess }) {
  const { accessError, signInPartner } = useReports();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await signInPartner(email.trim(), password);
      setPassword("");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to sign in.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (access === "checking") {
    return (
      <section aria-live="polite" className="partner-auth-card">
        <span className="partner-auth-icon"><HeartHandshake size={23} /></span>
        <h2>Checking partner access</h2>
        <p>Verifying your secure session before loading report data…</p>
      </section>
    );
  }

  return (
    <section className="partner-auth-card">
      <span className="partner-auth-icon"><ShieldAlert size={23} /></span>
      <h2>{access === "not-partner" ? "Partner access required" : "Partner sign in"}</h2>
      <p>
        Reports contain sensitive information. Sign in with an approved partner
        account to view and manage cases.
      </p>
      {access === "unavailable" && (
        <p className="auth-error" role="alert">{accessError}</p>
      )}
      {access === "not-partner" && (
        <p className="auth-error" role="alert">
          This account is not authorized. Contact your Tila administrator.
        </p>
      )}
      {access === "error" && accessError && (
        <p className="auth-error" role="alert">{accessError}</p>
      )}
      {access !== "unavailable" && (
        <form className="partner-auth-form" onSubmit={submit}>
          <label htmlFor="partner-email">Partner email</label>
          <input
            autoComplete="username"
            id="partner-email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
          <label htmlFor="partner-password">Password</label>
          <input
            autoComplete="current-password"
            id="partner-password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {(formError || accessError) && (
            <p className="auth-error" role="alert">{formError ?? accessError}</p>
          )}
          <button className="button button-primary" disabled={submitting} type="submit">
            {submitting ? "Verifying..." : "Sign in securely"}
          </button>
        </form>
      )}
      <p className="auth-footnote">
        Partner accounts are created and approved by a Tila administrator.
      </p>
    </section>
  );
}

export default function PartnerDashboardPage() {
  const {
    reports,
    partnerAccess,
    loadingReports,
    accessError,
    updateReportStatus,
    refreshReports,
    signOutPartner,
  } = useReports();
  const [rowActionError, setRowActionError] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const pendingCount = reports.filter((report) => report.status === "Pending").length;
  const resolvedCount = reports.filter((report) => report.status === "Resolved").length;

  const changeStatus = async (id: string, status: ReportStatus) => {
    setRowActionError(null);
    try {
      await updateReportStatus(id, status);
    } catch (error) {
      setRowActionError(
        error instanceof Error ? error.message : "Unable to update this report.",
      );
    }
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOutPartner();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    }
  };

  if (partnerAccess !== "authorized") {
    return (
      <main className="page-section">
        <div className="page-shell">
          <div className="page-heading">
            <span className="eyebrow-small"><HeartHandshake size={13} /> Partner workspace</span>
            <h1>Support command center</h1>
            <p>Secure access keeps survivor reports visible only to approved support partners.</p>
          </div>
          <AccessPanel access={partnerAccess} />
        </div>
      </main>
    );
  }

  return (
    <main className="page-section">
      <div className="page-shell">
        <div className="dashboard-heading">
          <div className="page-heading">
            <span className="eyebrow-small"><HeartHandshake size={13} /> Partner workspace</span>
            <h1>Support command center</h1>
            <p>Review incoming reports and coordinate a thoughtful response.</p>
          </div>
          <div className="dashboard-actions">
            <span className="live-label"><span /> Supabase live feed</span>
            <button
              className="table-action sign-out-button"
              disabled={loadingReports}
              onClick={() => void refreshReports()}
              type="button"
            >
              {loadingReports ? "Refreshing…" : "Refresh"}
            </button>
            <button className="table-action sign-out-button" onClick={handleSignOut} type="button">
              <LogOut size={13} /> Sign out
            </button>
          </div>
        </div>
        {signOutError && <p className="auth-error" role="alert">{signOutError}</p>}
        {accessError && <p className="auth-error" role="alert">{accessError}</p>}
        {rowActionError && <p className="auth-error" role="alert">{rowActionError}</p>}

        <section aria-label="Report statistics" className="stats-grid">
          <article className="stat-card">
            <span className="stat-icon"><FileText size={19} /></span>
            <span><span className="stat-label">Total reports</span><strong className="stat-value">{reports.length}</strong></span>
          </article>
          <article className="stat-card">
            <span className="stat-icon stat-icon-pending"><Clock3 size={19} /></span>
            <span><span className="stat-label">Pending</span><strong className="stat-value">{pendingCount}</strong></span>
          </article>
          <article className="stat-card">
            <span className="stat-icon stat-icon-resolved"><Check size={19} /></span>
            <span><span className="stat-label">Resolved</span><strong className="stat-value">{resolvedCount}</strong></span>
          </article>
        </section>

        <section aria-label="Incoming reports" className="report-panel">
          <div className="report-panel-header">
            <h2>Incoming reports</h2>
            <span className="report-count">{reports.length} {reports.length === 1 ? "case" : "cases"}</span>
          </div>
          {loadingReports ? (
            <div aria-live="polite" className="empty-state">
              <span className="empty-state-icon"><Clock3 size={22} /></span>
              <h3>Loading reports</h3>
              <p>Fetching the latest cases securely from Supabase.</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon"><HeartHandshake size={24} /></span>
              <h3>No reports yet</h3>
              <p>New USSD and Flash SOS reports will appear here as soon as they are submitted.</p>
              <Link className="button button-primary" href="/ussd-sim">
                Try a report flow <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Case ID</th>
                    <th>Tracking code</th>
                    <th>Source</th>
                    <th>Category</th>
                    <th>Location</th>
                    <th>Contact</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <ReportRow
                      key={report.id}
                      onStatusChange={(id, status) => void changeStatus(id, status)}
                      report={report}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="safety-note" style={{ maxWidth: 700, marginTop: 16 }}>
          <ShieldAlert size={17} />
          <span>Report access is restricted to approved partner accounts. Recording a report does not dispatch emergency services.</span>
        </div>
      </div>
    </main>
  );
}
