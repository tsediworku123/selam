"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SupportShell } from "@/components/team5/SupportShell";
import { fetchServiceById } from "@/lib/team5/api";
import { CATEGORY_LABELS, type SupportService } from "@/lib/team5/types";

function ServiceDetailContent() {
  const params = useParams<{ id: string }>();
  const serviceId = params?.id;

  const [service, setService] = useState<SupportService | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!serviceId) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchServiceById(serviceId)
      .then((data) => {
        if (active) setService(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [serviceId]);

  const isShelter =
    service?.category === "shelter" || Boolean(service?.hide_address);

  return (
    <SupportShell
      title={service ? service.name : "Service details"}
      subtitle="Review service information and request a consent-based referral if participating."
    >
      <div className="mb-4">
        <Link
          href="/support/services"
          className="text-xs font-medium text-purple-800 hover:underline"
        >
          ← All support services
        </Link>
      </div>

      {loading ? (
        <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Loading service details...
        </div>
      ) : error || !service ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error || "Service not found."}
        </div>
      ) : (
        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-purple-800">
              {CATEGORY_LABELS[service.category]}
            </span>
            <span
              className={`text-xs font-medium ${
                service.is_demo ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {service.is_demo
                ? "Synthetic demo entry"
                : "Verified public information"}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-stone-700">
            {service.description}
          </p>

          {isShelter ? (
            <div className="mt-5 border-l-2 border-amber-600 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-stone-800">
              <strong className="font-semibold">
                Safe house address protection:
              </strong>{" "}
              Shelter street addresses are never displayed online to protect
              survivors and staff. Access is coordinated discreetly by a Health
              Extension Worker after referral consent.
            </div>
          ) : null}

          <dl className="mt-6 divide-y divide-stone-100 border-t border-stone-200 text-sm">
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Region</dt>
              <dd className="col-span-2 text-stone-900">
                {service.region}
                {service.city_or_woreda ? ` — ${service.city_or_woreda}` : ""}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Location</dt>
              <dd className="col-span-2 text-stone-900">
                {isShelter
                  ? "Withheld for safety (HEW-coordinated)"
                  : service.public_location_note || "Not specified"}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Hours</dt>
              <dd className="col-span-2 text-stone-900">
                {service.hours || "Contact for hours"}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Phone</dt>
              <dd className="col-span-2 font-mono text-stone-900">
                {service.phone || "Coordinated via referral"}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Languages</dt>
              <dd className="col-span-2 text-stone-900">
                {service.languages.length > 0
                  ? service.languages.join(", ")
                  : "Not specified"}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-stone-200 pt-5">
            {service.accepts_referrals ? (
              <Link
                href={`/support/referral?serviceId=${service.id}`}
                className="inline-block rounded-md bg-purple-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-purple-700"
              >
                Request consent-based referral
              </Link>
            ) : (
              <p className="text-xs text-stone-600">
                This entry is verified public information and does not accept
                direct online referrals. Please use the phone number listed
                above.
              </p>
            )}
          </div>
        </div>
      )}
    </SupportShell>
  );
}

export default function SupportServiceDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F7] p-8 text-center text-sm text-stone-500">
          Loading service details...
        </div>
      }
    >
      <ServiceDetailContent />
    </Suspense>
  );
}
