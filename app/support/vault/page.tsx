'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import SupportShell from '@/components/support/SupportShell';
import { useSupportStore } from '@/lib/support/store';

export default function VaultHomePage() {
  const {
    vaultSession,
    vaultItems,
    incompleteSessions,
    savedVaultDraft,
    refreshVaultEvidence,
    quickExit,
  } = useSupportStore();

  useEffect(() => {
    if (vaultSession) {
      void refreshVaultEvidence();
    }
  }, [vaultSession, refreshVaultEvidence]);

  return (
    <SupportShell
      title="Private Evidence Vault"
      subtitle="Preserve photos, audio, video, or documents privately without submitting a report."
    >
      <div className="space-y-6">
        {/* Welcome / Status Card */}
        <section className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efeafd] px-3 py-1 text-xs font-semibold text-[#4c2889]">
                {vaultSession ? 'Vault Active in Memory' : 'Vault Locked'}
              </span>
              <h2 className="mt-2.5 text-xl font-bold text-[#1e1433]">
                {vaultSession
                  ? 'Your private vault is ready.'
                  : 'Create or unlock a private vault to preserve evidence.'}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#5d5375]">
                Evidence stored here stays separate from formal incident
                reports. You decide if or when anything is ever shared.
              </p>
            </div>

            {!vaultSession ? (
              <Link
                href="/support/vault/access"
                className="rounded-full bg-[#4c2889] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
              >
                Create or Unlock Vault
              </Link>
            ) : (
              <Link
                href="/support/vault/capture"
                className="rounded-full bg-[#4c2889] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
              >
                Capture or Upload Evidence
              </Link>
            )}
          </div>
        </section>

        {/* Action Grid matching reference dashboard */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/support/vault/capture"
            className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-5 transition hover:-translate-y-0.5 hover:border-[#4c2889]"
          >
            <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-[#4c2889] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
            <h3 className="mt-4 text-sm font-bold text-[#1e1433]">
              Capture &amp; Preserve
            </h3>
            <p className="mt-1 text-xs text-[#5d5375]">
              Camera photo/video, mic audio, or file upload with integrity
              verification.
            </p>
          </Link>

          <Link
            href="/support/vault/evidence"
            className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-5 transition hover:-translate-y-0.5 hover:border-[#0f766e]"
          >
            <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-[#0f766e] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <h3 className="mt-4 text-sm font-bold text-[#1e1433]">
              Saved Evidence ({vaultSession ? vaultItems.length : 'Locked'})
            </h3>
            <p className="mt-1 text-xs text-[#2d5753]">
              Review verification status, preview via short-lived links, or
              delete items.
            </p>
          </Link>

          <Link
            href="/support/report/category"
            className="rounded-2xl border border-[#e3daf6] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#4c2889]"
          >
            <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-[#6d48b8] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </span>
            <h3 className="mt-4 text-sm font-bold text-[#1e1433]">
              Report When Ready
            </h3>
            <p className="mt-1 text-xs text-[#5d5375]">
              Submit a formal report later using preserved evidence or without
              evidence.
            </p>
          </Link>

          <button
            type="button"
            onClick={quickExit}
            className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-left transition hover:-translate-y-0.5 hover:border-rose-400"
          >
            <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-[#24183b] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            <h3 className="mt-4 text-sm font-bold text-[#1e1433]">
              Leave Without Reporting
            </h3>
            <p className="mt-1 text-xs text-[#5d5375]">
              Clear in-memory session immediately and return to the homepage.
            </p>
          </button>
        </section>

        {vaultSession && savedVaultDraft && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-5">
            <div>
              <p className="text-sm font-bold text-[#4c2889]">
                Saved Report Draft Ready in Vault
              </p>
              <p className="mt-0.5 text-xs text-[#5d5375]">
                Your previously filled details and{' '}
                {savedVaultDraft.selectedEvidenceIds.length} selected evidence
                item(s) are saved and ready whenever you decide to submit.
              </p>
            </div>
            <Link
              href="/support/report/review"
              className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3d1f70]"
            >
              Resume &amp; Submit Report →
            </Link>
          </section>
        )}

        {vaultSession && incompleteSessions.length > 0 && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h3 className="text-sm font-semibold text-amber-950">
              Unverified or Interrupted Uploads ({incompleteSessions.length})
            </h3>
            <p className="mt-1 text-xs text-amber-900">
              These upload sessions were not verified yet and are not saved as
              vault evidence. Visit Saved Evidence or Capture to retry.
            </p>
          </section>
        )}

        {/* Privacy & Limitations Notice */}
        <section className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-5">
          <h3 className="text-sm font-semibold text-[#0f766e]">
            Important Privacy &amp; Device Limitations
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#2d5753]">
            <li>
              Vault keys and tracking passcodes are hashed one-way and cannot be
              recovered if both your access key and recovery key are lost.
            </li>
            <li>
              Camera and microphone indicators on your phone or computer will
              remain visible while recording, as required by your device OS.
            </li>
            <li>
              Quick Exit clears this app&apos;s memory, but it cannot delete browser
              history, OS photo gallery files, or ISP/network logs on a shared
              device.
            </li>
          </ul>
        </section>
      </div>
    </SupportShell>
  );
}
