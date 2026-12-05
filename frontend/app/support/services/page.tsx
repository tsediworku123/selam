"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SupportShell } from "@/components/team5/SupportShell";
import { fetchServices } from "@/lib/team5/api";
import {
  CATEGORY_LABELS,
  ETHIOPIA_REGIONS,
  type ServiceCategory,
  type SupportService,
} from "@/lib/team5/types";

const CATEGORIES: Array<"all" | ServiceCategory> = [
  "all",
  "police",
  "one_stop_center",
  "medical",
  "legal",
  "shelter",
  "hotline",
  "psychosocial",
  "pheoc",
];

const COMMON_AREAS: Record<string, string[]> = {
  "Addis Ababa": [
    "Bole",
    "Kirkos",
    "Gerji",
    "CMC",
    "Bulbula",
    "Goro",
    "Summit",
    "Ayer Menged",
    "Kazanchis",
    "Lideta",
    "Kolfe",
    "Mekanisa",
    "Kotebe",
    "Shiromeda",
    "Yeka",
  ],
  Oromia: ["Adama"],
  Amhara: ["Bahir Dar"],
  Sidama: ["Hawassa"],
};

function matchScore(
  service: SupportService,
  selectedRegion: string,
  selectedArea: string
): number {
  const areaLower = selectedArea.trim().toLowerCase();
  const hay = `${service.name} ${service.city_or_woreda ?? ""} ${service.public_location_note ?? ""}`.toLowerCase();

  let score = 0;
  if (areaLower && hay.includes(areaLower)) {
    score += 100;
  }
  if (selectedRegion !== "all") {
    if (service.region.toLowerCase() === selectedRegion.toLowerCase()) {
      score += 50;
    } else if (service.region.toLowerCase() === "national") {
      score += 20;
    }
  }
  if (service.category === "police" || service.category === "one_stop_center") {
    score += 5;
  }
  return score;
}

