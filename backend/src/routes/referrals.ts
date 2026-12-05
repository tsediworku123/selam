import crypto from "node:crypto";
import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";
import type {
  PreferredContactMethod,
  ReferralChannel,
  ReferralStatus,
  ReferralUrgency,
} from "../types/team5.js";

const VALID_CHANNELS = new Set<ReferralChannel>(["web", "ussd", "hew"]);
const VALID_URGENCIES = new Set<ReferralUrgency>(["urgent", "medical", "standard"]);
const VALID_CONTACT_METHODS = new Set<PreferredContactMethod>([
  "none",
  "hew_discreet",
  "safe_call",
  "in_person",
]);
const VALID_STATUSES = new Set<ReferralStatus>([
  "pending",
  "received",
  "accepted",
  "in_progress",
  "completed",
  "declined",
  "cancelled",
]);

const FORBIDDEN_GPS_KEYS = ["latitude", "longitude", "lat", "lng", "coords", "gps"];

function generateReferenceCode(): string {
  return `MLU-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

export const referralsRouter = Router();

/**
 * GET /api/referrals
 * Lists consented referrals for the HEW Responder Dashboard.
 */
referralsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("referrals")
    .select(
      `
      reference_code,
      channel,
      region,
      kebele_or_area,
      urgency,
      preferred_contact_method,
      status,
      created_at,
      support_services (
        name,
        category
      )
    `
    )
    .order("created_at", { ascending: false })
    .limit(25);

  if (error) {
    res.status(500).json({ error: "Failed to load referrals.", detail: error.message });
    return;
  }

  const referrals = (data || []).map((row) => {
    const svc = row.support_services as unknown as {
      name: string;
      category: string;
    } | null;
    return {
      reference_code: row.reference_code,
      channel: row.channel,
      region: row.region,
      kebele_or_area: row.kebele_or_area,
      urgency: row.urgency,
      preferred_contact_method: row.preferred_contact_method,
      status: row.status,
      created_at: row.created_at,
      service_name: svc?.name || "Support service",
      service_category: svc?.category || "one_stop_center",
    };
  });

  res.json({ referrals });
});

/**
 * PATCH /api/referrals/:referenceCode/hew-status
 * Allows HEW Dashboard to update referral status during responder workflow.
 */
referralsRouter.patch("/:referenceCode/hew-status", async (req, res) => {
  const code = String(req.params.referenceCode ?? "").trim().toUpperCase();
  const { status } = (req.body ?? {}) as { status?: ReferralStatus };

  if (!code) {
    res.status(400).json({ error: "Reference code is required." });
    return;
  }
  if (!status || !VALID_STATUSES.has(status)) {
    res.status(400).json({ error: "Invalid referral status." });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from("referrals")
    .update({ status })
    .eq("reference_code", code)
    .select("reference_code, status, updated_at")
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to update referral status.", detail: error.message });
    return;
  }
  if (!data) {
    res.status(404).json({ error: "Referral not found." });
    return;
  }

  res.json({ referral: data });
});

/**
 * POST /api/referrals
 * Creates an anonymous, consent-based referral request.
 */
referralsRouter.post("/", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  // Safety Rule #1: Reject any GPS / coordinate fields
  for (const key of FORBIDDEN_GPS_KEYS) {
    if (body[key] !== undefined && body[key] !== null) {
      res.status(400).json({
        error: "GPS or coordinate fields are not permitted. Use manual region/kebele only.",
      });
      return;
    }
  }

  const {
    service_id,
    channel = "web",
    region,
    kebele_or_area,
    urgency = "standard",
    preferred_contact_method = "none",
    notes,
    consent_share_with_service,
    consent_hew_followup = false,
    consent_no_device_storage_ack = true,
  } = body;

  if (typeof service_id !== "string" || !service_id.trim()) {
    res.status(400).json({ error: "service_id is required." });
    return;
  }
  if (typeof region !== "string" || !region.trim()) {
    res.status(400).json({ error: "Manual region is required." });
    return;
  }
  if (consent_share_with_service !== true) {
    res.status(400).json({
      error: "Explicit consent (consent_share_with_service = true) is required to submit a referral.",
    });
    return;
  }
  if (!VALID_CHANNELS.has(channel as ReferralChannel)) {
    res.status(400).json({ error: "Invalid channel." });
    return;
  }
  if (!VALID_URGENCIES.has(urgency as ReferralUrgency)) {
    res.status(400).json({ error: "Invalid urgency." });
    return;
  }
  if (!VALID_CONTACT_METHODS.has(preferred_contact_method as PreferredContactMethod)) {
    res.status(400).json({ error: "Invalid preferred_contact_method." });
    return;
  }

  // Verify service exists, is active, and accepts referrals
  const { data: service, error: serviceError } = await supabaseAdmin
    .from("support_services")
    .select("id, name, category, is_active, accepts_referrals")
    .eq("id", service_id.trim())
    .maybeSingle();

  if (serviceError) {
    res.status(500).json({ error: "Failed to verify target service.", detail: serviceError.message });
    return;
  }
  if (!service || !service.is_active) {
    res.status(404).json({ error: "Target support service not found." });
    return;
  }
  if (!service.accepts_referrals) {
    res.status(400).json({
      error: "This directory entry is informational only and does not accept direct referrals.",
    });
    return;
  }

  // Insert referral with unique MLU-XXXX code
  let createdReferral: {
    id: string;
    reference_code: string;
    status: string;
    created_at: string;
  } | null = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const referenceCode = generateReferenceCode();
    const { data, error } = await supabaseAdmin
      .from("referrals")
      .insert({
        reference_code: referenceCode,
        service_id: service.id,
        channel,
        region: region.trim(),
        kebele_or_area:
          typeof kebele_or_area === "string" ? kebele_or_area.trim() || null : null,
        urgency,
        preferred_contact_method,
        notes: typeof notes === "string" ? notes.trim().slice(0, 1000) || null : null,
        status: "pending",
      })
      .select("id, reference_code, status, created_at")
      .single();

    if (!error && data) {
      createdReferral = data;
      break;
    }

    // Retry only on unique constraint violation
    if (error && error.code !== "23505") {
      res.status(500).json({ error: "Failed to create referral.", detail: error.message });
      return;
    }
  }

  if (!createdReferral) {
    res.status(500).json({ error: "Could not allocate a unique reference code. Please retry." });
    return;
  }

  const { error: consentError } = await supabaseAdmin.from("referral_consent").insert({
    referral_id: createdReferral.id,
    consent_share_with_service: true,
    consent_hew_followup: Boolean(consent_hew_followup),
    consent_no_device_storage_ack: Boolean(consent_no_device_storage_ack),
  });

  if (consentError) {
    // Clean up orphaned referral if consent record fails
    await supabaseAdmin.from("referrals").delete().eq("id", createdReferral.id);
    res.status(500).json({ error: "Failed to record referral consent.", detail: consentError.message });
    return;
  }

  res.status(201).json({
    reference_code: createdReferral.reference_code,
    status: createdReferral.status,
    service_name: service.name,
    created_at: createdReferral.created_at,
  });
});

/**
 * GET /api/referrals/status/:referenceCode
 * Looks up referral status by anonymous reference code (e.g. MLU-4F2A).
 */
referralsRouter.get("/status/:referenceCode", async (req, res) => {
  const code = String(req.params.referenceCode ?? "").trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: "Reference code is required." });
    return;
  }

  const { data: referral, error } = await supabaseAdmin
    .from("referrals")
    .select(
      `
      id,
      reference_code,
      channel,
      region,
      kebele_or_area,
      urgency,
      preferred_contact_method,
      status,
      created_at,
      updated_at,
      support_services (
        id,
        name,
        category,
        region,
        phone,
        hours,
        hide_address,
        public_location_note,
        is_demo
      ),
      referral_consent (
        consent_share_with_service,
        consent_hew_followup,
        consented_at
      )
    `
    )
    .eq("reference_code", code)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to check referral status.", detail: error.message });
    return;
  }

  if (!referral) {
    res.status(404).json({ error: "No referral found for that reference code." });
    return;
  }

  const svc = referral.support_services as unknown as {
    id: string;
    name: string;
    category: string;
    region: string;
    phone: string | null;
    hours: string | null;
    hide_address: boolean;
    public_location_note: string | null;
    is_demo: boolean;
  } | null;

  const sanitizedService = svc
    ? {
        ...svc,
        public_location_note:
          svc.category === "shelter" || svc.hide_address ? null : svc.public_location_note,
      }
    : null;

  res.json({
    referral: {
      reference_code: referral.reference_code,
      channel: referral.channel,
      region: referral.region,
      kebele_or_area: referral.kebele_or_area,
      urgency: referral.urgency,
      preferred_contact_method: referral.preferred_contact_method,
      status: referral.status,
      created_at: referral.created_at,
      updated_at: referral.updated_at,
      service: sanitizedService,
      consent: referral.referral_consent,
    },
  });
});

/**
 * PATCH /api/referrals/:referenceCode/status (Admin / Authorized Responder only)
 */
referralsRouter.patch("/:referenceCode/status", requireAdminAuth, async (req, res) => {
  const code = String(req.params.referenceCode ?? "").trim().toUpperCase();
  const { status } = (req.body ?? {}) as { status?: ReferralStatus };

  if (!code) {
    res.status(400).json({ error: "Reference code is required." });
    return;
  }
  if (!status || !VALID_STATUSES.has(status)) {
    res.status(400).json({ error: "Invalid referral status." });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from("referrals")
    .update({ status })
    .eq("reference_code", code)
    .select("reference_code, status, updated_at")
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to update referral status.", detail: error.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Referral not found." });
    return;
  }

  res.json({ referral: data });
});
