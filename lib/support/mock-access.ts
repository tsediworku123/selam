/**
 * MOCK ACCESS HANDLER (UI-ONLY PROTOTYPE)
 * ---------------------------------------------------------------------------
 * Replace these functions with real Supabase + Server Action calls when
 * integrating the backend auth flow. None of these set real session cookies
 * or bypass the existing server-side access check on /support.
 */

export type MockAccessResult =
  | {
      ok: true;
      message: string;
    }
  | {
      ok: false;
      error: string;
      waitSeconds?: number;
    };

const MOCK_DELAY_MS = 450;
const MOCK_MAX_FAILURES = 4;
const MOCK_WAIT_SECONDS = 10;

let mockFailedAttempts = 0;
let mockWaitUntil = 0;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

function getRemainingWaitSeconds(): number {
  const diff = mockWaitUntil - Date.now();
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export async function mockSignIn(params: {
  username: string;
  pin: string;
}): Promise<MockAccessResult> {
  await sleep(MOCK_DELAY_MS);

  const activeWait = getRemainingWaitSeconds();
  if (activeWait > 0) {
    return {
      ok: false,
      error: `Too many attempts. Please wait ${activeWait} seconds and try again.`,
      waitSeconds: activeWait,
    };
  }

  const normalized = normalizeUsername(params.username);
  if (!normalized) {
    return { ok: false, error: "Enter your username." };
  }

  if (!/^\d{4}$/.test(params.pin)) {
    return { ok: false, error: "Enter your 4-digit PIN." };
  }

  if (normalized === "wrong") {
    mockFailedAttempts += 1;
    if (mockFailedAttempts >= MOCK_MAX_FAILURES) {
      mockFailedAttempts = 0;
      mockWaitUntil = Date.now() + MOCK_WAIT_SECONDS * 1000;
      return {
        ok: false,
        error: `Too many attempts. Please wait ${MOCK_WAIT_SECONDS} seconds and try again.`,
        waitSeconds: MOCK_WAIT_SECONDS,
      };
    }
    return { ok: false, error: "Incorrect username or PIN." };
  }

  mockFailedAttempts = 0;
  mockWaitUntil = 0;
  return {
    ok: true,
    message: `Mock sign-in succeeded for "${params.username.trim()}". Existing /support access gate remains active until backend integration.`,
  };
}

export async function mockCreateAccount(params: {
  username: string;
  pin: string;
  confirmPin: string;
}): Promise<MockAccessResult> {
  await sleep(MOCK_DELAY_MS);

  const activeWait = getRemainingWaitSeconds();
  if (activeWait > 0) {
    return {
      ok: false,
      error: `Too many attempts. Please wait ${activeWait} seconds and try again.`,
      waitSeconds: activeWait,
    };
  }

  const normalized = normalizeUsername(params.username);
  if (!normalized) {
    return { ok: false, error: "Choose a username." };
  }

  if (!/^\d{4}$/.test(params.pin)) {
    return { ok: false, error: "Enter a 4-digit PIN." };
  }

  if (!/^\d{4}$/.test(params.confirmPin)) {
    return { ok: false, error: "Confirm your 4-digit PIN." };
  }

  if (params.pin !== params.confirmPin) {
    return { ok: false, error: "PINs don't match. Try again." };
  }

  if (normalized === "taken") {
    return {
      ok: false,
      error: "That username is taken. Please choose another.",
    };
  }

  mockFailedAttempts = 0;
  return {
    ok: true,
    message: `Mock account created for "${params.username.trim()}". Existing /support access gate remains active until backend integration.`,
  };
}

export async function mockContinueWithoutAccount(): Promise<MockAccessResult> {
  await sleep(MOCK_DELAY_MS);
  return {
    ok: true,
    message:
      "Mock temporary session started. Existing /support access gate remains active until backend integration.",
  };
}