export default function SupportServicesPage() {
  const [allServices, setAllServices] = useState<SupportService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [region, setRegion] = useState("all");
  const [area, setArea] = useState("");
  const [category, setCategory] = useState<"all" | ServiceCategory>("all");
  const [query, setQuery] = useState("");
  const [referralsOnly, setReferralsOnly] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchServices({
      category,
      q: query,
      accepts_referrals: referralsOnly,
    })
      .then((list) => {
        if (active) setAllServices(list);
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
  }, [category, query, referralsOnly]);

  const areaSuggestions = useMemo(
    () => (region !== "all" ? COMMON_AREAS[region] ?? [] : []),
    [region]
  );

  // Filter by selected region (always keeping National 24/7 services) and sort nearest area first
  const services = useMemo(() => {
    const filtered =
      region === "all"
        ? allServices
        : allServices.filter(
            (s) =>
              s.region.toLowerCase() === region.toLowerCase() ||
              s.region.toLowerCase() === "national"
          );

    return [...filtered].sort(
      (a, b) => matchScore(b, region, area) - matchScore(a, region, area)
    );
  }, [allServices, region, area]);

  // Nearest immediate contacts (Police, One-Stop Centres, Medical/Ambulance, Hotlines) shown when location is chosen
  const immediateNearby = useMemo(() => {
    if (region === "all" && !area.trim()) return [];
    return services
      .filter(
        (s) =>
          s.category === "police" ||
          s.category === "one_stop_center" ||
          s.category === "hotline" ||
          s.category === "medical"
      )
      .slice(0, 4);
  }, [services, region, area]);

  return (
    <SupportShell
      title="Support service directory"
      subtitle="Choose your region and area to see the nearest police stations, One-Stop Centres, and support organizations immediately—no approval needed."
    >
      {/* Search and manual location filters */}
      <section className="mb-6 rounded-lg border border-stone-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="region-select"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              1. Your region
            </label>
            <select
              id="region-select"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setArea("");
              }}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            >
              <option value="all">All regions</option>
              {ETHIOPIA_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="area-input"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              2. Nearest area / sub-city (optional)
            </label>
            <input
              id="area-input"
              type="text"
              list="area-suggestions"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="e.g. Bole, Kirkos, Hawassa..."
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            />
            <datalist id="area-suggestions">
              {areaSuggestions.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="service-search"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              3. Search keyword
            </label>
            <input
              id="service-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Police, EWLA, 7711, ambulance..."
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-3">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-purple-800 text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-purple-50 hover:text-purple-900"
                }`}
              >
                {cat === "all" ? "All" : CATEGORY_LABELS[cat]}
              </button>
            );
          })}

          <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={referralsOnly}
              onChange={(e) => setReferralsOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 accent-purple-800"
            />
            Accepts online referrals
          </label>
        </div>
      </section>

      {/* Immediate help panel when a location is chosen */}
      {immediateNearby.length > 0 ? (
        <section className="mb-6 rounded-lg border border-purple-200 bg-purple-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-purple-950">
              Immediate help near {area.trim() ? `${area.trim()}, ` : ""}
              {region === "all" ? "your area" : region} (no waiting or approval needed)
            </h2>
            <span className="text-xs font-medium text-purple-800">
              Emergency: 911 · Police: 991 · Ambulance: 907 · EWLA: 7711
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {immediateNearby.map((svc) => (
              <div
                key={svc.id}
                className="rounded-md border border-purple-200/80 bg-white p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-stone-900">
                    {svc.name}
                  </span>
                  <span className="text-[11px] font-medium text-purple-800">
                    {CATEGORY_LABELS[svc.category]}
                  </span>
                </div>
                <p className="mt-1 text-stone-600">
                  {svc.public_location_note || svc.city_or_woreda || svc.region}
                </p>
                {svc.phone ? (
                  <p className="mt-1 font-mono font-semibold text-stone-900">
                    Call: {svc.phone}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Results */}
      {loading ? (
        <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Loading support services...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          No services match your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {services.map((service) => {
            const isShelter =
              service.category === "shelter" || service.hide_address;
            const isNearestAreaMatch =
              Boolean(area.trim()) &&
              `${service.name} ${service.city_or_woreda ?? ""} ${service.public_location_note ?? ""}`
                .toLowerCase()
                .includes(area.trim().toLowerCase());

            return (
              <article
                key={service.id}
                className={`rounded-lg border bg-white p-5 transition hover:border-purple-300 ${
                  isNearestAreaMatch
                    ? "border-purple-400 ring-1 ring-purple-200"
                    : "border-stone-200"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-purple-800">
                      {CATEGORY_LABELS[service.category]}
                    </span>
                    <span className="text-stone-300">·</span>
                    <span className="text-xs text-stone-500">
                      {service.region}
                      {service.city_or_woreda
                        ? `, ${service.city_or_woreda}`
                        : ""}
                    </span>
                    {isNearestAreaMatch ? (
                      <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[11px] font-medium text-purple-900">
                        Nearest match
                      </span>
                    ) : null}
                  </div>

                  <span
                    className={`text-xs font-medium ${
                      service.category === "pheoc"
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {service.category === "pheoc"
                      ? "Public health line (not police)"
                      : "Verified contact"}
                  </span>
                </div>

                <h2 className="mt-1.5 text-base font-semibold text-stone-900">
                  <Link
                    href={`/support/services/${service.id}`}
                    className="hover:text-purple-800"
                  >
                    {service.name}
                  </Link>
                </h2>

                <p className="mt-1 text-sm leading-relaxed text-stone-600">
                  {service.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 text-xs text-stone-600">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      <strong className="font-medium text-stone-800">
                        Location:
                      </strong>{" "}
                      {isShelter
                        ? "Hidden for safety (HEW-coordinated)"
                        : service.public_location_note || "See details"}
                    </span>
                    {service.hours ? (
                      <span>
                        <strong className="font-medium text-stone-800">
                          Hours:
                        </strong>{" "}
                        {service.hours}
                      </span>
                    ) : null}
                    {service.phone ? (
                      <span>
                        <strong className="font-medium text-stone-800">
                          Phone:
                        </strong>{" "}
                        <span className="font-mono font-medium text-stone-900">
                          {service.phone}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/support/services/${service.id}`}
                      className="rounded-md border border-stone-300 px-3 py-1.5 font-medium text-stone-700 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-900"
                    >
                      Details
                    </Link>

                    {service.accepts_referrals ? (
                      <Link
                        href={`/support/referral?serviceId=${service.id}`}
                        className="rounded-md bg-purple-800 px-3 py-1.5 font-medium text-white transition hover:bg-purple-700"
                      >
                        Request referral
                      </Link>
                    ) : (
                      <span className="text-[11px] text-stone-500">
                        Call directly
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SupportShell>
  );
}
