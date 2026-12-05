import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SUPPORT_SESSION_COOKIE,
  verifySignedSupportToken,
} from "@/lib/support/session";

/**
 * Reusable server-side check for /support and teammates' /support/* pages.
 * Note: Because this reads cookies() and checks current time via io(), wrap
 * the calling async component in <Suspense> when Next.js cacheComponents is enabled.
 */
export async function hasSupportAccess(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SUPPORT_SESSION_COOKIE)?.value;
  await io();
  return verifySignedSupportToken(token);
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
