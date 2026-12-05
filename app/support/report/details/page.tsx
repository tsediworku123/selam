'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import ReportStepper from '@/components/support/ReportStepper';
import {
  getCategoryQuickPrompts,
  getSuggestedDescription,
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
import { useSupportStore } from '@/lib/support/store';

export default function ReportDetailsPage() {
  const router = useRouter();
  const { reportDraft, updateReportDraft } = useSupportStore();
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const initialDate = useMemo(() => {
    if (reportDraft.incidentTimeframe) {
      return parseDateAndTime(reportDraft.incidentTimeframe);
    }
    return { date: getLocalDateIso(), time: getLocalTimeHm() };
  }, [reportDraft.incidentTimeframe]);

  const initialLocation = useMemo(
    () => parseLocationParts(reportDraft.locationText),
    [reportDraft.locationText]
  );

  const [incidentDate, setIncidentDate] = useState(initialDate.date);
  const [incidentTime, setIncidentTime] = useState(initialDate.time);
  const [region, setRegion] = useState(initialLocation.region);
  const [subArea, setSubArea] = useState(initialLocation.subArea);
  const [locationDetail, setLocationDetail] = useState(initialLocation.detail);

  const todayIso = getLocalDateIso();
  const subAreas = region ? REGION_OPTIONS[region] ?? [] : [];
  const quickPrompts = getCategoryQuickPrompts(reportDraft.categorySlug);

  useEffect(() => {
    const patch: Partial<typeof reportDraft> = {};
    if (!reportDraft.incidentTimeframe && initialDate.date) {
      patch.incidentTimeframe = formatDateAndTime(
        initialDate.date,
        initialDate.time
      );
    }
    if (!reportDraft.incidentSummary.trim() && reportDraft.categorySlug) {
      patch.incidentSummary = getSuggestedDescription(reportDraft.categorySlug);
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
          `Exact location detected${resolved.subArea ? ` (${resolved.subArea})` : ''} (±${Math.round(position.coords.accuracy)}m). You can edit or clear it anytime before submitting.`
        );
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationNotice(
          'Location permission was denied or unavailable. You can still pick a region and area manually.'
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  function appendPrompt(prompt: string) {
    const current = reportDraft.incidentSummary.trim();
    if (current.includes(prompt)) return;
    const next = current ? `${current}\n${prompt}` : prompt;
    setError(null);
    updateReportDraft({ incidentSummary: next });
  }

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (!reportDraft.categorySlug) {
      router.push('/support/report/category');
      return;
    }
    if (reportDraft.incidentSummary.trim().length < 5) {
      setError('Please provide at least a brief description (5+ characters).');
      return;
    }
    router.push(
      reportDraft.mode === 'immediate'
        ? '/support/report/review'
        : '/support/report/evidence'
    );
  }

  return (
    <SupportShell
      title="Incident Details"
      subtitle="Share only what feels safe and necessary."
    >
      <ReportStepper activeStep={2}>
        <form onSubmit={handleNext} className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-sm font-semibold text-[#1e1433]">
                  What happened?
                </label>
                <p className="mt-0.5 text-xs text-[#5d5375]">
                  A suggested description for your selected category is added
                  below—edit, expand, or clear it freely.
                </p>
              </div>
              <div className="flex gap-2">
                {reportDraft.categorySlug && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      updateReportDraft({
                        incidentSummary: getSuggestedDescription(
                          reportDraft.categorySlug
                        ),
                      });
                    }}
                    className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-3 py-1 text-xs font-medium text-[#4c2889] hover:bg-[#eae2fc]"
                  >
                    Use suggestion
                  </button>
                )}
                {reportDraft.incidentSummary && (
                  <button
                    type="button"
                    onClick={() => updateReportDraft({ incidentSummary: '' })}
                    className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-xs font-medium text-[#5d5375] hover:bg-[#faf8fe]"
                  >
                    Clear text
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
              placeholder="Write a brief summary..."
              className="mt-2 w-full rounded-2xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-3 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
            />

            {quickPrompts.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[#695f80]">
                  Quick additions:
                </span>
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => appendPrompt(prompt)}
                    className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-xs text-[#4c2889] transition hover:bg-[#f4f0fd]"
                  >
                    + {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#1e1433]">
                Date &amp; Time of Incident (optional)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => syncDate(getLocalDateIso(), getLocalTimeHm())}
                  className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-3 py-1 text-xs font-medium text-[#4c2889]"
                >
                  Set Now
                </button>
                {(incidentDate || incidentTime) && (
                  <button
                    type="button"
                    onClick={() => syncDate('', '')}
                    className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1 text-xs font-medium text-[#5d5375]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="incident-date"
                  className="block text-xs font-medium text-[#5d5375]"
                >
                  Incident Date
                </label>
                <input
                  id="incident-date"
                  type="date"
                  max={todayIso}
                  value={incidentDate}
                  onChange={(e) => syncDate(e.target.value, incidentTime)}
                  className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-white px-3.5 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="incident-time"
                  className="block text-xs font-medium text-[#5d5375]"
                >
                  Incident Time
                </label>
                <input
                  id="incident-time"
                  type="time"
                  value={incidentTime}
                  onChange={(e) => syncDate(incidentDate, e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-white px-3.5 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#1e1433]">
                  Where did it happen? (optional)
                </p>
                <p className="text-xs text-[#5d5375]">
                  Choose a region/area, or optionally detect your exact device
                  location.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={locating}
                  onClick={handleDetectLocation}
                  className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-3.5 py-1.5 text-xs font-semibold text-[#0f766e] transition hover:bg-[#d8f3ef] disabled:opacity-50"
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
                    className="rounded-full border border-[#dcd0fb] bg-white px-3 py-1.5 text-xs font-medium text-[#5d5375] hover:bg-[#f4f0fd]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="location-region"
                  className="block text-xs font-medium text-[#5d5375]"
                >
                  Region / City
                </label>
                <select
                  id="location-region"
                  value={region}
                  onChange={(e) => syncLocation(e.target.value, '', locationDetail)}
                  className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-white px-3.5 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                >
                  <option value="">Select region (optional)</option>
                  {Object.keys(REGION_OPTIONS).map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="location-subarea"
                  className="block text-xs font-medium text-[#5d5375]"
                >
                  Sub-city / Zone
                </label>
                <select
                  id="location-subarea"
                  disabled={!region}
                  value={subArea}
                  onChange={(e) =>
                    syncLocation(region, e.target.value, locationDetail)
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-white px-3.5 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none disabled:opacity-60"
                >
                  <option value="">
                    {region ? 'Select sub-city / zone (optional)' : 'Select a region first'}
                  </option>
                  {subAreas.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="location-detail"
                className="block text-xs font-medium text-[#5d5375]"
              >
                Woreda, neighborhood, building, landmark, or coordinates
              </label>
              <input
                id="location-detail"
                type="text"
                maxLength={180}
                value={locationDetail}
                onChange={(e) => syncLocation(region, subArea, e.target.value)}
                placeholder="e.g., Woreda 03, near main bus stop"
                className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-white px-3.5 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
              />
            </div>

            {locationNotice && (
              <p className="text-xs text-[#0f766e]">{locationNotice}</p>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
            <input
              type="checkbox"
              checked={reportDraft.immediateDanger}
              onChange={(e) =>
                updateReportDraft({ immediateDanger: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[#0f766e]"
            />
            <span className="text-xs leading-relaxed text-[#2d5753]">
              <strong className="text-[#0f766e]">
                Immediate physical danger:
              </strong>{' '}
              Check this if you are currently in urgent danger and need priority
              review.
            </span>
          </label>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <Link
              href="/support/report/category"
              className="rounded-full border border-[#dcd0fb] px-5 py-2.5 text-sm font-medium text-[#5d5375] hover:bg-[#f4f0fd]"
            >
              ← Back
            </Link>
            <button
              type="submit"
              className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70]"
            >
              Next Step →
            </button>
          </div>
        </form>
      </ReportStepper>
    </SupportShell>
  );
}
