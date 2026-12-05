'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import EvidenceCaptureUploader from '@/components/support/EvidenceCaptureUploader';
import SetVaultPinCard from '@/components/support/SetVaultPinCard';
import {
  CANONICAL_REPORT_CATEGORIES,
  getCategoryQuickPrompts,
  getSuggestedDescription,
  isUntouchedSuggestedDescription,
  type ReportCategory,
} from '@/lib/reporting/types';
import {
  REGION_OPTIONS,
  buildLocationText,
  formatDateAndTime,
  getLocalDateIso,
  getLocalTimeHm,
  parseDateAndTime,
  parseLocationParts,
  reverseResolveLocation,
} from '@/lib/reporting/location-options';
import { useSupportStore, type ReportReceipt } from '@/lib/support/store';

export default function UnifiedReportForm() {
  const router = useRouter();
  const {
    vaultSession,
    setVaultSession,
    setOneTimeKeys,
    vaultItems,
    refreshVaultEvidence,
    reportDraft,
    updateReportDraft,
    resetReportDraft,
    saveDraftToVault,
    setReportReceipt,
    quickExit,
  } = useSupportStore();

  const [categories, setCategories] = useState<ReportCategory[]>(
    CANONICAL_REPORT_CATEGORIES
  );
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [unlockVaultName, setUnlockVaultName] = useState('');
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const initialDate = useMemo(() => {
    if (reportDraft.incidentTimeframe) {
      return parseDateAndTime(reportDraft.incidentTimeframe);
    }
    return { date: '', time: '' };
  }, [reportDraft.incidentTimeframe]);

  const initialLoc = useMemo(
    () => parseLocationParts(reportDraft.locationText),
    [reportDraft.locationText]
  );

  const [incidentDate, setIncidentDate] = useState(initialDate.date);
  const [incidentTime, setIncidentTime] = useState(initialDate.time);
  const [todayIso, setTodayIso] = useState('');
  const [region, setRegion] = useState(initialLoc.region);
  const [subArea, setSubArea] = useState(initialLoc.subArea);
  const [locationDetail, setLocationDetail] = useState(initialLoc.detail);

  useEffect(() => {
    fetch('/api/reports/categories')
      .then((res) => res.json())
      .then((data: { categories?: ReportCategory[] }) => {
        if (data.categories && data.categories.length > 0) {
          setCategories(data.categories);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setTodayIso((prev) => prev || getLocalDateIso());
    const patch: Partial<typeof reportDraft> = {};
    if (!reportDraft.categorySlug) {
      patch.categorySlug = 'physical-violence';
    }
    const targetCategory = reportDraft.categorySlug || 'physical-violence';
    if (!reportDraft.incidentSummary.trim()) {
      patch.incidentSummary = getSuggestedDescription(targetCategory);
    }
    if (!reportDraft.incidentTimeframe) {
      const defaultDate = initialDate.date || getLocalDateIso();
      const defaultTime = initialDate.time || getLocalTimeHm();
      setIncidentDate((prev) => prev || defaultDate);
      setIncidentTime((prev) => prev || defaultTime);
      patch.incidentTimeframe = formatDateAndTime(defaultDate, defaultTime);
    }
    if (Object.keys(patch).length > 0) {
      updateReportDraft(patch);
    }
  }, [
    initialDate.date,
    initialDate.time,
    reportDraft.categorySlug,
    reportDraft.incidentSummary,
    reportDraft.incidentTimeframe,
    updateReportDraft,
  ]);

  useEffect(() => {
    if (vaultSession) {
      void refreshVaultEvidence();
    }
  }, [vaultSession, refreshVaultEvidence]);

  const subAreas = region ? REGION_OPTIONS[region] ?? [] : [];
  const activeCategory = reportDraft.categorySlug || 'physical-violence';
  const quickPrompts = getCategoryQuickPrompts(activeCategory);

  function syncDate(nextDate: string, nextTime: string) {
    setIncidentDate(nextDate);
    setIncidentTime(nextTime);
    updateReportDraft({
      incidentTimeframe: formatDateAndTime(nextDate, nextTime),
    });
  }

  function syncLocation(nextRegion: string, nextSub: string, nextDetail: string) {
    setRegion(nextRegion);
    setSubArea(nextSub);
    setLocationDetail(nextDetail);
    updateReportDraft({
      locationText: buildLocationText(nextRegion, nextSub, nextDetail),
    });
  }

  function handleDetectLocation() {
    setLocationNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice('Location detection is not supported in this browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const resolved = await reverseResolveLocation(
          position.coords.latitude,
          position.coords.longitude,
          Math.round(position.coords.accuracy),
          region,
          subArea
        );
        syncLocation(resolved.region, resolved.subArea, resolved.detail);
        setLocationNotice(
          `Exact location detected${resolved.subArea ? ` (${resolved.subArea})` : ''} (±${Math.round(position.coords.accuracy)}m).`
        );
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationNotice('Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  function appendPrompt(prompt: string) {
    const current = reportDraft.incidentSummary.trim();
    if (current.includes(prompt)) return;
    setError(null);
    updateReportDraft({
      incidentSummary: current ? `${current}\n${prompt}` : prompt,
    });
  }

  async function handleUnlockVault() {
    if (!/^\d{4}$/.test(unlockPin)) {
      setUnlockError('Enter your 4-digit PIN.');
      return;
    }
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const res = await fetch('/api/vault/unlock', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          vaultName: unlockVaultName.trim() || undefined,
          pin: unlockPin,
        }),
      });
      const data = (await res.json()) as {
        vaultId?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.vaultId || !data.sessionToken || !data.expiresAt) {
        throw new Error(data.error ?? 'Invalid PIN or vault name.');
      }
      setVaultSession({
        vaultId: data.vaultId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      });
      setOneTimeKeys(null);
      setUnlockPin('');
      setUnlockVaultName('');
      await refreshVaultEvidence(data.sessionToken);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setUnlockBusy(false);
    }
  }

  function toggleEvidence(id: string) {
    const exists = reportDraft.selectedEvidenceIds.includes(id);
    const nextIds = exists
      ? reportDraft.selectedEvidenceIds.filter((item) => item !== id)
      : [...reportDraft.selectedEvidenceIds, id];
    updateReportDraft({ selectedEvidenceIds: nextIds });
  }

  async function handleSaveDraft() {
    setError(null);
    setDraftNotice(null);

    let token = vaultSession?.sessionToken;
    if (!token) {
      const res = await fetch('/api/vault', { method: 'POST' });
      const data = (await res.json()) as {
        vaultId?: string;
        accessKey?: string;
        recoveryKey?: string;
        sessionToken?: string;
        expiresAt?: string;
      };
      if (
        res.ok &&
        data.vaultId &&
        data.accessKey &&
        data.recoveryKey &&
        data.sessionToken &&
        data.expiresAt
      ) {
        token = data.sessionToken;
        setVaultSession({
          vaultId: data.vaultId,
          sessionToken: data.sessionToken,
          expiresAt: data.expiresAt,
        });
        setOneTimeKeys({
          accessKey: data.accessKey,
          recoveryKey: data.recoveryKey,
          kind: 'created',
        });
      }
    }

    if (!token) {
      setError('Could not save draft to private vault right now.');
      return;
    }

    const ok = await saveDraftToVault(reportDraft, token);
    if (ok) {
      setDraftNotice(
        'Saved & set in your private vault. No formal report was submitted.'
      );
    } else {
      setError('Could not save draft to vault right now.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!reportDraft.categorySlug) {
      setError('Please select a category.');
      return;
    }
    if (reportDraft.incidentSummary.trim().length < 5) {
      setError('Please enter at least 5 characters in the description.');
      return;
    }
    if (!reportDraft.consentGiven) {
      setError('Please confirm consent before submitting.');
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
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Category */}
      <section className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-[#1e1433]">
          Incident Category
        </h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const selected = activeCategory === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setError(null);
                  const shouldPrefill = isUntouchedSuggestedDescription(
                    reportDraft.incidentSummary
                  );
                  updateReportDraft({
                    categorySlug: cat.slug,
                    ...(shouldPrefill
                      ? { incidentSummary: getSuggestedDescription(cat.slug) }
                      : {}),
                  });
                }}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-2 border-[#4c2889] bg-[#f4f0fd] shadow-xs'
                    : 'border-[#e3daf6] bg-[#faf8fe] hover:border-[#b79ef2]'
                }`}
              >
                <p className="text-sm font-bold text-[#1e1433]">{cat.label}</p>
                <p className="mt-0.5 text-xs text-[#5d5375]">{cat.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Description + Date/Time + Location */}
      <section className="space-y-5 rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#1e1433]">
              Incident Details
            </h2>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() =>
                  updateReportDraft({
                    incidentSummary: getSuggestedDescription(activeCategory),
                  })
                }
                className="text-xs font-medium text-[#4c2889] underline"
              >
                Use suggested text
              </button>
              {reportDraft.incidentSummary && (
                <button
                  type="button"
                  onClick={() => updateReportDraft({ incidentSummary: '' })}
                  className="text-xs font-medium text-[#5d5375] underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <textarea
            rows={4}
            required
            maxLength={4000}
            value={reportDraft.incidentSummary}
            onChange={(e) => {
              setError(null);
              updateReportDraft({ incidentSummary: e.target.value });
            }}
            placeholder="Describe what happened..."
            className="mt-2 w-full rounded-2xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-3 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
          />
          {quickPrompts.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => appendPrompt(prompt)}
                  className="rounded-full border border-[#dcd0fb] bg-[#faf8fe] px-3 py-1 text-xs text-[#4c2889] hover:bg-[#f1ebff]"
                >
                  + {prompt}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="report-date"
              className="block text-xs font-medium text-[#5d5375]"
            >
              Date (optional)
            </label>
            <input
              id="report-date"
              type="date"
              max={todayIso || undefined}
              value={incidentDate}
              onChange={(e) => syncDate(e.target.value, incidentTime)}
              className="mt-1 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-sm text-[#1e1433]"
            />
          </div>
          <div>
            <label
              htmlFor="report-time"
              className="block text-xs font-medium text-[#5d5375]"
            >
              Time (optional)
            </label>
            <input
              id="report-time"
              type="time"
              value={incidentTime}
              onChange={(e) => syncDate(incidentDate, e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-sm text-[#1e1433]"
            />
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1e1433]">
              Location (optional)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={locating}
                onClick={handleDetectLocation}
                className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-3.5 py-1 text-xs font-semibold text-[#0f766e]"
              >
                {locating ? 'Locating...' : 'Use Current Location'}
              </button>
              {reportDraft.locationText && (
                <button
                  type="button"
                  onClick={() => {
                    setLocationNotice(null);
                    syncLocation('', '', '');
                  }}
                  className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-xs text-[#5d5375]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={region}
              onChange={(e) => syncLocation(e.target.value, '', locationDetail)}
              className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
            >
              <option value="">Region / City</option>
              {Object.keys(REGION_OPTIONS).map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
            <select
              disabled={!region}
              value={subArea}
              onChange={(e) =>
                syncLocation(region, e.target.value, locationDetail)
              }
              className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433] disabled:opacity-60"
            >
              <option value="">Sub-city / Zone</option>
              {subAreas.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={180}
              value={locationDetail}
              onChange={(e) => syncLocation(region, subArea, e.target.value)}
              placeholder="Building, street, woreda..."
              className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
            />
          </div>
          {locationNotice && (
            <p className="text-xs text-[#0f766e]">{locationNotice}</p>
          )}
        </div>

        <label className="flex items-start gap-3 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-3.5">
          <input
            type="checkbox"
            checked={reportDraft.immediateDanger}
            onChange={(e) =>
              updateReportDraft({ immediateDanger: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 accent-[#0f766e]"
          />
          <span className="text-xs text-[#2d5753]">
            <strong className="text-[#0f766e]">Immediate physical danger:</strong>{' '}
            Check this if you need priority review.
          </span>
        </label>
      </section>

      {/* 3. Evidence (Optional) */}
      <section className="space-y-4 rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1e1433]">
              Evidence (Optional)
            </h2>
            <p className="text-xs text-[#5d5375]">
              Capture or upload files directly, or open your private vault to
              select saved files.
            </p>
          </div>
          <span className="rounded-full bg-[#efeafd] px-3 py-1 text-xs font-semibold text-[#4c2889]">
            {reportDraft.selectedEvidenceIds.length} attached
          </span>
        </div>

        <EvidenceCaptureUploader
          onVerified={(newItem) => {
            const nextIds = reportDraft.selectedEvidenceIds.includes(newItem.id)
              ? reportDraft.selectedEvidenceIds
              : [...reportDraft.selectedEvidenceIds, newItem.id];
            updateReportDraft({ selectedEvidenceIds: nextIds });
          }}
        />

        {vaultSession && vaultItems.length > 0 && (
          <div className="rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
            <p className="text-xs font-bold text-[#1e1433]">
              Saved in Private Vault ({vaultItems.length})
            </p>
            <div className="mt-2.5 space-y-2">
              {vaultItems.map((item) => {
                const checked = reportDraft.selectedEvidenceIds.includes(
                  item.id
                );
                return (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#e3daf6] bg-white p-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEvidence(item.id)}
                        className="h-4 w-4 accent-[#4c2889]"
                      />
                      <span className="font-medium text-[#1e1433]">
                        {item.label || `${item.mediaType.toUpperCase()} (${item.mimeType})`}
                      </span>
                    </span>
                    <span className="rounded-full bg-[#e6f7f4] px-2 py-0.5 text-[11px] font-medium text-[#0f766e]">
                      {item.verificationStatus}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {!vaultSession && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-3.5">
            <input
              type="text"
              autoComplete="off"
              value={unlockVaultName}
              onChange={(e) => setUnlockVaultName(e.target.value)}
              placeholder="Vault name (optional)"
              className="min-w-[160px] flex-1 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
            />
            <input
              type="password"
              name="report-vault-pin"
              inputMode="numeric"
              maxLength={4}
              autoComplete="new-password"
              value={unlockPin}
              onChange={(e) =>
                setUnlockPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="4-digit PIN"
              className="w-32 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.25em] text-[#1e1433]"
            />
            <button
              type="button"
              disabled={unlockBusy}
              onClick={handleUnlockVault}
              className="rounded-full bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c625b] disabled:opacity-50"
            >
              {unlockBusy ? 'Opening...' : 'Open Private Vault'}
            </button>
            {unlockError && (
              <p className="w-full text-xs text-rose-700">{unlockError}</p>
            )}
          </div>
        )}

        <SetVaultPinCard />
      </section>

      {/* 4. Consent & Submit / Save */}
      <section className="space-y-4 rounded-3xl border border-[#dcd0fb] bg-white p-6 shadow-sm">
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
            I consent to submit this report and any selected evidence for
            confidential support review.
          </span>
        </label>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
            {error}
          </p>
        )}

        {draftNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] px-4 py-3 text-xs text-[#0f766e]">
            <span>{draftNotice}</span>
            <button
              type="button"
              onClick={quickExit}
              className="rounded-full bg-[#24183b] px-3.5 py-1 text-xs font-semibold text-white"
            >
              Leave Safely
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-5 py-3 text-xs font-semibold text-[#0f766e] hover:bg-[#d9f3ef]"
          >
            Save to Private Vault (Don&apos;t Submit)
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#4c2889] px-8 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70] disabled:opacity-50"
          >
            {submitting ? 'Submitting Securely...' : 'Submit Report'}
          </button>
        </div>
      </section>
    </form>
  );
}
