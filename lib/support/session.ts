import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SUPPORT_SESSION_COOKIE = "mulu_support_session";
export const SUPPORT_SESSION_TTL_SECONDS = 10 * 60;

interface SessionPayload {
  exp: number;
  nonce: string;
}

export function getSupportSessionSecret(): string | null {
  const secret = process.env.SUPPORT_SESSION_SECRET?.trim();
  return secret ? secret : null;
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createSignedSupportToken(): string {
  const secret = getSupportSessionSecret();
  if (!secret) {
    throw new Error("SUPPORT_SESSION_SECRET is not configured.");
  }

  const payload: SessionPayload = {
    exp: Date.now() + SUPPORT_SESSION_TTL_SECONDS * 1000,
    nonce: randomBytes(16).toString("hex"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(payloadB64, secret);

  return `${payloadB64}.${signature}`;
}

export function verifySignedSupportToken(
  token: string | undefined | null
): boolean {
  if (!token) return false;

  const secret = getSupportSessionSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return false;

  const expectedSig = signPayload(payloadB64, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;

    return (
      typeof decoded.exp === "number" &&
      Number.isFinite(decoded.exp) &&
      Date.now() < decoded.exp
    );
  } catch {
    return false;
  }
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
