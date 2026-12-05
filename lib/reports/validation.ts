import type { NewReport } from "@/lib/reports/types";

const ussdCategories = new Set([
  "Physical violence",
  "Harassment / Online abuse",
  "Early / Forced marriage",
  "Other",
]);

type ValidationResult =
  | { success: true; report: NewReport }
  | { success: false; error: string };

export function validateNewReport(value: unknown): ValidationResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { success: false, error: "Invalid report details." };
  }

  const body = value as Record<string, unknown>;
  const source = body.source;
  const category = body.category;
  const location = body.location;
  const regionValue = body.region;
  const cityValue = body.city;
  const captchaToken = body.captchaToken;

  if (source !== "USSD" && source !== "Flash SOS") {
    return { success: false, error: "Invalid report source." };
  }

  let validCategory: string;
  if (source === "Flash SOS") {
    if (category !== "SOS EMERGENCY") {
      return { success: false, error: "Invalid report category." };
    }
    validCategory = "SOS EMERGENCY";
  } else if (category === "SOS EMERGENCY") {
    validCategory = "SOS EMERGENCY";
  } else {
    if (typeof category !== "string" || !ussdCategories.has(category)) {
      return { success: false, error: "Invalid report category." };
    }
    validCategory = category;
  }

  if (
    typeof location !== "string" ||
    location.trim().length === 0 ||
    location.trim().length > 160
  ) {
    return { success: false, error: "Enter a general location of 1–160 characters." };
  }

  let region: string | undefined;
  let city: string | undefined;
  const hasRegion = regionValue !== undefined && regionValue !== null;
  const hasCity = cityValue !== undefined && cityValue !== null;
  if (hasRegion !== hasCity) {
    return { success: false, error: "Provide both a region and city." };
  }
  if (hasRegion) {
    if (typeof regionValue !== "string" || typeof cityValue !== "string") {
      return { success: false, error: "Enter a valid region and city." };
    }
    region = regionValue.trim();
    city = cityValue.trim();
    if (!region || region.length > 100 || !city || city.length > 100) {
      return { success: false, error: "Enter a valid region and city." };
    }
  }
  if (source === "USSD" && (!region || !city)) {
    return { success: false, error: "Select a region and city for the report." };
  }

  let latitude: number | null = null;
  let longitude: number | null = null;
  if (body.latitude !== undefined && body.latitude !== null) {
    if (typeof body.latitude !== "number" || !Number.isFinite(body.latitude) || body.latitude < -90 || body.latitude > 90) {
      return { success: false, error: "Invalid location coordinates." };
    }
    latitude = body.latitude;
  }
  if (body.longitude !== undefined && body.longitude !== null) {
    if (typeof body.longitude !== "number" || !Number.isFinite(body.longitude) || body.longitude < -180 || body.longitude > 180) {
      return { success: false, error: "Invalid location coordinates." };
    }
    longitude = body.longitude;
  }
  if ((latitude === null) !== (longitude === null)) {
    return { success: false, error: "Both location coordinates are required." };
  }

  let phoneNumber: string | undefined;
  if (body.phoneNumber !== undefined && body.phoneNumber !== null) {
    if (typeof body.phoneNumber !== "string") {
      return { success: false, error: "Enter a valid contact phone number." };
    }
    const normalizedPhone = body.phoneNumber.trim().replace(/[\s()-]/g, "");
    if (!/^\+?[0-9]{7,15}$/.test(normalizedPhone)) {
      return { success: false, error: "Enter a valid contact phone number." };
    }
    phoneNumber = normalizedPhone;
  }
  if (source === "USSD" && validCategory === "SOS EMERGENCY" && !phoneNumber) {
    return { success: false, error: "A contact phone number is required for an emergency report." };
  }
  if (validCategory !== "SOS EMERGENCY" && phoneNumber) {
    return { success: false, error: "Contact phone numbers are only collected for emergency reports." };
  }

  if (
    captchaToken !== undefined &&
    (typeof captchaToken !== "string" || captchaToken.length > 4096)
  ) {
    return { success: false, error: "Invalid human-verification token." };
  }

  return {
    success: true,
    report: {
      source,
      category: validCategory,
      location: location.trim(),
      region,
      city,
      phoneNumber,
      latitude,
      longitude,
      captchaToken: typeof captchaToken === "string" ? captchaToken : undefined,
    },
  };
}
