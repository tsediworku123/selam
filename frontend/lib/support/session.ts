import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SUPPORT_SESSION_COOKIE = "mulu_support_session";
export const SUPPORT_SESSION_TTL_SECONDS = 10 * 60;

export type SupportAccessMode = "anonymous" | "registered";

interface SessionPayload {
  exp: number;
  nonce: string;
  mode?: SupportAccessMode;
  username?: string;
}

export function getSupportSessionSecret(): string | null {
  const explicit = process.env.SUPPORT_SESSION_SECRET?.trim();
  if (explicit) {
    return explicit;
  }

  const fallback =
    process.env.VAULT_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!fallback) {
    return null;
  }

  return createHash("sha256")
    .update(`mulu-support-session:${fallback}`)
    .digest("hex");
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createSignedSupportToken(meta?: {
  mode?: SupportAccessMode;
  username?: string;
}): string {
  const secret = getSupportSessionSecret();
  if (!secret) {
    throw new Error("SUPPORT_SESSION_SECRET is not configured.");
  }

  const payload: SessionPayload = {
    exp: Date.now() + SUPPORT_SESSION_TTL_SECONDS * 1000,
    nonce: randomBytes(16).toString("hex"),
    ...(meta?.mode ? { mode: meta.mode } : {}),
    ...(meta?.username ? { username: meta.username } : {}),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(payloadB64, secret);

  return `${payloadB64}.${signature}`;
}

export function readSignedSupportPayload(
  token: string | undefined | null
): SessionPayload | null {
  if (!token) return null;

  const secret = getSupportSessionSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;

    if (
      typeof decoded.exp !== "number" ||
      !Number.isFinite(decoded.exp) ||
      Date.now() >= decoded.exp ||
      typeof decoded.nonce !== "string"
    ) {
      return null;
    }

    return {
      exp: decoded.exp,
      nonce: decoded.nonce,
      mode: decoded.mode,
      username: decoded.username,
    };
  } catch {
    return null;
  }
}

export function verifySignedSupportToken(
  token: string | undefined | null
): boolean {
  return readSignedSupportPayload(token) !== null;
}

export function getSupportCookieOptions(maxAge = SUPPORT_SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
