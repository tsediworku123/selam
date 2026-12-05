import crypto from "node:crypto";
import "dotenv/config";
import cors from "cors";
import express from "express";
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
