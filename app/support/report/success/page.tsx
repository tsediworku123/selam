'use client';

import { useState } from 'react';
import Link from 'next/link';
import SupportShell from '@/components/support/SupportShell';
import { useSupportStore } from '@/lib/support/store';

export default function ReportSuccessPage() {
  const { reportReceipt, setReportReceipt, quickExit } = useSupportStore();
  const [copied, setCopied] = useState(false);

  async function copyBoth() {
    if (!reportReceipt) return;
    try {
      await navigator.clipboard.writeText(
        `Reference: ${reportReceipt.referenceCode}\nPasscode: ${reportReceipt.trackingPasscode}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  }

  return (
    <SupportShell
      title="Report Submitted"
      subtitle="Save your tracking credentials below. They are shown only once."
    >
      {!reportReceipt ? (
        <div className="rounded-3xl border border-[#e3daf6] bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-[#5d5375]">
            No active submission receipt in memory.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href="/support/track"
              className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Track a Report
            </Link>
            <Link
              href="/support/report"
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-xs font-semibold text-[#4c2889]"
            >
              Back to Overview
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-[#0f766e] bg-white p-6 shadow-sm sm:p-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#e6f7f4] px-3 py-1 text-xs font-semibold text-[#0f766e]">
            ✓ Submitted · {reportReceipt.attachedEvidenceCount} Evidence Item(s)
            Linked
          </span>
          <h2 className="mt-3 text-xl font-bold text-[#1e1433]">
            Your secure tracking credentials
          </h2>
          <p className="mt-1 text-sm text-[#5d5375]">
            We hash your tracking passcode one-way and cannot retrieve it after
            you leave this screen.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-4">
              <p className="text-xs font-semibold text-[#4c2889]">
                Reference Code
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1e1433] select-all">
                {reportReceipt.referenceCode}
              </p>
            </div>
            <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
              <p className="text-xs font-semibold text-[#0f766e]">
                Tracking Passcode
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1e1433] select-all">
                {reportReceipt.trackingPasscode}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={copyBoth}
              className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-5 py-2.5 text-xs font-semibold text-[#4c2889]"
            >
              {copied ? 'Copied Credentials' : 'Copy Credentials'}
            </button>
            <Link
              href="/support/track"
              onClick={() => setReportReceipt(null)}
              className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Go to Track Status
            </Link>
            <button
              type="button"
              onClick={quickExit}
              className="rounded-full bg-[#24183b] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Quick Exit Now
            </button>
          </div>
        </div>
      )}
    </SupportShell>
  );
}
