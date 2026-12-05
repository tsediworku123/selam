import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email?: string;
    username?: string;
  };
}

function getSigningSecret(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || "fallback-dev-secret";
}

export function issueAdminToken(username: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 8; // 8 hours
  const payload = Buffer.from(JSON.stringify({ username, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `pin.${payload}.${sig}`;
}

function verifyAdminPinToken(token: string): { username: string } | null {
  if (!token.startsWith("pin.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      username?: string;
      exp?: number;
    };
    if (!parsed.username || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { username: parsed.username };
  } catch {
    return null;
  }
}

/**
 * Verifies either a backend-issued Username+PIN token or a Supabase Auth bearer JWT.
 */
export async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid Authorization header." });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Empty bearer token." });
    return;
  }

  const pinSession = verifyAdminPinToken(token);
  if (pinSession) {
    req.user = { id: `admin:${pinSession.username}`, username: pinSession.username };
    next();
    return;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: "Invalid or expired session token." });
    return;
  }

  req.user = {
    id: data.user.id,
    email: data.user.email,
  };

  next();
}
