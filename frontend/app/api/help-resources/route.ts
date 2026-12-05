import { NextResponse } from "next/server";
import type { HelpResource } from "@/lib/help/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupportServiceRow } from "@/lib/supabase/database.types";

const BACKEND_API =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:4000";

const HELP_RESOURCE_COLUMNS =
  "id,name,category,description,region,city_or_woreda,phone,hours,languages,public_location_note,accepts_referrals";

type HelpDirectoryRow = Pick<
  SupportServiceRow,
  | "id"
  | "name"
  | "category"
  | "description"
  | "region"
  | "city_or_woreda"
  | "phone"
  | "hours"
  | "languages"
  | "public_location_note"
  | "accepts_referrals"
>;

function normalizeLocation(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function matchesLocation(
  service: { region: string; city_or_woreda: string | null },
  selectedRegion: string,
  selectedCity: string
) {
  const serviceRegion = normalizeLocation(service.region);
  const serviceCity = normalizeLocation(service.city_or_woreda || "");
  const normalizedRegion = normalizeLocation(selectedRegion);
  const normalizedCity = normalizeLocation(selectedCity);
  const isNational = serviceRegion === "national";
  if (isNational) return true;

  const cityMatches =
    serviceCity === normalizedCity ||
    serviceCity.includes(normalizedCity) ||
    normalizedCity.includes(serviceCity);
  if (normalizedRegion === "other" || normalizedRegion === "other regions") {
    return cityMatches;
  }

  const regionMatches = serviceRegion === normalizedRegion;
  const regionWide = serviceCity === serviceRegion;
  return regionMatches && (regionWide || cityMatches);
}

function locationMatchScore(
  service: {
    name: string;
    category: string;
    region: string;
    city_or_woreda: string | null;
    public_location_note: string | null;
    accepts_referrals: boolean;
  },
  selectedRegion: string,
  selectedCity: string
): number {
  const normRegion = normalizeLocation(selectedRegion);
  const normCity = normalizeLocation(selectedCity);
  const svcRegion = normalizeLocation(service.region);
  const hay = normalizeLocation(
    `${service.name} ${service.city_or_woreda || ""} ${service.public_location_note || ""}`
  );

  let score = 0;
  if (normCity && hay.includes(normCity)) {
    score += 100;
  }
  if (svcRegion === normRegion) {
    score += 50;
  } else if (svcRegion === "national") {
    score += 10;
  }
  if (service.category === "police" || service.category === "one_stop_center" || service.category === "shelter") {
    score += 5;
  }
  if (service.accepts_referrals) {
    score += 3;
  }
  return score;
}

function toHelpResource(service: {
  id: string;
  name: string;
  category: string;
  description: string | null;
  region: string;
  city_or_woreda: string | null;
  phone: string | null;
  hours: string | null;
  languages: string[] | null;
  public_location_note: string | null;
  accepts_referrals: boolean;
}): HelpResource {
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    description: service.description || "",
    region: service.region,
    cityOrWoreda: service.city_or_woreda || service.region,
    phone: service.phone,
    hours: service.hours,
    languages: service.languages || [],
    publicLocationNote: service.public_location_note,
    acceptsReferrals: service.accepts_referrals,
  };
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const region = searchParams.get("region")?.trim();
  const city = searchParams.get("city")?.trim();

  if (!region || !city || region.length > 100 || city.length > 100) {
    return NextResponse.json(
      { error: "Select a valid region and city." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  // 1. Try Team 5's Express backend (/api/services -> support_services)
  try {
    const backendRes = await fetch(`${BACKEND_API}/api/services`, {
      cache: "no-store",
    });
    if (backendRes.ok) {
      const payload = (await backendRes.json()) as {
        services?: Array<{
          id: string;
          name: string;
          category: string;
          description: string;
          region: string;
          city_or_woreda: string | null;
          phone: string | null;
          hours: string | null;
          languages: string[];
          public_location_note: string | null;
          accepts_referrals: boolean;
          is_demo: boolean;
        }>;
      };
      const rows = (payload.services || []).filter((s) => !s.is_demo);
      const resources = rows
        .filter((service) => matchesLocation(service, region, city))
        .sort(
          (a, b) =>
            locationMatchScore(b, region, city) -
            locationMatchScore(a, region, city)
        )
        .map(toHelpResource);

      return NextResponse.json(
        { resources },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
  } catch {
    // Fall back to direct Supabase admin client if backend is unavailable
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "The help directory is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await admin
    .from("support_services")
    .select(HELP_RESOURCE_COLUMNS)
    .eq("is_active", true)
    .eq("is_demo", false)
    .order("category", { ascending: true })
    .limit(500);

  if (error) {
    console.error("Help directory lookup failed:", error.code);
    return NextResponse.json(
      { error: "Unable to load help contacts right now." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const resources = (data as HelpDirectoryRow[])
    .filter((service) => matchesLocation(service, region, city))
    .sort(
      (a, b) =>
        locationMatchScore(b, region, city) -
        locationMatchScore(a, region, city)
    )
    .map(toHelpResource);

  return NextResponse.json(
    { resources },
    { headers: { "Cache-Control": "no-store" } }
  );
}
