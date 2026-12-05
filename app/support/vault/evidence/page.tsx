'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import { useSupportStore } from '@/lib/support/store';

export default function VaultEvidencePage() {
  const router = useRouter();
  const {
    vaultSession,
    vaultItems,
    incompleteSessions,
    refreshVaultEvidence,
    reportDraft,
    updateReportDraft,
  } = useSupportStore();

  const [previewData, setPreviewData] = useState<{
    url: string;
    mimeType: string;
    label: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (vaultSession) {
      void refreshVaultEvidence();
    }
  }, [vaultSession, refreshVaultEvidence]);

  async function handleAuthorizedView(evidenceId: string, mimeType: string, label: string | null) {
    if (!vaultSession) return;
    setStatusError(null);
    setBusyId(evidenceId);
    try {
      const res = await fetch(`/api/vault/evidence/${evidenceId}/download`, {
        headers: { Authorization: `Bearer ${vaultSession.sessionToken}` },
      });
      const data = (await res.json()) as { signedUrl?: string; error?: string };
      if (!res.ok || !data.signedUrl) {
        throw new Error(data.error ?? 'Could not authorize access.');
      }
      setPreviewData({
        url: data.signedUrl,
        mimeType,
        label: label || mimeType,
      });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to open file.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmedDelete(evidenceId: string) {
    if (!vaultSession) return;
    setStatusError(null);
    setBusyId(evidenceId);
    try {
      const res = await fetch(`/api/vault/evidence/${evidenceId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${vaultSession.sessionToken}` },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not delete evidence.');
      }
      setConfirmDeleteId(null);
      updateReportDraft({
        selectedEvidenceIds: reportDraft.selectedEvidenceIds.filter(
          (id) => id !== evidenceId
        ),
      });
      await refreshVaultEvidence();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Deletion failed.');
    } finally {
      setBusyId(null);
    }
  }

  function toggleSelection(evidenceId: string) {
    const exists = reportDraft.selectedEvidenceIds.includes(evidenceId);
    const next = exists
      ? reportDraft.selectedEvidenceIds.filter((id) => id !== evidenceId)
      : [...reportDraft.selectedEvidenceIds, evidenceId];
    updateReportDraft({ selectedEvidenceIds: next });
  }

  return (
    <SupportShell
      title="Saved Vault Evidence"
      subtitle="Verified items stored privately. Select items only if you choose to include them in a report."
    >
      <div className="space-y-5">
        {!vaultSession ? (
          <div className="rounded-3xl border border-[#e3daf6] bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-[#1e1433]">
              Vault is locked
            </h2>
            <p className="mt-1 text-sm text-[#5d5375]">
              Enter your Vault Access Key to inspect saved items or attach them
              to a report.
            </p>
            <Link
              href="/support/vault/access"
              className="mt-4 inline-block rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white"
            >
              Unlock or Create Vault
            </Link>
          </div>
        ) : (
          <>
            {statusError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
                {statusError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3daf6] bg-white p-4">
              <p className="text-sm font-medium text-[#1e1433]">
                {vaultItems.length} verified item
                {vaultItems.length === 1 ? '' : 's'} ·{' '}
                {reportDraft.selectedEvidenceIds.length} selected for reporting
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/support/vault/capture"
                  className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-4 py-2 text-xs font-semibold text-[#4c2889]"
                >
                  + Add Evidence
                </Link>
                <button
                  type="button"
                  onClick={() => router.push('/support/report/category')}
                  className="rounded-full bg-[#4c2889] px-4 py-2 text-xs font-semibold text-white"
                >
                  Use Selected in Report →
                </button>
              </div>
            </div>

            {vaultItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#d8cef4] bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#1e1433]">
                  No verified evidence saved in this vault yet.
                </p>
                <Link
                  href="/support/vault/capture"
                  className="mt-3 inline-block rounded-full bg-[#4c2889] px-5 py-2 text-xs font-semibold text-white"
                >
                  Capture or Upload Evidence
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {vaultItems.map((item) => {
                  const selected = reportDraft.selectedEvidenceIds.includes(
                    item.id
                  );
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-5 transition ${
                        selected
                          ? 'border-[#4c2889] bg-[#f6f2fe]'
                          : 'border-[#e3daf6] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleSelection(item.id)}
                            aria-label={`Select ${item.label || item.mediaType}`}
                            className="mt-1 h-4 w-4 accent-[#4c2889]"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-[#efeafd] px-2.5 py-0.5 text-xs font-semibold uppercase text-[#4c2889]">
                                {item.mediaType}
                              </span>
                              <span className="rounded-full bg-[#e6f7f4] px-2.5 py-0.5 text-xs font-medium text-[#0f766e]">
                                {item.verificationStatus} · {item.scanStatus}
                              </span>
                              <span className="text-xs text-[#695f80]">
                                {(item.sizeBytes / 1024).toFixed(1)} KB
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-semibold text-[#1e1433]">
                              {item.label || `${item.mimeType} capture`}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] break-all text-[#695f80]">
                              SHA-256: {item.sha256Hash}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleAuthorizedView(
                                item.id,
                                item.mimeType,
                                item.label
                              )
                            }
                            className="rounded-full border border-[#dcd0fb] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4c2889] hover:bg-[#f4f0fd]"
                          >
                            Preview (60s link)
                          </button>

                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleConfirmedDelete(item.id)}
                                className="rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full bg-white px-3 py-1.5 text-xs text-[#5d5375] ring-1 ring-[#dcd0fb]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="rounded-full px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {incompleteSessions.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                {incompleteSessions.length} unverified or interrupted upload
                session(s) are not eligible for reporting. Re-upload via Capture
                &amp; Upload to verify.
              </div>
            )}
          </>
        )}

        {/* Authorized Short-Lived Signed Preview Modal */}
        {previewData && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-[#efeafd] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1e1433]">
                    {previewData.label}
                  </h3>
                  <p className="text-xs text-[#0f766e]">
                    Temporary authorized link (expires in 60 seconds)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewData(null)}
                  className="rounded-full bg-[#f4f0fd] px-3.5 py-1.5 text-xs font-semibold text-[#4c2889]"
                >
                  Close
                </button>
              </div>
              <div className="mt-4">
                {previewData.mimeType.startsWith('image/') && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewData.url}
                    alt={previewData.label}
                    className="max-h-[60vh] w-full rounded-xl object-contain"
                  />
                )}
                {previewData.mimeType.startsWith('video/') && (
                  <video
                    src={previewData.url}
                    controls
                    className="max-h-[60vh] w-full rounded-xl"
                  />
                )}
                {previewData.mimeType.startsWith('audio/') && (
                  <audio src={previewData.url} controls className="w-full" />
                )}
                {previewData.mimeType === 'application/pdf' && (
                  <a
                    href={previewData.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Open PDF in Temporary Tab
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </SupportShell>
  );
}
