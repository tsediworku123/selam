"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SupportShell } from "@/components/team5/SupportShell";
import { fetchReferralStatus } from "@/lib/team5/api";
import {
  CATEGORY_LABELS,
  type ReferralStatusResponse,
} from "@/lib/team5/types";

function ReferralStatusContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code") || "";

  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referral, setReferral] = useState<
    ReferralStatusResponse["referral"] | null
  >(null);

  async function lookup(targetCode: string) {
    const cleaned = targetCode.trim().toUpperCase();
    if (!cleaned) {
      setError("Please enter your reference code (e.g. MLU-4F2A).");
      return;
    }

    setLoading(true);
    setError(null);
    setReferral(null);
    try {
      const data = await fetchReferralStatus(cleaned);
      setReferral(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not look up reference code."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialCode) {
      void lookup(initialCode);
    }
  }, [initialCode]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookup(code);
  }

  return (
    <div className="max-w-2xl space-y-5">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-lg border border-stone-200 bg-white p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="ref-code-input"
            className="mb-1.5 block text-xs font-medium text-stone-700"
          >
            Anonymous reference code
          </label>
          <input
            id="ref-code-input"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="MLU-4F2A"
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm uppercase tracking-wider text-stone-900 placeholder:text-stone-400 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-purple-800 px-5 py-2 text-sm font-medium text-white transition hover:bg-purple-700 disabled:opacity-50"
        >
          {loading ? "Checking..." : "Check status"}
        </button>
      </form>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {referral ? (
        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <p className="text-xs text-stone-500">Reference code</p>
              <p className="font-mono text-xl font-bold text-stone-900">
                {referral.reference_code}
              </p>
            </div>
            <span className="rounded-md border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-purple-900">
              {referral.status.replace("_", " ")}
            </span>
          </div>

          <dl className="mt-4 divide-y divide-stone-100 text-sm">
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Service</dt>
              <dd className="col-span-2 text-stone-900">
                <p className="font-medium">
                  {referral.service ? referral.service.name : "Assigned service"}
                </p>
                {referral.service ? (
                  <p className="mt-0.5 text-xs text-stone-500">
                    {CATEGORY_LABELS[referral.service.category]} ·{" "}
                    {referral.service.is_demo
                      ? "Synthetic demo"
                      : "Verified public info"}
                  </p>
                ) : null}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Region</dt>
              <dd className="col-span-2 text-stone-900">
                {referral.region}
                {referral.kebele_or_area ? ` — ${referral.kebele_or_area}` : ""}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Urgency</dt>
              <dd className="col-span-2 capitalize text-stone-900">
                {referral.urgency}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-stone-500">Submitted</dt>
              <dd className="col-span-2 text-stone-900">
                {new Date(referral.created_at).toLocaleString()}
              </dd>
            </div>

            {referral.service ? (
              <div className="grid grid-cols-3 gap-4 py-3">
                <dt className="text-xs font-medium text-stone-500">Location</dt>
                <dd className="col-span-2 text-stone-900">
                  {referral.service.category === "shelter" ||
                  referral.service.hide_address
                    ? "Hidden for survivor safety (coordinated via HEW)"
                    : referral.service.public_location_note ||
                      "Coordinated through service"}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-5 border-t border-stone-200 pt-4">
            <Link
              href="/support/services"
              className="text-xs font-medium text-purple-800 hover:underline"
            >
              ← Browse support services
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ReferralStatusPage() {
  return (
    <SupportShell
      title="Check referral status"
      subtitle="Enter your anonymous reference code (MLU-XXXX) to see the current status of your referral."
    >
      <Suspense
        fallback={
          <div className="max-w-2xl rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            Loading status lookup...
          </div>
        }
      >
        <ReferralStatusContent />
      </Suspense>
    </SupportShell>
  );
}
