import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  readSignedSupportPayload,
  SUPPORT_SESSION_COOKIE,
  type SupportAccessMode,
} from "@/lib/support/session";

export interface SupportSessionInfo {
  allowed: boolean;
  mode: SupportAccessMode | null;
  username?: string;
}

/**
 * Reads and verifies the current signed /support session cookie including mode.
 * Calls connection() first so Next.js 16 cacheComponents defers cookie & Date.now()
 * verification strictly to request time under a <Suspense> boundary.
 */
export async function getSupportSessionInfo(): Promise<SupportSessionInfo> {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(SUPPORT_SESSION_COOKIE)?.value;
  const payload = readSignedSupportPayload(token);
  if (!payload) {
    return { allowed: false, mode: null };
  }
  return {
    allowed: true,
    mode: payload.mode ?? null,
    username: payload.username,
  };
}

/**
 * Reusable server-side check for /support and teammates' /support/* pages.
 * Note: Wrap the calling async component in <Suspense> when cacheComponents is enabled.
 */
export async function hasSupportAccess(): Promise<boolean> {
  const info = await getSupportSessionInfo();
  return info.allowed;
}

/**
 * Server-side gate for /support/* routes. Redirects to /support/pin if the
 * signed session cookie is missing, invalid, or expired.
 */
export async function requireSupportAccess(
  redirectTo = "/support/pin"
): Promise<void> {
  const allowed = await hasSupportAccess();
  if (!allowed) {
    redirect(redirectTo);
  }
}
