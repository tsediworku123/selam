import { headers } from "next/headers";

const MAX_PIN_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000;

interface RateLimitEntry {
  failures: number;
  windowStart: number;
  lockedUntil: number;
}

const globalForRateLimit = globalThis as unknown as {
  __muluPinRateLimits?: Map<string, RateLimitEntry>;
};

function getStore(): Map<string, RateLimitEntry> {
  if (!globalForRateLimit.__muluPinRateLimits) {
    globalForRateLimit.__muluPinRateLimits = new Map();
  }
  return globalForRateLimit.__muluPinRateLimits;
}

function pruneExpired(store: Map<string, RateLimitEntry>, now: number) {
  for (const [key, entry] of store.entries()) {
    const windowExpired = now - entry.windowStart > ATTEMPT_WINDOW_MS;
    const lockExpired = entry.lockedUntil <= now;
    if (windowExpired && lockExpired) {
      store.delete(key);
    }
  }
}

export async function getPinRateLimitKey(): Promise<string> {
  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for");
  const realIp = headerStore.get("x-real-ip");
  const ip =
    forwardedFor?.split(",")[0]?.trim() || realIp?.trim() || "local-client";
  const userAgent = (headerStore.get("user-agent") ?? "unknown").slice(0, 80);
  return `${ip}:${userAgent}`;
}

export function checkPinRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  pruneExpired(store, now);

  const entry = store.get(key);
  if (!entry) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedPinAttempt(key: string): {
  locked: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now - existing.windowStart > ATTEMPT_WINDOW_MS) {
    store.set(key, {
      failures: 1,
      windowStart: now,
      lockedUntil: 0,
    });
    return {
      locked: false,
      remainingAttempts: MAX_PIN_ATTEMPTS - 1,
      retryAfterSeconds: 0,
    };
  }

  const failures = existing.failures + 1;
  const locked = failures >= MAX_PIN_ATTEMPTS;
  const lockedUntil = locked ? now + LOCKOUT_DURATION_MS : 0;

  store.set(key, {
    failures,
    windowStart: existing.windowStart,
    lockedUntil,
  });

  return {
    locked,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - failures),
    retryAfterSeconds: locked ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
  };
}

export function clearPinRateLimit(key: string): void {
  getStore().delete(key);
}
