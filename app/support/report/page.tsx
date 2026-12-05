'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import { getSession } from '@/lib/report/session';
import { useSupportStore } from '@/lib/support/store';

export default function SupportOverviewPage() {
  const router = useRouter();
  const { resetReportDraft } = useSupportStore();
  const handoffSession = getSession();

  function openReport() {
    resetReportDraft();
    router.push('/support/report/category');
  }

  return (
    <SupportShell
      title="You're safe here."
      subtitle="Use the Report page to submit or save a draft, or use your Private Vault to preserve evidence."
    >
      <div className="space-y-6">
        {handoffSession && (
          <div className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] px-5 py-3 text-xs text-[#4c2889]">
            Session context active ({handoffSession.region},{' '}
            {handoffSession.woreda}) — held only in memory.
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={openReport}
            className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-6 text-left transition hover:-translate-y-0.5 hover:border-[#4c2889]"
          >
            <h2 className="text-base font-bold text-[#1e1433]">
              Report Incident
            </h2>
            <p className="mt-1.5 text-xs text-[#5d5375]">
              One clean page for category, details, optional evidence, and
              submit or save.
            </p>
          </button>

          <Link
            href="/support/vault"
            className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-6 transition hover:-translate-y-0.5 hover:border-[#0f766e]"
          >
            <h2 className="text-base font-bold text-[#1e1433]">
              Private Vault
            </h2>
            <p className="mt-1.5 text-xs text-[#2d5753]">
              Capture, view, or manage preserved evidence privately without
              reporting.
            </p>
          </Link>

          <Link
            href="/support/track"
            className="rounded-2xl border border-[#e3daf6] bg-white p-6 transition hover:-translate-y-0.5 hover:border-[#4c2889]"
          >
            <h2 className="text-base font-bold text-[#1e1433]">
              Track Status
            </h2>
            <p className="mt-1.5 text-xs text-[#5d5375]">
              Check progress using your Reference Code and Tracking Passcode.
            </p>
          </Link>
        </section>

        <section className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-xs">
          <h2 className="text-sm font-bold text-[#1e1433]">
            Quick Privacy &amp; Control Notes
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#5d5375]">
            <li>
              You control all capture, uploads, and sharing. Nothing records
              automatically.
            </li>
            <li>
              Preserving evidence in the Private Vault never submits a formal
              report.
            </li>
            <li>
              Quick Exit clears this app&apos;s memory immediately, though it
              cannot erase browser history or OS photo galleries on shared
              devices.
            </li>
          </ul>
        </section>
      </div>
    </SupportShell>
  );
}
