'use client';

import { useState } from 'react';
import Link from 'next/link';
import SupportShell from '@/components/support/SupportShell';
import {
  REPORT_STATUS_LABELS,
  type ReportStatus,
} from '@/lib/reporting/types';

type TrackResult = {
  referenceCode: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  evidenceCount: number;
  history: Array<{
    status: ReportStatus;
    note: string | null;
    createdAt: string;
  }>;
};

export default function TrackReportPage() {
  const [referenceCode, setReferenceCode] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/reports/track', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ referenceCode, passcode }),
      });
      const data = (await res.json()) as TrackResult & { error?: string };
      if (!res.ok || !data.referenceCode) {
        throw new Error(data.error ?? 'Invalid reference code or passcode.');
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check status.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SupportShell
      title="Track Report Status"
      subtitle="Verify with both your reference code and tracking passcode. Sensitive report text is never shown here."
    >
      <div className="space-y-6">
        <form
          onSubmit={handleCheck}
          autoComplete="off"
          className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm sm:p-8"
        >
          <p className="mb-4 text-xs text-[#5d5375]">
            No email or account is used. Enter the <strong>Reference Code</strong>{' '}
            (<span className="font-mono">RPT-XXXXXX</span>) and{' '}
            <strong>Tracking Passcode</strong> (<span className="font-mono">XXXX-XXXX</span>)
            shown after submitting a report.{' '}
            <Link
              href="/support/report/category"
              className="font-semibold text-[#4c2889] underline"
            >
              Submit a report first →
            </Link>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1e1433]">
                Reference Code
              </label>
              <input
                type="text"
                name="tracking-reference"
                required
                autoComplete="one-time-code"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="e.g., RPT-XXXXXX"
                className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 font-mono text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1e1433]">
                Tracking Passcode
              </label>
              <input
                type="password"
                name="tracking-passcode"
                required
                autoComplete="new-password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="XXXX-XXXX"
                className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 font-mono text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70] disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {result && (
          <div className="rounded-3xl border border-[#bceae3] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeafd] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#695f80]">
                  Reference {result.referenceCode}
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#1e1433]">
                  Current Status: {REPORT_STATUS_LABELS[result.status]}
                </h2>
              </div>
              <span className="rounded-full bg-[#e6f7f4] px-3.5 py-1 text-xs font-semibold text-[#0f766e]">
                {result.evidenceCount} Attached Evidence Item(s)
              </span>
            </div>

            <ol className="mt-5 space-y-3">
              {result.history.map((item, idx) => (
                <li
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f8f6fc] px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#4c2889]">
                      {REPORT_STATUS_LABELS[item.status]}
                    </p>
                    {item.note && (
                      <p className="text-xs text-[#5d5375]">{item.note}</p>
                    )}
                  </div>
                  <span className="text-xs text-[#695f80]">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </SupportShell>
  );
}
