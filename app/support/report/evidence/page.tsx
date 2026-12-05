'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import ReportStepper from '@/components/support/ReportStepper';
import EvidenceCaptureUploader from '@/components/support/EvidenceCaptureUploader';
import SetVaultPinCard from '@/components/support/SetVaultPinCard';
import { useSupportStore } from '@/lib/support/store';

export default function ReportEvidencePage() {
  const router = useRouter();
  const {
    vaultSession,
    setVaultSession,
    oneTimeKeys,
    setOneTimeKeys,
    vaultItems,
    refreshVaultEvidence,
    reportDraft,
    updateReportDraft,
    saveDraftToVault,
    quickExit,
  } = useSupportStore();

  const [accessKeyInput, setAccessKeyInput] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (vaultSession) {
      void refreshVaultEvidence();
      if (reportDraft.categorySlug || reportDraft.incidentSummary.trim()) {
        void saveDraftToVault();
      }
    }
  }, [
    vaultSession,
    refreshVaultEvidence,
    saveDraftToVault,
    reportDraft.categorySlug,
    reportDraft.incidentSummary,
  ]);

  async function handleInlineUnlock(e: React.FormEvent) {
    e.preventDefault();
    setVaultBusy(true);
    setVaultError(null);
    try {
      const res = await fetch('/api/vault/unlock', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accessKey: accessKeyInput }),
      });
      const data = (await res.json()) as {
        vaultId?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.vaultId || !data.sessionToken || !data.expiresAt) {
        throw new Error(data.error ?? 'Invalid vault access key.');
      }
      setVaultSession({
        vaultId: data.vaultId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      });
      setAccessKeyInput('');
      await refreshVaultEvidence(data.sessionToken);
      if (reportDraft.categorySlug || reportDraft.incidentSummary.trim()) {
        await saveDraftToVault(reportDraft, data.sessionToken);
      }
      setSaveMessage('Existing vault unlocked. Select saved files below or add new ones.');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setVaultBusy(false);
    }
  }

  function toggleEvidence(id: string) {
    const exists = reportDraft.selectedEvidenceIds.includes(id);
    const nextIds = exists
      ? reportDraft.selectedEvidenceIds.filter((item) => item !== id)
      : [...reportDraft.selectedEvidenceIds, id];
    const nextDraft = { ...reportDraft, selectedEvidenceIds: nextIds };
    updateReportDraft({ selectedEvidenceIds: nextIds });
    if (vaultSession) {
      void saveDraftToVault(nextDraft);
    }
  }

  async function handleSaveWithoutSubmitting() {
    if (!vaultSession) return;
    const ok = await saveDraftToVault();
    if (ok) {
      setSaveMessage(
        'Saved & set in your private vault. No formal report was submitted — save your keys below if you plan to return later.'
      );
    } else {
      setVaultError('Could not save draft right now. Please try again.');
    }
  }

  function handleContinue() {
    if (!reportDraft.categorySlug) {
      router.push('/support/report/category');
      return;
    }
    if (reportDraft.incidentSummary.trim().length < 5) {
      router.push('/support/report/details');
      return;
    }
    if (vaultSession) {
      void saveDraftToVault();
    }
    router.push('/support/report/review');
  }

  async function copyKey(val: string, label: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard may be blocked
    }
  }

  const needsCategoryOrDetails =
    !reportDraft.categorySlug || reportDraft.incidentSummary.trim().length < 5;

  return (
    <SupportShell
      title="Attach Evidence (Optional)"
      subtitle="Capture or upload immediately—no manual vault setup needed. A private vault is created automatically if you don't have one open."
    >
      <ReportStepper activeStep={3}>
        <div className="space-y-6">
          {/* 1. Zero-friction Capture & Upload immediately visible (auto-creates vault in urgent mode) */}
          <EvidenceCaptureUploader
            onVerified={(newItem) => {
              const nextIds = reportDraft.selectedEvidenceIds.includes(
                newItem.id
              )
                ? reportDraft.selectedEvidenceIds
                : [...reportDraft.selectedEvidenceIds, newItem.id];
              const nextDraft = {
                ...reportDraft,
                selectedEvidenceIds: nextIds,
              };
              updateReportDraft({ selectedEvidenceIds: nextIds });
              void saveDraftToVault(nextDraft);
              setSaveMessage(
                'Evidence verified, secured privately, and attached to your report.'
              );
            }}
          />

          {/* 2. Set a 4-digit PIN if a vault was auto-created */}
          <SetVaultPinCard />
          {oneTimeKeys && !oneTimeKeys.accessKey && (
            <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0f766e]">
                  4-Digit PIN Configured ({oneTimeKeys.pinLabel})
                </p>
                <button
                  type="button"
                  onClick={() => setOneTimeKeys(null)}
                  className="text-xs font-medium text-[#5d5375] underline"
                >
                  Hide
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#2d5753]">
                <span>Backup Recovery Key:</span>
                <span className="font-mono font-bold select-all">
                  {oneTimeKeys.recoveryKey}
                </span>
                <button
                  type="button"
                  onClick={() => copyKey(oneTimeKeys.recoveryKey, 'recovery')}
                  className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0f766e]"
                >
                  {copiedKey === 'recovery' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {/* 3. If unlocked: Select from Saved Vault Items. If locked: optional quick unlock for older files */}
          {vaultSession ? (
            <div className="rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#1e1433]">
                    Attached / Saved Vault Items ({vaultItems.length})
                  </h2>
                  <p className="text-xs text-[#5d5375]">
                    Checked items will attach when you submit your report.
                  </p>
                </div>
                {vaultItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const allIds = vaultItems.map((i) => i.id);
                      const nextDraft = {
                        ...reportDraft,
                        selectedEvidenceIds: allIds,
                      };
                      updateReportDraft({ selectedEvidenceIds: allIds });
                      void saveDraftToVault(nextDraft);
                    }}
                    className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-xs font-semibold text-[#4c2889]"
                  >
                    Select All
                  </button>
                )}
              </div>

              {vaultItems.length > 0 && (
                <div className="mt-3 space-y-2">
                  {vaultItems.map((item) => {
                    const checked = reportDraft.selectedEvidenceIds.includes(
                      item.id
                    );
                    return (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-xs transition ${
                          checked
                            ? 'border-[#4c2889] bg-white'
                            : 'border-[#e3daf6] bg-white/70'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEvidence(item.id)}
                            className="h-4 w-4 accent-[#4c2889]"
                          />
                          <span className="font-semibold text-[#1e1433]">
                            {item.label ||
                              `${item.mediaType.toUpperCase()} (${item.mimeType})`}
                          </span>
                        </span>
                        <span className="rounded-full bg-[#e6f7f4] px-2.5 py-0.5 text-[11px] font-medium text-[#0f766e]">
                          {item.verificationStatus}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleInlineUnlock}
              className="rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4"
            >
              <p className="text-xs font-semibold text-[#1e1433]">
                Optional: Already saved files in an earlier vault?
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  name="inline-vault-access-key"
                  autoComplete="new-password"
                  required
                  value={accessKeyInput}
                  onChange={(e) => setAccessKeyInput(e.target.value)}
                  placeholder="Enter VLT-XXXX-XXXX-XXXX"
                  className="min-w-[220px] flex-1 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 font-mono text-xs text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={vaultBusy}
                  className="rounded-full bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c625b] disabled:opacity-50"
                >
                  {vaultBusy ? 'Unlocking...' : 'Open Existing Vault'}
                </button>
              </div>
              {vaultError && (
                <p className="mt-2 text-xs text-rose-700">{vaultError}</p>
              )}
            </form>
          )}

          {saveMessage && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] px-4 py-3 text-xs text-[#0f766e]">
              <span>{saveMessage}</span>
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
              href={
                reportDraft.mode === 'immediate'
                  ? '/support/report'
                  : '/support/report/details'
              }
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375] hover:bg-[#f4f0fd]"
            >
              ← Back
            </Link>

            <div className="flex flex-wrap gap-2.5">
              {vaultSession && (
                <button
                  type="button"
                  onClick={handleSaveWithoutSubmitting}
                  className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-4 py-2.5 text-xs font-semibold text-[#0f766e] hover:bg-[#d9f3ef]"
                >
                  Save Draft (Don&apos;t Submit Yet)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  updateReportDraft({ selectedEvidenceIds: [] });
                  handleContinue();
                }}
                className="rounded-full border border-[#dcd0fb] bg-white px-4 py-2.5 text-xs font-medium text-[#4c2889] hover:bg-[#f4f0fd]"
              >
                Skip Evidence →
              </button>
              <button
                type="button"
                onClick={handleContinue}
                className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70]"
              >
                {needsCategoryOrDetails
                  ? 'Continue to Category & Details →'
                  : `Review & Report (${reportDraft.selectedEvidenceIds.length}) →`}
              </button>
            </div>
          </div>
        </div>
      </ReportStepper>
    </SupportShell>
  );
}
