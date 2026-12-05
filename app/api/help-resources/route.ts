import { NextResponse } from "next/server";
import type { HelpResource } from "@/lib/help/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupportServiceRow } from "@/lib/supabase/database.types";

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
  service: HelpDirectoryRow,
  selectedRegion: string,
  selectedCity: string,
) {
  const serviceRegion = normalizeLocation(service.region);
  const serviceCity = normalizeLocation(service.city_or_woreda);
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

function toHelpResource(service: HelpDirectoryRow): HelpResource {
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    description: service.description,
    region: service.region,
    cityOrWoreda: service.city_or_woreda,
    phone: service.phone,
    hours: service.hours,
    languages: service.languages,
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
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "The help directory is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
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
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const resources = data
    .filter((service) => matchesLocation(service, region, city))
    .map(toHelpResource);

  return NextResponse.json(
    { resources },
    { headers: { "Cache-Control": "no-store" } },
  );
}
