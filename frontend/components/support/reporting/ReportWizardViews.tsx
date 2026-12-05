'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import EvidenceCaptureUploader from '@/components/support/EvidenceCaptureUploader';
import SetVaultPinCard from '@/components/support/SetVaultPinCard';
import {
  CANONICAL_REPORT_CATEGORIES,
  getCategoryQuickPrompts,
  getSuggestedDescription,
  isUntouchedSuggestedDescription,
  type ReportCategory,
  type ReportingMode,
  type SafeContactMethod,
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

function ModeStepper({
  mode,
  activeStep,
  children,
}: {
  mode: ReportingMode;
  activeStep: 1 | 2 | 3 | 4;
  children: React.ReactNode;
}) {
  const base = `/support/report/${mode}`;
  const steps = [
    { num: 1, label: 'Category', href: `${base}/category` },
    { num: 2, label: 'Incident Details', href: `${base}/details` },
    { num: 3, label: 'Evidence (Optional)', href: `${base}/evidence` },
    { num: 4, label: 'Review & Submit', href: `${base}/review` },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="rounded-3xl border border-[#e3daf6] bg-white p-5 shadow-sm lg:self-start">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#74698c]">
          {mode === 'anonymous' ? 'Anonymous Steps' : 'Registered Steps'}
        </p>
        <ol className="mt-4 space-y-2.5">
          {steps.map((step) => {
            const isCurrent = step.num === activeStep;
            const isDone = step.num < activeStep;
            return (
              <li key={step.num}>
                <Link
                  href={step.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                    isCurrent
                      ? 'bg-[#f3efff] font-semibold text-[#4c2889]'
                      : isDone
                        ? 'text-[#0f766e] hover:bg-[#eaf8f6]'
                        : 'text-[#695f80] hover:bg-[#f8f6fc]'
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      isCurrent
                        ? 'bg-[#4c2889] text-white'
                        : isDone
                          ? 'bg-[#0f766e] text-white'
                          : 'bg-[#efeafd] text-[#4c2889]'
                    }`}
                  >
                    {isDone ? '✓' : step.num}
                  </span>
                  <span>{step.label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </aside>
      <div className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </div>
  );
}

export function ModeLandingView({ mode }: { mode: ReportingMode }) {
  const router = useRouter();
  const { resetReportDraft, updateReportDraft, vaultSession, vaultItems } =
    useSupportStore();
  const isReg = mode === 'registered';

  function handleStart() {
    resetReportDraft();
    updateReportDraft({ reportingMode: mode });
    router.push(`/support/report/${mode}/category`);
  }

  return (
    <SupportShell
      mode={mode}
      title={isReg ? 'Registered Reporting' : 'Anonymous Reporting'}
      subtitle={
        isReg
          ? 'Submit a report linked to your account so you can track updates from your dashboard.'
          : 'Submit a report without creating an account or entering personal details.'
      }
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <span
                className={`inline-block rounded-md px-2.5 py-1 text-xs font-semibold ${
                  isReg
                    ? 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
                    : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                }`}
              >
                {isReg ? 'Account Authenticated' : 'No Account Required'}
              </span>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {isReg
                  ? 'Ready to report with your account'
                  : 'Ready to report anonymously'}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {isReg
                  ? 'Your report appears automatically in your personal dashboard. Your identity and contact details are never shared with recipients unless you explicitly choose to disclose them.'
                  : 'No name, email, or phone number is required. After submission, you receive a unique Reference Code and Secret Tracking Code to check status safely.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleStart}
                className="rounded-xl bg-[#234638] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1a352a]"
              >
                Start Report →
              </button>
            </div>
          </div>

          <ul className="mt-5 grid gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-3">
            <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
              Evidence is completely optional—submit with or without files.
            </li>
            <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
              You can leave or clear session data anytime via Quick Exit.
            </li>
            <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
              Submitting a report does not automatically dispatch emergency
              responders.
            </li>
          </ul>
        </div>

        {/* Clean 3-Card Dashboard Action Grid */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Step 1–4 Guided Flow
              </p>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">
                Incident Report
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Select an incident category, add optional timing or location, and
                review before submitting.
              </p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleStart}
                className="text-xs font-semibold text-[#234638] hover:underline"
              >
                Begin step 1: Category →
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Private Cloud Storage
              </p>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">
                {vaultSession
                  ? `Vault Unlocked (${vaultItems.length} files)`
                  : 'Private Evidence Vault'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Store photos, audio, or documents safely behind your 4-digit PIN
                and select only what you want to attach.
              </p>
            </div>
            <div className="mt-4">
              <Link
                href="/support/vault"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Open Private Vault →
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Follow-Up
              </p>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">
                {isReg ? 'Personal Report Dashboard' : 'Track Status by Code'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isReg
                  ? 'View all your submitted reports, permitted status updates, and safety settings.'
                  : 'Use your one-time Reference Code and Secret Tracking Code to check updates anytime.'}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {isReg ? (
                <>
                  <Link
                    href="/dashboard/reports"
                    className="text-xs font-semibold text-[#234638] hover:underline"
                  >
                    Open Dashboard →
                  </Link>
                  <Link
                    href="/support/report"
                    className="text-xs font-medium text-slate-500 hover:underline"
                  >
                    Switch Mode
                  </Link>
                </>
              ) : (
                <Link
                  href="/support/track"
                  className="text-xs font-semibold text-[#234638] hover:underline"
                >
                  Open Status Tracker →
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </SupportShell>
  );
}

export function CategoryStepView({ mode }: { mode: ReportingMode }) {
  const router = useRouter();
  const { reportDraft, updateReportDraft } = useSupportStore();
  const [categories, setCategories] = useState<ReportCategory[]>(
    CANONICAL_REPORT_CATEGORIES
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    updateReportDraft({ reportingMode: mode });
    fetch('/api/reports/categories')
      .then((res) => res.json())
      .then((data: { categories?: ReportCategory[] }) => {
        if (data.categories && data.categories.length > 0) {
          setCategories(data.categories);
        }
      })
      .catch(() => {});
  }, [mode, updateReportDraft]);

  function handleNext() {
    if (!reportDraft.categorySlug) {
      setError('Please select a category to continue.');
      return;
    }
    router.push(`/support/report/${mode}/details`);
  }

  return (
    <SupportShell
      mode={mode}
      title={mode === 'anonymous' ? 'Anonymous Report' : 'Registered Report'}
      subtitle="Step 1: Select an incident category."
    >
      <ModeStepper mode={mode} activeStep={1}>
        <h2 className="text-lg font-bold text-[#1e1433]">
          What type of incident is this?
        </h2>
        <p className="mt-1 text-sm text-[#5d5375]">
          Choose the category that best describes what happened.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const selected = reportDraft.categorySlug === cat.slug;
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
                    reportingMode: mode,
                    categorySlug: cat.slug,
                    ...(shouldPrefill
                      ? { incidentSummary: getSuggestedDescription(cat.slug) }
                      : {}),
                  });
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  selected
                    ? 'border-2 border-[#4c2889] bg-[#f4f0fd] shadow-sm'
                    : 'border-[#e3daf6] bg-[#faf8fe] hover:border-[#b79ef2]'
                }`}
              >
                <p className="text-sm font-bold text-[#1e1433]">{cat.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#5d5375]">
                  {cat.description}
                </p>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between">
          <Link
            href="/support/report"
            className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375]"
          >
            ← Back
          </Link>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70]"
          >
            Next: Details →
          </button>
        </div>
      </ModeStepper>
    </SupportShell>
  );
}

export function DetailsStepView({ mode }: { mode: ReportingMode }) {
  const router = useRouter();
  const { reportDraft, updateReportDraft } = useSupportStore();
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [loadingProfilePrefs, setLoadingProfilePrefs] = useState(false);
  const [profilePrefMessage, setProfilePrefMessage] = useState<string | null>(
    null
  );

  const initialDate = useMemo(() => {
    if (reportDraft.incidentTimeframe) {
      return parseDateAndTime(reportDraft.incidentTimeframe);
    }
    return { date: "", time: "" };
  }, [reportDraft.incidentTimeframe]);

  const initialLoc = useMemo(
    () => parseLocationParts(reportDraft.locationText),
    [reportDraft.locationText]
  );

  const [incidentDate, setIncidentDate] = useState(initialDate.date);
  const [incidentTime, setIncidentTime] = useState(initialDate.time);
  const [region, setRegion] = useState(initialLoc.region);
  const [subArea, setSubArea] = useState(initialLoc.subArea);
  const [locationDetail, setLocationDetail] = useState(initialLoc.detail);

  const [todayIso, setTodayIso] = useState("");
  const subAreas = region ? REGION_OPTIONS[region] ?? [] : [];
  const quickPrompts = getCategoryQuickPrompts(reportDraft.categorySlug);

  useEffect(() => {
    const localDate = getLocalDateIso();
    const localTime = getLocalTimeHm();
    setTodayIso(localDate);
    if (!incidentDate) setIncidentDate(localDate);
    if (!incidentTime) setIncidentTime(localTime);

    const patch: Partial<typeof reportDraft> = { reportingMode: mode };
    if (!reportDraft.incidentTimeframe) {
      patch.incidentTimeframe = formatDateAndTime(localDate, localTime);
    }
    if (!reportDraft.incidentSummary.trim() && reportDraft.categorySlug) {
      patch.incidentSummary = getSuggestedDescription(reportDraft.categorySlug);
    }
    updateReportDraft(patch);
  }, [
    initialDate.date,
    initialDate.time,
    mode,
    reportDraft.categorySlug,
    reportDraft.incidentSummary,
    reportDraft.incidentTimeframe,
    updateReportDraft,
  ]);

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
          `Location resolved${resolved.subArea ? ` (${resolved.subArea})` : ''} (±${Math.round(position.coords.accuracy)}m). You can edit or clear it anytime.`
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

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (!reportDraft.categorySlug) {
      router.push(`/support/report/${mode}/category`);
      return;
    }
    if (reportDraft.incidentSummary.trim().length < 5) {
      setError('Please enter at least 5 characters describing what happened.');
      return;
    }
    router.push(`/support/report/${mode}/evidence`);
  }

  async function handleLoadSavedProfileContact() {
    setProfilePrefMessage(null);
    setLoadingProfilePrefs(true);
    try {
      const res = await fetch('/api/dashboard/profile', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.profile) {
        setProfilePrefMessage('Could not load saved profile preferences.');
        return;
      }
      const p = data.profile as {
        displayName?: string;
        preferredContactMethod?: SafeContactMethod;
        preferredContactValue?: string;
      };
      updateReportDraft({
        safeContactMethod: p.preferredContactMethod || 'none',
        safeContactValue: p.preferredContactValue || '',
        ...(p.displayName ? { reporterDisplayName: p.displayName } : {}),
      });
      setProfilePrefMessage(
        'Loaded your saved contact preferences. Review or adjust before continuing.'
      );
    } catch {
      setProfilePrefMessage('Unable to fetch profile preferences right now.');
    } finally {
      setLoadingProfilePrefs(false);
    }
  }

  return (
    <SupportShell
      mode={mode}
      title={mode === 'anonymous' ? 'Anonymous Report' : 'Registered Report'}
      subtitle="Step 2: Incident details (all personal information is optional)."
    >
      <ModeStepper mode={mode} activeStep={2}>
        <form onSubmit={handleNext} className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-[#1e1433]">
                Incident Description
              </label>
              <div className="flex gap-3">
                {reportDraft.categorySlug && (
                  <button
                    type="button"
                    onClick={() =>
                      updateReportDraft({
                        incidentSummary: getSuggestedDescription(
                          reportDraft.categorySlug
                        ),
                      })
                    }
                    className="text-xs font-medium text-[#4c2889] underline"
                  >
                    Use suggestion
                  </button>
                )}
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
              rows={5}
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
                htmlFor="step-date"
                className="block text-xs font-medium text-[#5d5375]"
              >
                Approximate Date (optional)
              </label>
              <input
                id="step-date"
                type="date"
                max={todayIso}
                value={incidentDate}
                onChange={(e) => syncDate(e.target.value, incidentTime)}
                className="mt-1 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-sm text-[#1e1433]"
              />
            </div>
            <div>
              <label
                htmlFor="step-time"
                className="block text-xs font-medium text-[#5d5375]"
              >
                Approximate Time (optional)
              </label>
              <input
                id="step-time"
                type="time"
                value={incidentTime}
                onChange={(e) => syncDate(incidentDate, e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-sm text-[#1e1433]"
              />
            </div>
          </div>

          {/* Approximate Location */}
          <div className="space-y-3 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1e1433]">
                Approximate Location or Region (optional)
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
                placeholder="Neighborhood, woreda, landmark..."
                className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
              />
            </div>
            {locationNotice && (
              <p className="text-xs text-[#0f766e]">{locationNotice}</p>
            )}
          </div>

          {/* Safety & Assistance Flags */}
          <div className="grid gap-3 sm:grid-cols-2">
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
                <strong className="text-[#0f766e]">Currently in danger:</strong>{' '}
                Flag for urgent review.
              </span>
            </label>

            <label className="flex items-start gap-3 rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-3.5">
              <input
                type="checkbox"
                checked={reportDraft.assistanceRequested}
                onChange={(e) =>
                  updateReportDraft({ assistanceRequested: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-[#4c2889]"
              />
              <span className="text-xs text-[#331a61]">
                <strong className="text-[#4c2889]">
                  Immediate assistance requested:
                </strong>{' '}
                Request follow-up support outreach.
              </span>
            </label>
          </div>

          {/* Optional Safe Contact Preference */}
          <div className="space-y-3 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#1e1433]">
                Preferred Safe Contact Method (optional — skip to leave blank)
              </p>
              {mode === 'registered' && (
                <button
                  type="button"
                  disabled={loadingProfilePrefs}
                  onClick={handleLoadSavedProfileContact}
                  className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-[11px] font-semibold text-[#4c2889] hover:bg-[#f4f0fd] disabled:opacity-60"
                >
                  {loadingProfilePrefs
                    ? 'Loading...'
                    : 'Use saved profile preferences'}
                </button>
              )}
            </div>
            {profilePrefMessage && (
              <p className="text-[11px] text-[#0f766e]">{profilePrefMessage}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={reportDraft.safeContactMethod}
                onChange={(e) =>
                  updateReportDraft({
                    safeContactMethod: e.target.value as SafeContactMethod,
                  })
                }
                className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
              >
                <option value="none">Do not contact me (check status myself)</option>
                <option value="phone">Safe phone number</option>
                <option value="email">Safe email address</option>
                <option value="trusted_contact">Trusted contact</option>
                <option value="in_person">In-person support center</option>
              </select>

              {reportDraft.safeContactMethod !== 'none' &&
                reportDraft.safeContactMethod !== 'in_person' && (
                  <input
                    type="text"
                    maxLength={160}
                    value={reportDraft.safeContactValue}
                    onChange={(e) =>
                      updateReportDraft({ safeContactValue: e.target.value })
                    }
                    placeholder="Safe phone, email, or trusted contact info"
                    className="rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
                  />
                )}
            </div>

            {mode === 'registered' && (
              <div className="space-y-2 border-t border-[#e3daf6] pt-3">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={reportDraft.discloseIdentity}
                    onChange={(e) =>
                      updateReportDraft({ discloseIdentity: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[#4c2889]"
                  />
                  <span className="text-xs text-[#331a61]">
                    Share my optional display name with the receiving
                    organization. (Your account credentials are{' '}
                    <strong>never</strong> shared automatically unless you
                    choose disclosure or enter safe contact info.)
                  </span>
                </label>

                {reportDraft.discloseIdentity && (
                  <input
                    type="text"
                    maxLength={120}
                    value={reportDraft.reporterDisplayName}
                    onChange={(e) =>
                      updateReportDraft({
                        reporterDisplayName: e.target.value,
                      })
                    }
                    placeholder="Optional name or preferred alias"
                    className="w-full rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
                  />
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <Link
              href={`/support/report/${mode}/category`}
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375]"
            >
              ← Back
            </Link>
            <button
              type="submit"
              className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70]"
            >
              Next: Evidence (Optional) →
            </button>
          </div>
        </form>
      </ModeStepper>
    </SupportShell>
  );
}

export function EvidenceStepView({ mode }: { mode: ReportingMode }) {
  const router = useRouter();
  const {
    vaultSession,
    setVaultSession,
    setOneTimeKeys,
    vaultItems,
    refreshVaultEvidence,
    reportDraft,
    updateReportDraft,
    saveDraftToVault,
  } = useSupportStore();

  const [unlockVaultName, setUnlockVaultName] = useState('');
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    updateReportDraft({ reportingMode: mode });
    if (vaultSession) {
      void refreshVaultEvidence();
    }
  }, [mode, vaultSession, refreshVaultEvidence, updateReportDraft]);

  async function handleUnlockVault() {
    if (!/^\d{4}$/.test(unlockPin)) {
      setUnlockError('Enter your 4-digit vault PIN.');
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
      setNotice('Vault unlocked. Select only the items you want to attach.');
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

  function handleContinue() {
    if (!reportDraft.categorySlug) {
      router.push(`/support/report/${mode}/category`);
      return;
    }
    if (reportDraft.incidentSummary.trim().length < 5) {
      router.push(`/support/report/${mode}/details`);
      return;
    }
    if (vaultSession) {
      void saveDraftToVault();
    }
    router.push(`/support/report/${mode}/review`);
  }

  return (
    <SupportShell
      mode={mode}
      title={mode === 'anonymous' ? 'Anonymous Report' : 'Registered Report'}
      subtitle="Step 3: Attach evidence (completely optional)."
    >
      <ModeStepper mode={mode} activeStep={3}>
        <div className="space-y-6">
          <EvidenceCaptureUploader
            onVerified={(newItem) => {
              const nextIds = reportDraft.selectedEvidenceIds.includes(
                newItem.id
              )
                ? reportDraft.selectedEvidenceIds
                : [...reportDraft.selectedEvidenceIds, newItem.id];
              updateReportDraft({ selectedEvidenceIds: nextIds });
              setNotice('New evidence verified and attached to your draft.');
            }}
          />

          <SetVaultPinCard />

          {vaultSession ? (
            <div className="rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
              <p className="text-xs font-bold text-[#1e1433]">
                Select From Private Vault ({vaultItems.length} saved item
                {vaultItems.length === 1 ? '' : 's'})
              </p>
              <p className="mt-0.5 text-[11px] text-[#5d5375]">
                Files are never attached automatically—check only the items you
                want to include.
              </p>

              {vaultItems.length > 0 && (
                <div className="mt-3 space-y-2">
                  {vaultItems.map((item) => {
                    const checked = reportDraft.selectedEvidenceIds.includes(
                      item.id
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#e3daf6] bg-white p-2.5 text-xs"
                      >
                        <label className="flex cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEvidence(item.id)}
                            className="h-4 w-4 accent-[#4c2889]"
                          />
                          <span className="font-medium text-[#1e1433]">
                            {item.label ||
                              `${item.mediaType.toUpperCase()} (${item.mimeType})`}
                          </span>
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#e6f7f4] px-2 py-0.5 text-[11px] text-[#0f766e]">
                            {item.verificationStatus}
                          </span>
                          {checked && (
                            <button
                              type="button"
                              onClick={() => toggleEvidence(item.id)}
                              className="text-[11px] font-medium text-rose-700 underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
              <input
                type="text"
                autoComplete="off"
                value={unlockVaultName}
                onChange={(e) => setUnlockVaultName(e.target.value)}
                placeholder="Optional vault name"
                className="min-w-[160px] flex-1 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
              />
              <input
                type="password"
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
                className="rounded-full bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white"
              >
                {unlockBusy ? 'Opening...' : 'Open Private Vault'}
              </button>
              {unlockError && (
                <p className="w-full text-xs text-rose-700">{unlockError}</p>
              )}
            </div>
          )}

          {notice && (
            <p className="rounded-xl border border-[#bceae3] bg-[#eaf8f6] px-4 py-2 text-xs text-[#0f766e]">
              {notice}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href={`/support/report/${mode}/details`}
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375]"
            >
              ← Back
            </Link>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  updateReportDraft({ selectedEvidenceIds: [] });
                  handleContinue();
                }}
                className="rounded-full border border-[#dcd0fb] bg-white px-4 py-2.5 text-xs font-semibold text-[#4c2889]"
              >
                Skip Evidence →
              </button>
              <button
                type="button"
                onClick={handleContinue}
                className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70]"
              >
                Review &amp; Submit ({reportDraft.selectedEvidenceIds.length}) →
              </button>
            </div>
          </div>
        </div>
      </ModeStepper>
    </SupportShell>
  );
}

export function ReviewStepView({ mode }: { mode: ReportingMode }) {
  const router = useRouter();
  const {
    vaultSession,
    vaultItems,
    reportDraft,
    updateReportDraft,
    resetReportDraft,
    refreshVaultEvidence,
    setReportReceipt,
  } = useSupportStore();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryLabel =
    CANONICAL_REPORT_CATEGORIES.find((c) => c.slug === reportDraft.categorySlug)
      ?.label ?? 'Not selected';

  const selectedFiles = vaultItems.filter((item) =>
    reportDraft.selectedEvidenceIds.includes(item.id)
  );

  async function handleSubmit() {
    setError(null);
    if (!reportDraft.categorySlug || reportDraft.incidentSummary.trim().length < 5) {
      setError('Please complete Category and Incident Details first.');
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
          reportingMode: mode,
          categorySlug: reportDraft.categorySlug,
          incidentSummary: reportDraft.incidentSummary,
          incidentTimeframe: reportDraft.incidentTimeframe || undefined,
          locationText: reportDraft.locationText || undefined,
          immediateDanger: reportDraft.immediateDanger,
          assistanceRequested: reportDraft.assistanceRequested,
          discloseIdentity: mode === 'registered' ? reportDraft.discloseIdentity : false,
          reporterDisplayName:
            mode === 'registered' && reportDraft.discloseIdentity
              ? reportDraft.reporterDisplayName
              : undefined,
          safeContactMethod: reportDraft.safeContactMethod,
          safeContactValue: reportDraft.safeContactValue || undefined,
          consentGiven: reportDraft.consentGiven,
          evidenceIds: reportDraft.selectedEvidenceIds,
        }),
      });

      const data = (await res.json()) as ReportReceipt & { error?: string };
      if (!res.ok || !data.referenceCode || !data.trackingPasscode) {
        throw new Error(data.error ?? 'Could not submit report.');
      }

      setReportReceipt({ ...data, reportingMode: mode });
      resetReportDraft();
      if (vaultSession) {
        void refreshVaultEvidence();
      }
      router.replace(`/support/report/${mode}/success`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SupportShell
      mode={mode}
      title={mode === 'anonymous' ? 'Anonymous Report' : 'Registered Report'}
      subtitle="Step 4: Review your report and confirm consent before submitting."
    >
      <ModeStepper mode={mode} activeStep={4}>
        <div className="space-y-5">
          <div className="divide-y divide-[#efeafd] rounded-2xl border border-[#e3daf6] bg-[#faf8fe]">
            <div className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-semibold text-[#695f80]">Category</p>
                <p className="mt-0.5 text-sm font-semibold text-[#1e1433]">
                  {categoryLabel}
                </p>
              </div>
              <Link
                href={`/support/report/${mode}/category`}
                className="text-xs font-medium text-[#4c2889] underline"
              >
                Edit
              </Link>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#695f80]">Description</p>
                <Link
                  href={`/support/report/${mode}/details`}
                  className="text-xs font-medium text-[#4c2889] underline"
                >
                  Edit
                </Link>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#1e1433]">
                {reportDraft.incidentSummary || 'Not provided'}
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
                  Safe Contact
                </p>
                <p className="mt-0.5 text-sm text-[#1e1433]">
                  {reportDraft.safeContactMethod === 'none'
                    ? 'None provided'
                    : `${reportDraft.safeContactMethod}${reportDraft.safeContactValue ? `: ${reportDraft.safeContactValue}` : ''}`}
                </p>
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#695f80]">
                  Attached Evidence ({reportDraft.selectedEvidenceIds.length})
                </p>
                <Link
                  href={`/support/report/${mode}/evidence`}
                  className="text-xs font-medium text-[#4c2889] underline"
                >
                  Edit
                </Link>
              </div>
              {selectedFiles.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#1e1433]">
                  {selectedFiles.map((f) => (
                    <li key={f.id}>
                      {f.label || `${f.mediaType.toUpperCase()} (${f.mimeType})`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-[#5d5375]">No files attached.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4 text-xs text-[#2d5753]">
            <strong>Privacy Notice:</strong> Submitting this report does not
            automatically contact emergency services.{' '}
            {mode === 'anonymous'
              ? 'No account or personal details are linked to this submission.'
              : reportDraft.discloseIdentity
                ? 'Your optional display name will be visible to authorized responders, while your account email stays private unless listed in safe contact.'
                : 'Your report is linked to your dashboard only—your identity is not disclosed to the receiving organization.'}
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
              I confirm that I want to submit this report and any selected
              evidence for confidential review.
            </span>
          </label>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <Link
              href={`/support/report/${mode}/evidence`}
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375]"
            >
              ← Back
            </Link>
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
      </ModeStepper>
    </SupportShell>
  );
}

export function SuccessStepView({ mode }: { mode: ReportingMode }) {
  const { reportReceipt, setReportReceipt, quickExit } = useSupportStore();
  const [copied, setCopied] = useState(false);

  async function copyCredentials() {
    if (!reportReceipt) return;
    try {
      await navigator.clipboard.writeText(
        `Report Reference: ${reportReceipt.referenceCode}\nSecret Tracking Code: ${reportReceipt.trackingPasscode}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function downloadBackup() {
    if (!reportReceipt) return;
    const content = [
      'Report Tracking Credentials (Keep Private)',
      `Reference Code: ${reportReceipt.referenceCode}`,
      `Secret Tracking Code: ${reportReceipt.trackingPasscode}`,
      `Submitted: ${reportReceipt.createdAt}`,
      'Both codes are required to check status at /support/track.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tracking-${reportReceipt.referenceCode}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <SupportShell
      mode={mode}
      title="Report Submitted"
      subtitle={
        mode === 'anonymous'
          ? 'Save both your Report Reference and Secret Tracking Code now.'
          : 'Your report has been added to your personal dashboard.'
      }
    >
      {!reportReceipt ? (
        <div className="rounded-3xl border border-[#e3daf6] bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-[#5d5375]">
            No active submission receipt in memory.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href={mode === 'registered' ? '/dashboard/reports' : '/support/track'}
              className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white"
            >
              {mode === 'registered' ? 'Open My Dashboard' : 'Track a Report'}
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-[#0f766e] bg-white p-6 shadow-sm sm:p-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#e6f7f4] px-3 py-1 text-xs font-semibold text-[#0f766e]">
            ✓ Submitted ({reportReceipt.attachedEvidenceCount} Evidence Item(s)
            Attached)
          </span>

          <h2 className="mt-3 text-xl font-bold text-[#1e1433]">
            {mode === 'anonymous'
              ? 'Save your one-time tracking credentials'
              : 'Submitted to your personal dashboard'}
          </h2>
          <p className="mt-1 text-sm text-[#5d5375]">
            {mode === 'anonymous'
              ? 'Both codes below are required to access the tracking page. For your privacy, the secret tracking code will never be shown again.'
              : 'You can view status updates anytime in your dashboard or use the reference and tracking code below.'}
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-4">
              <p className="text-xs font-semibold text-[#4c2889]">
                Report Reference
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1e1433] select-all">
                {reportReceipt.referenceCode}
              </p>
            </div>
            <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
              <p className="text-xs font-semibold text-[#0f766e]">
                Secret Tracking Code
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1e1433] select-all">
                {reportReceipt.trackingPasscode}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={copyCredentials}
              className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-5 py-2.5 text-xs font-semibold text-[#4c2889]"
            >
              {copied ? 'Copied' : 'Copy Credentials'}
            </button>
            <button
              type="button"
              onClick={downloadBackup}
              className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-5 py-2.5 text-xs font-semibold text-[#0f766e]"
            >
              Download Backup (.txt)
            </button>
            {mode === 'registered' ? (
              <Link
                href="/dashboard/reports"
                onClick={() => setReportReceipt(null)}
                className="rounded-full bg-[#4c2889] px-6 py-2.5 text-xs font-semibold text-white"
              >
                Go to My Reports Dashboard →
              </Link>
            ) : (
              <Link
                href="/support/track"
                onClick={() => setReportReceipt(null)}
                className="rounded-full bg-[#4c2889] px-6 py-2.5 text-xs font-semibold text-white"
              >
                Track Report Status →
              </Link>
            )}
            <button
              type="button"
              onClick={quickExit}
              className="rounded-full bg-[#24183b] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Quick Exit
            </button>
          </div>
        </div>
      )}
    </SupportShell>
  );
}
