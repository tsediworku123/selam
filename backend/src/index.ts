import crypto from "node:crypto";
import "dotenv/config";
import cors from "cors";
import express from "express";
import { supabaseAdmin } from "./lib/supabase.js";
import { issueAdminToken } from "./middleware/adminAuth.js";
import { referralsRouter } from "./routes/referrals.js";
import { servicesRouter } from "./routes/services.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";

app.use(
  cors({
    origin: frontendUrl,
    credentials: true,
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "tela-backend" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "tela-backend" });
});

app.use("/api/services", servicesRouter);
app.use("/api/referrals", referralsRouter);

app.get("/api/hew/reports", async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("reports")
    .select(
      `
      id,
      reference_code,
      channel,
      incident_summary,
      location_text,
      immediate_danger,
      consent_given,
      status,
      created_at,
      updated_at,
      report_categories (
        *
      )
    `
    )
    .eq("consent_given", true)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    res.status(500).json({ error: "Failed to load consented reports.", detail: error.message });
    return;
  }

  const mapped = (data || []).map((row) => {
    const cat = row.report_categories as unknown as {
      label?: string;
      title?: string;
      name?: string;
      slug?: string;
    } | null;
    const locParts = String(row.location_text || "Consent not provided")
      .split("·")
      .map((s) => s.trim());
    return {
      id: row.id,
      reference_code: row.reference_code,
      channel: row.channel === "ussd" ? "ussd" : "web",
      category:
        cat?.label || cat?.title || cat?.name || cat?.slug || "Confidential Report",
      summary: row.incident_summary,
      region: locParts[0] || "Consent not provided",
      kebele: locParts[1] || null,
      priority: row.immediate_danger ? "urgent" : "standard",
      consent_to_share: Boolean(row.consent_given),
      shared_with_org_id: null,
      has_evidence: false,
      evidence_sha256: null,
      status: row.status === "submitted" ? "New" : row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });

  res.json({ reports: mapped });
});

app.post("/api/admin/login", (req, res) => {
  const { username, pin } = (req.body ?? {}) as {
    username?: string;
    pin?: string;
  };

  if (!username || typeof username !== "string" || !pin || typeof pin !== "string") {
    res.status(400).json({ error: "Username and 4-digit PIN are required." });
    return;
  }

  if (!/^\d{4}$/.test(pin.trim())) {
    res.status(400).json({ error: "PIN must be exactly 4 digits." });
    return;
  }

  const expectedUser = process.env.ADMIN_USERNAME || "admin";
  const expectedPin = process.env.ADMIN_PIN || "1995";

  const userMatch =
    username.trim().length === expectedUser.length &&
    crypto.timingSafeEqual(Buffer.from(username.trim()), Buffer.from(expectedUser));
  const pinMatch =
    pin.trim().length === expectedPin.length &&
    crypto.timingSafeEqual(Buffer.from(pin.trim()), Buffer.from(expectedPin));

  if (!userMatch || !pinMatch) {
    res.status(401).json({ error: "Invalid username or 4-digit PIN." });
    return;
  }

  const token = issueAdminToken(expectedUser);
  res.json({ token, username: expectedUser });
});

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
