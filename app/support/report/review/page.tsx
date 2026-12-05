'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import ReportStepper from '@/components/support/ReportStepper';
import { CANONICAL_REPORT_CATEGORIES } from '@/lib/reporting/types';
import { useSupportStore, type ReportReceipt } from '@/lib/support/store';

export default function ReportReviewPage() {
  const router = useRouter();
  const {
    vaultSession,
    reportDraft,
    updateReportDraft,
    resetReportDraft,
    saveDraftToVault,
    refreshVaultEvidence,
    setReportReceipt,
    quickExit,
  } = useSupportStore();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState<string | null>(null);

  const categoryLabel =
    CANONICAL_REPORT_CATEGORIES.find((c) => c.slug === reportDraft.categorySlug)
      ?.label ?? 'Not selected';

  async function handleSubmit() {
    setError(null);
    if (!reportDraft.categorySlug || reportDraft.incidentSummary.trim().length < 5) {
      setError('Please complete Category and Incident Details before submitting.');
      return;
    }
    if (!reportDraft.consentGiven) {
      setError('Please confirm consent before submitting your report.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
      };
      if (reportDraft.selectedEvidenceIds.length > 0 && vaultSession) {
        headers.Authorization = `Bearer ${vaultSession.sessionToken}`;
      }

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          categorySlug: reportDraft.categorySlug,
          incidentSummary: reportDraft.incidentSummary,
          incidentTimeframe: reportDraft.incidentTimeframe || undefined,
          locationText: reportDraft.locationText || undefined,
          immediateDanger: reportDraft.immediateDanger,
          consentGiven: reportDraft.consentGiven,
          evidenceIds: reportDraft.selectedEvidenceIds,
        }),
      });

      const data = (await res.json()) as ReportReceipt & { error?: string };
      if (!res.ok || !data.referenceCode || !data.trackingPasscode) {
        throw new Error(data.error ?? 'Could not submit report.');
      }

      setReportReceipt(data);
      resetReportDraft();
      if (vaultSession) {
        void refreshVaultEvidence();
      }
      router.replace('/support/report/success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SupportShell
      title="Review & Submit"
      subtitle="Verify your report details and give explicit consent before submission."
    >
      <ReportStepper activeStep={4}>
        <div className="space-y-5">
          <div className="divide-y divide-[#efeafd] rounded-2xl border border-[#e3daf6] bg-[#faf8fe]">
            <div className="p-4">
              <p className="text-xs font-semibold text-[#695f80]">Category</p>
              <p className="mt-1 text-sm font-semibold text-[#1e1433]">
                {categoryLabel}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-[#695f80]">Summary</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#1e1433]">
                {reportDraft.incidentSummary || 'Not provided yet'}
              </p>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-[#695f80]">Date / Time</p>
                <p className="mt-0.5 text-sm text-[#1e1433]">
                  {reportDraft.incidentTimeframe || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#695f80]">Location</p>
                <p className="mt-0.5 text-sm text-[#1e1433]">
                  {reportDraft.locationText || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#695f80]">
                  Attached Evidence
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#4c2889]">
                  {reportDraft.selectedEvidenceIds.length} verified item(s)
                </p>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-4">
            <input
              type="checkbox"
              checked={reportDraft.consentGiven}
              onChange={(e) => {
                setError(null);
                updateReportDraft({ consentGiven: e.target.checked });
              }}
              className="mt-0.5 h-4 w-4 accent-[#4c2889]"
            />
            <span className="text-xs leading-relaxed text-[#331a61]">
              I consent to submit this report and any selected evidence items for
              confidential support review. I understand that tracking credentials
              are generated once and cannot be recovered if lost.
            </span>
          </label>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          {draftSavedNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] px-4 py-3 text-xs text-[#0f766e]">
              <span>{draftSavedNotice}</span>
              <button
                type="button"
                onClick={quickExit}
                className="rounded-full bg-[#24183b] px-3.5 py-1 text-xs font-semibold text-white"
              >
                Leave Safely Now
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/support/report/evidence"
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375] hover:bg-[#f4f0fd]"
            >
              ← Back
            </Link>
            <div className="flex flex-wrap gap-2.5">
              {vaultSession && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await saveDraftToVault();
                    if (ok) {
                      setDraftSavedNotice(
                        'All details and selected evidence are saved & set inside your private vault. No formal report was submitted.'
                      );
                    } else {
                      setError('Could not save draft to vault right now.');
                    }
                  }}
                  className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-5 py-3 text-xs font-semibold text-[#0f766e] hover:bg-[#d9f3ef]"
                >
                  Save Draft in Vault (Don&apos;t Submit)
                </button>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-full bg-[#4c2889] px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70] disabled:opacity-50"
              >
                {submitting ? 'Submitting Securely...' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      </ReportStepper>
    </SupportShell>
  );
}
