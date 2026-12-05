import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";
import type { ServiceCategory, SupportService } from "../types/team5.js";

const VALID_CATEGORIES = new Set<ServiceCategory>([
  "medical",
  "legal",
  "shelter",
  "hotline",
  "psychosocial",
  "one_stop_center",
  "police",
  "pheoc",
]);

/**
 * Enforces Safety Rule #3: shelter addresses are never exposed.
 */
function sanitizeService(service: SupportService): SupportService {
  if (service.category === "shelter" || service.hide_address) {
    return {
      ...service,
      hide_address: true,
      public_location_note: null,
    };
  }
  return service;
}

export const servicesRouter = Router();

/**
 * GET /api/services
 * Public directory lookup with optional region, category, and text search filters.
 */
servicesRouter.get("/", async (req, res) => {
  const { region, category, q, accepts_referrals } = req.query;

  let query = supabaseAdmin
    .from("support_services")
    .select("*")
    .eq("is_active", true)
    .order("is_demo", { ascending: true })
    .order("name", { ascending: true });

  if (typeof region === "string" && region.trim() && region.trim().toLowerCase() !== "all") {
    query = query.ilike("region", region.trim());
  }

  if (typeof category === "string" && category.trim() && category.trim().toLowerCase() !== "all") {
    const normalized = category.trim() as ServiceCategory;
    if (!VALID_CATEGORIES.has(normalized)) {
      res.status(400).json({ error: "Invalid service category." });
      return;
    }
    query = query.eq("category", normalized);
  }

  if (accepts_referrals === "true") {
    query = query.eq("accepts_referrals", true);
  }

  if (typeof q === "string" && q.trim()) {
    const term = q.trim();
    query = query.or(
      `name.ilike.%${term}%,description.ilike.%${term}%,city_or_woreda.ilike.%${term}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    res.status(500).json({ error: "Failed to load support services.", detail: error.message });
    return;
  }

  const sanitized = (data as SupportService[]).map(sanitizeService);
  res.json({ services: sanitized });
});

/**
 * GET /api/services/:id
 * Public single-service lookup with shelter address redaction.
 */
servicesRouter.get("/:id", async (req, res) => {
  const { id } = req.params;

  const { data, error } = await supabaseAdmin
    .from("support_services")
    .select("*")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to load support service.", detail: error.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Support service not found." });
    return;
  }

  res.json({ service: sanitizeService(data as SupportService) });
});

/**
 * POST /api/services (Admin only)
 */
servicesRouter.post("/", requireAdminAuth, async (req, res) => {
  const {
    name,
    category,
    description,
    region,
    city_or_woreda,
    phone,
    hours,
    languages,
    hide_address,
    public_location_note,
    accepts_referrals,
    is_demo,
  } = req.body ?? {};

  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Service name is required." });
    return;
  }
  if (!category || !VALID_CATEGORIES.has(category)) {
    res.status(400).json({ error: "Valid category is required." });
    return;
  }
  if (!description || typeof description !== "string" || !description.trim()) {
    res.status(400).json({ error: "Description is required." });
    return;
  }
  if (!region || typeof region !== "string" || !region.trim()) {
    res.status(400).json({ error: "Region is required." });
    return;
  }

  const mustHideAddress = category === "shelter" || Boolean(hide_address);

  const { data, error } = await supabaseAdmin
    .from("support_services")
    .insert({
      name: name.trim(),
      category,
      description: description.trim(),
      region: region.trim(),
      city_or_woreda: typeof city_or_woreda === "string" ? city_or_woreda.trim() || null : null,
      phone: typeof phone === "string" ? phone.trim() || null : null,
      hours: typeof hours === "string" ? hours.trim() || null : null,
      languages: Array.isArray(languages) ? languages.map(String) : [],
      hide_address: mustHideAddress,
      public_location_note: mustHideAddress
        ? null
        : typeof public_location_note === "string"
        ? public_location_note.trim() || null
        : null,
      accepts_referrals: Boolean(accepts_referrals),
      is_demo: is_demo === undefined ? true : Boolean(is_demo),
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    res.status(500).json({ error: "Failed to create support service.", detail: error.message });
    return;
  }

  res.status(201).json({ service: sanitizeService(data as SupportService) });
});

/**
 * PATCH /api/services/:id (Admin only)
 */
servicesRouter.patch("/:id", requireAdminAuth, async (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};

  if (body.category !== undefined && !VALID_CATEGORIES.has(body.category)) {
    res.status(400).json({ error: "Invalid category." });
    return;
  }

  const updates: Record<string, unknown> = {};
  const allowedFields = [
    "name",
    "category",
    "description",
    "region",
    "city_or_woreda",
    "phone",
    "hours",
    "languages",
    "hide_address",
    "public_location_note",
    "accepts_referrals",
    "is_demo",
    "is_active",
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates[field] = body[field];
    }
  }

  if (updates.category === "shelter" || updates.hide_address === true) {
    updates.hide_address = true;
    updates.public_location_note = null;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No valid fields provided for update." });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from("support_services")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to update support service.", detail: error.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Support service not found." });
    return;
  }

  res.json({ service: sanitizeService(data as SupportService) });
});

/**
 * DELETE /api/services/:id (Admin only - soft deactivate)
 */
servicesRouter.delete("/:id", requireAdminAuth, async (req, res) => {
  const { id } = req.params;

  const { data, error } = await supabaseAdmin
    .from("support_services")
    .update({ is_active: false })
    .eq("id", id)
    .select("id, is_active")
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to deactivate support service.", detail: error.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Support service not found." });
    return;
  }

  res.json({ deactivated: true, id: data.id });
});
