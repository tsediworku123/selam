'use client';

import Link from 'next/link';
import SupportShell from '@/components/support/SupportShell';
import EvidenceCaptureUploader from '@/components/support/EvidenceCaptureUploader';
import SetVaultPinCard from '@/components/support/SetVaultPinCard';
import { useSupportStore } from '@/lib/support/store';

export default function VaultCapturePage() {
  const { vaultSession, oneTimeKeys, quickExit } = useSupportStore();

  return (
    <SupportShell
      title="Capture & Preserve Evidence"
      subtitle="Upload directly to private cloud storage immediately—no setup needed."
    >
      <div className="space-y-6">
        {!vaultSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] px-5 py-3.5 text-xs text-[#0f766e]">
            <span>
              Start capturing or selecting a file right away. You can set a
              4-digit PIN afterward to reopen it anytime.
            </span>
            <Link
              href="/support/vault/access"
              className="font-semibold underline"
            >
              Or unlock with 4-digit PIN
            </Link>
          </div>
        )}

        <EvidenceCaptureUploader />

        <SetVaultPinCard />

        {oneTimeKeys && !oneTimeKeys.accessKey && (
          <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4 text-xs text-[#0f766e]">
            <strong>PIN Saved:</strong> {oneTimeKeys.pinLabel}. Backup
            Recovery Key:{' '}
            <span className="font-mono font-bold select-all">
              {oneTimeKeys.recoveryKey}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3daf6] bg-white p-5">
          <p className="text-xs text-[#5d5375]">
            Evidence saved in your vault is <strong>not</strong> submitted as a
            formal report until you choose to include it.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/support/vault/evidence"
              className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-4 py-2 text-xs font-semibold text-[#4c2889]"
            >
              View Saved Evidence
            </Link>
            <button
              type="button"
              onClick={quickExit}
              className="rounded-full bg-[#24183b] px-4 py-2 text-xs font-semibold text-white"
            >
              Preserve &amp; Exit Safely
            </button>
          </div>
        </div>
      </div>
    </SupportShell>
  );
}
