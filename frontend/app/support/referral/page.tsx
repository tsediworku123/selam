"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { SupportShell } from "@/components/team5/SupportShell";
import { createReferral, fetchServices } from "@/lib/team5/api";
import {
  CATEGORY_LABELS,
  ETHIOPIA_REGIONS,
  type CreateReferralResponse,
  type PreferredContactMethod,
  type ReferralUrgency,
  type SupportService,
} from "@/lib/team5/types";

function ReferralFormContent() {
  const searchParams = useSearchParams();
  const initialServiceId = searchParams.get("serviceId") || "";

  const [allServices, setAllServices] = useState<SupportService[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);

  const [serviceId, setServiceId] = useState(initialServiceId);
  const [region, setRegion] = useState("");
  const [kebeleOrArea, setKebeleOrArea] = useState("");
  const [urgency, setUrgency] = useState<ReferralUrgency>("standard");
  const [contactMethod, setContactMethod] =
    useState<PreferredContactMethod>("hew_discreet");
  const [notes, setNotes] = useState("");

  const [consentShare, setConsentShare] = useState(false);
  const [consentHew, setConsentHew] = useState(true);
  const [consentNoDevice, setConsentNoDevice] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateReferralResponse | null>(null);

  useEffect(() => {
    fetchServices()
      .then((list) => {
        setAllServices(list);
        const referralPartners = list.filter((s) => s.accepts_referrals);
        if (!initialServiceId && referralPartners.length > 0) {
          setServiceId(referralPartners[0].id);
        } else if (initialServiceId) {
          const match = referralPartners.find((s) => s.id === initialServiceId);
          if (match) setRegion(match.region);
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoadingServices(false));
  }, [initialServiceId]);

  const services = useMemo(
    () => allServices.filter((s) => s.accepts_referrals),
    [allServices]
  );

  // Nearest police stations, One-Stop Centres, and emergency numbers — shown only after she chooses a region or sub-city
  const nearbyImmediate = useMemo(() => {
    const areaLower = kebeleOrArea.trim().toLowerCase();
    const regionLower = region.trim().toLowerCase();
    if (!regionLower && !areaLower) return [];

    const regionMatches = allServices.filter(
      (s) =>
        ((regionLower && s.region.toLowerCase() === regionLower) ||
          s.region.toLowerCase() === "national" ||
          (areaLower &&
            `${s.name} ${s.city_or_woreda ?? ""} ${s.public_location_note ?? ""}`
              .toLowerCase()
              .includes(areaLower))) &&
        (s.category === "police" ||
          s.category === "one_stop_center" ||
          s.category === "hotline" ||
          s.category === "medical" ||
          s.category === "legal")
    );

    return [...regionMatches]
      .sort((a, b) => {
        const aText = `${a.name} ${a.city_or_woreda ?? ""} ${a.public_location_note ?? ""}`.toLowerCase();
        const bText = `${b.name} ${b.city_or_woreda ?? ""} ${b.public_location_note ?? ""}`.toLowerCase();
        const aHit = areaLower && aText.includes(areaLower) ? 10 : 0;
        const bHit = areaLower && bText.includes(areaLower) ? 10 : 0;
        const aReg = regionLower && a.region.toLowerCase() === regionLower ? 5 : 0;
        const bReg = regionLower && b.region.toLowerCase() === regionLower ? 5 : 0;
        return bHit + bReg - (aHit + aReg);
      })
      .slice(0, 4);
  }, [allServices, region, kebeleOrArea]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!serviceId) {
      setError("Please select a participating support service.");
      return;
    }
    if (!consentShare) {
      setError(
        "Explicit consent is required to share your anonymous referral with the selected service."
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createReferral({
        service_id: serviceId,
        channel: "web",
        region,
        kebele_or_area: kebeleOrArea.trim() || undefined,
        urgency,
        preferred_contact_method: contactMethod,
        notes: notes.trim() || undefined,
        consent_share_with_service: consentShare,
        consent_hew_followup: consentHew,
        consent_no_device_storage_ack: consentNoDevice,
      });
      setResult(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit referral.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="max-w-2xl rounded-lg border border-stone-200 bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-purple-800">
          Referral submitted
        </p>
        <h2 className="mt-1 text-lg font-semibold text-stone-900">
          Your anonymous reference code
        </h2>
        <p className="mt-3 inline-block rounded-md border border-purple-200 bg-purple-50 px-4 py-2 font-mono text-2xl font-bold tracking-wider text-purple-900">
          {result.reference_code}
        </p>
        <p className="mt-4 text-sm text-stone-700">
          Service: <strong className="text-stone-900">{result.service_name}</strong>{" "}
          · Status:{" "}
          <span className="font-medium uppercase text-stone-900">
            {result.status}
          </span>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-stone-500">
          Nothing was saved on this phone or browser. If it is safe to do so,
          memorize or write down this code to check your referral status later.
        </p>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-stone-100 pt-4">
          <Link
            href={`/support/referral/status?code=${encodeURIComponent(result.reference_code)}`}
            className="rounded-md bg-purple-800 px-4 py-2 text-xs font-medium text-white transition hover:bg-purple-700"
          >
            Check referral status
          </Link>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setError(null);
              setRegion("");
              setKebeleOrArea("");
              setNotes("");
              setConsentShare(false);
            }}
            className="rounded-md border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
          >
            New referral
          </button>
          <Link
            href="/support/services"
            className="rounded-md border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
          >
            Back to services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-stone-200 bg-white p-6"
      >
        {error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="referral-region"
              className="mb-1.5 block text-xs font-medium text-stone-700"
            >
              1. Your region
            </label>
            <select
              id="referral-region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              required
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            >
              <option value="">Select your region...</option>
              {ETHIOPIA_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="referral-kebele"
              className="mb-1.5 block text-xs font-medium text-stone-700"
            >
              2. Sub-city / Woreda / Area
            </label>
            <input
              id="referral-kebele"
              type="text"
              value={kebeleOrArea}
              onChange={(e) => setKebeleOrArea(e.target.value)}
              placeholder="e.g. Bole, Kirkos, Hawassa..."
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            />
          </div>
        </div>

        {/* Nearest stations & centers shown immediately without waiting for approval */}
        {nearbyImmediate.length > 0 ? (
          <div className="rounded-md border border-purple-200 bg-purple-50/70 p-4">
            <p className="text-xs font-semibold text-purple-950">
              In immediate danger? Nearest help in{" "}
              {kebeleOrArea.trim() ? `${kebeleOrArea.trim()}, ` : ""}
              {region} (call or go directly—no approval needed):
            </p>
            <ul className="mt-2.5 space-y-2 text-xs">
              {nearbyImmediate.map((svc) => (
                <li
                  key={svc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-purple-200/70 bg-white px-3 py-2"
                >
                  <div>
                    <span className="font-medium text-stone-900">
                      {svc.name}
                    </span>
                    <span className="ml-2 text-stone-500">
                      ({CATEGORY_LABELS[svc.category]})
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-purple-900">
                    {svc.phone || svc.public_location_note || "Walk-in / 24/7"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="referral-service"
            className="mb-1.5 block text-xs font-medium text-stone-700"
          >
            Or choose an organization for a discreet referral
          </label>
          {loadingServices ? (
            <p className="text-xs text-stone-500">Loading services...</p>
          ) : (
            <select
              id="referral-service"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              required
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({CATEGORY_LABELS[s.category]} · {s.region})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="referral-urgency"
              className="mb-1.5 block text-xs font-medium text-stone-700"
            >
              Support urgency
            </label>
            <select
              id="referral-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as ReferralUrgency)}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            >
              <option value="standard">Standard support</option>
              <option value="medical">Medical attention needed</option>
              <option value="urgent">Urgent safety support</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="referral-contact"
              className="mb-1.5 block text-xs font-medium text-stone-700"
            >
              Preferred follow-up method
            </label>
            <select
              id="referral-contact"
              value={contactMethod}
              onChange={(e) =>
                setContactMethod(e.target.value as PreferredContactMethod)
              }
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            >
              <option value="hew_discreet">Discreet HEW community follow-up</option>
              <option value="in_person">I will visit or check status myself</option>
              <option value="safe_call">Safe time call (arranged via HEW)</option>
              <option value="none">No follow-up contact</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="referral-notes"
            className="mb-1.5 block text-xs font-medium text-stone-700"
          >
            Non-identifying note (optional — do not include names or phone numbers)
          </label>
          <textarea
            id="referral-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context such as preferred language or safe hours..."
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
          />
        </div>

        <fieldset className="space-y-3 rounded-md border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700">
          <legend className="px-1 font-semibold text-stone-900">
            Explicit consent
          </legend>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={consentShare}
              onChange={(e) => setConsentShare(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-purple-800"
            />
            <span>
              <strong className="text-stone-900">Required:</strong> I consent to
              share this anonymous referral request with the selected support
              service.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={consentHew}
              onChange={(e) => setConsentHew(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-purple-800"
            />
            <span>
              I consent to discreet coordination by a trained Health Extension
              Worker (HEW).
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={consentNoDevice}
              onChange={(e) => setConsentNoDevice(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-purple-800"
            />
            <span>
              I understand that no personal phone number or device data is stored.
            </span>
          </label>
        </fieldset>

        <button
          type="submit"
          disabled={submitting || loadingServices}
          className="w-full rounded-md bg-purple-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting referral..." : "Submit consent-based referral"}
        </button>
      </form>
    </div>
  );
}

export default function SupportReferralPage() {
  return (
    <SupportShell
      title="Request a referral"
      subtitle="Choose your region and area to see nearest immediate help right away, or submit a consent-based anonymous referral (MLU-XXXX)."
    >
      <Suspense
        fallback={
          <div className="max-w-2xl rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            Loading referral form...
          </div>
        }
      >
        <ReferralFormContent />
      </Suspense>
    </SupportShell>
  );
}
