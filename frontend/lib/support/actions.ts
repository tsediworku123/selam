"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  changeAccountPin,
  deletePinAccount,
  registerAccountWithPin,
  signInAccountWithPin,
  startAnonymousSupportSession,
  type PinAuthResult,
} from "@/lib/support/pin-auth";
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
  const signedToken = createSignedSupportToken({ mode: "anonymous" });
  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, signedToken, getSupportCookieOptions());

  redirect("/support");
}

export async function signInWithPinAction(params: {
  username: string;
  pin: string;
}): Promise<PinAuthResult> {
  try {
    return await signInAccountWithPin(params);
  } catch (err) {
    console.error("[signInWithPinAction]", err);
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Unable to sign in right now. Please try again.",
    };
  }
}

export async function registerWithPinAction(params: {
  username: string;
  pin: string;
  confirmPin: string;
}): Promise<PinAuthResult> {
  try {
    return await registerAccountWithPin(params);
  } catch (err) {
    console.error("[registerWithPinAction]", err);
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Unable to create account right now. Please try again.",
    };
  }
}

export async function continueWithoutAccountAction(): Promise<PinAuthResult> {
  try {
    return await startAnonymousSupportSession();
  } catch (err) {
    console.error("[continueWithoutAccountAction]", err);
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Unable to start session right now. Please try again.",
    };
  }
}

export async function changePinAction(params: {
  currentPin: string;
  newPin: string;
  confirmNewPin: string;
}): Promise<PinAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in with your PIN first." };
  }

  return changeAccountPin({
    authUserId: user.id,
    currentPin: params.currentPin,
    newPin: params.newPin,
    confirmNewPin: params.confirmNewPin,
  });
}

export async function deleteAccountAction(params: {
  currentPin: string;
}): Promise<PinAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in with your PIN first." };
  }

  return deletePinAccount({
    authUserId: user.id,
    currentPin: params.currentPin,
  });
}

export async function exitSupportSession(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore if no Supabase user session was active
  }

  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, "", getSupportCookieOptions(0));
}
