"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  checkPinRateLimit,
  clearPinRateLimit,
  getPinRateLimitKey,
  recordFailedPinAttempt,
} from "@/lib/support/rate-limit";
import {
  createSignedSupportToken,
  getSupportCookieOptions,
  getSupportSessionSecret,
  SUPPORT_SESSION_COOKIE,
} from "@/lib/support/session";

export interface PinActionState {
  error: string | null;
  locked: boolean;
}

function safeComparePin(inputPin: string, configuredPin: string): boolean {
  const inputBuf = Buffer.from(inputPin, "utf8");
  const expectedBuf = Buffer.from(configuredPin, "utf8");
  if (inputBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(inputBuf, expectedBuf);
}

export async function verifySupportPin(
  _prevState: PinActionState,
  formData: FormData
): Promise<PinActionState> {
  const rawPin = formData.get("pin");
  const pin = typeof rawPin === "string" ? rawPin.trim() : "";

  if (!/^\d{4}$/.test(pin)) {
    return { error: "Enter a 4-digit PIN.", locked: false };
  }

  const rateLimitKey = await getPinRateLimitKey();
  const rateCheck = checkPinRateLimit(rateLimitKey);

  if (!rateCheck.allowed) {
    const minutes = Math.max(1, Math.ceil(rateCheck.retryAfterSeconds / 60));
    return {
      error: `Too many incorrect attempts. Please wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`,
      locked: true,
    };
  }

  const configuredPin = process.env.SUPPORT_DEMO_PIN?.trim();
  const sessionSecret = getSupportSessionSecret();

  if (!configuredPin || !sessionSecret) {
    console.error(
      "[support/pin] Missing SUPPORT_DEMO_PIN or SUPPORT_SESSION_SECRET environment variable."
    );
    return {
      error: "Support access is not configured right now.",
      locked: false,
    };
  }

  if (!safeComparePin(pin, configuredPin)) {
    const attempt = recordFailedPinAttempt(rateLimitKey);
    if (attempt.locked) {
      const minutes = Math.max(1, Math.ceil(attempt.retryAfterSeconds / 60));
      return {
        error: `Too many incorrect attempts. Please wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`,
        locked: true,
      };
    }

    return {
      error: "That PIN didn’t match. Try again.",
      locked: false,
    };
  }

  clearPinRateLimit(rateLimitKey);
  const signedToken = createSignedSupportToken();
  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, signedToken, getSupportCookieOptions());

  redirect("/support");
}

export async function exitSupportSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, "", getSupportCookieOptions(0));
}
