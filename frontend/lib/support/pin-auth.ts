import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { hashSecret, verifySecret } from '@/lib/security/crypto';
import {
  composeUsernamePinSecret,
  isValidFourDigitPin,
  normalizeUsername,
  validatePinRegistrationInput,
  validateUsernameInput,
} from '@/lib/support/pin-validation';
import {
  checkPinRateLimit,
  clearPinRateLimit,
  getPinRateLimitKey,
  recordFailedPinAttempt,
} from '@/lib/support/rate-limit';
import {
  createSignedSupportToken,
  getSupportCookieOptions,
  SUPPORT_SESSION_COOKIE,
} from '@/lib/support/session';

export type PinAuthResult =
  | {
      ok: true;
      message: string;
      username?: string;
    }
  | {
      ok: false;
      error: string;
      waitSeconds?: number;
    };

const MAX_DB_FAILURES = 5;
const DB_LOCKOUT_MS = 5 * 60 * 1000;

function isMissingPinTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message && error.message.includes('pin_accounts'))
  );
}

async function setSupportSessionCookie(meta: {
  mode: 'anonymous' | 'registered';
  username?: string;
}): Promise<void> {
  const token = createSignedSupportToken(meta);
  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, token, getSupportCookieOptions());
}

export async function registerAccountWithPin(params: {
  username: string;
  pin: string;
  confirmPin: string;
}): Promise<PinAuthResult> {
  const rateLimitKey = await getPinRateLimitKey();
  const rateCheck = checkPinRateLimit(rateLimitKey);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      error: `Too many attempts. Please wait ${rateCheck.retryAfterSeconds} seconds and try again.`,
      waitSeconds: rateCheck.retryAfterSeconds,
    };
  }

  const validation = validatePinRegistrationInput(params);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const { displayUsername, normalizedUsername, pin } = validation;
  const admin = getSupabaseAdmin();

  const { data: existingRow, error: lookupError } = await admin
    .from('pin_accounts')
    .select('id')
    .eq('username_normalized', normalizedUsername)
    .maybeSingle();

  if (lookupError) {
    if (isMissingPinTableError(lookupError)) {
      return {
        ok: false,
        error:
          'Account storage is not initialized yet. Please apply Supabase migration 0004_pin_accounts.sql.',
      };
    }
    return { ok: false, error: 'Unable to check username right now. Please try again.' };
  }

  if (existingRow) {
    return {
      ok: false,
      error: 'That username is taken. Please choose another.',
    };
  }

  const internalEmail = `pin_${randomBytes(12).toString('hex')}@accounts.mulu.local`;
  const ephemeralPassword = randomBytes(24).toString('hex');

  const { data: authData, error: authCreateError } =
    await admin.auth.admin.createUser({
      email: internalEmail,
      password: ephemeralPassword,
      email_confirm: true,
      user_metadata: {
        username: displayUsername,
        auth_type: 'username_pin',
      },
    });

  if (authCreateError || !authData.user) {
    return {
      ok: false,
      error: 'Could not create your account right now. Please try again.',
    };
  }

  const authUserId = authData.user.id;
  const hashed = await hashSecret(
    composeUsernamePinSecret(normalizedUsername, pin)
  );

  const { error: insertError } = await admin.from('pin_accounts').insert({
    auth_user_id: authUserId,
    username_normalized: normalizedUsername,
    display_username: displayUsername,
    pin_hash: hashed.hash,
    pin_salt: hashed.salt,
    last_login_at: new Date().toISOString(),
  });

  if (insertError) {
    // Clean up orphaned auth user on failure or unique username race
    await admin.auth.admin.deleteUser(authUserId).catch(() => undefined);
    if (insertError.code === '23505') {
      return {
        ok: false,
        error: 'That username is taken. Please choose another.',
      };
    }
    return {
      ok: false,
      error: 'Could not finish creating your account. Please try again.',
    };
  }

  // Populate optional profile display name best-effort
  await admin
    .from('user_profiles')
    .upsert(
      {
        user_id: authUserId,
        display_name: displayUsername,
        preferred_contact_method: 'none',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .then(
      () => undefined,
      () => undefined
    );

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: internalEmail,
    password: ephemeralPassword,
  });

  if (signInError) {
    return {
      ok: false,
      error: 'Account created, but sign-in could not start. Please sign in with your PIN.',
    };
  }

  clearPinRateLimit(rateLimitKey);
  await setSupportSessionCookie({ mode: 'registered', username: displayUsername });

  return {
    ok: true,
    username: displayUsername,
    message: `Account created for "${displayUsername}".`,
  };
}

export async function signInAccountWithPin(params: {
  username: string;
  pin: string;
}): Promise<PinAuthResult> {
  const rateLimitKey = await getPinRateLimitKey();
  const rateCheck = checkPinRateLimit(rateLimitKey);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      error: `Too many attempts. Please wait ${rateCheck.retryAfterSeconds} seconds and try again.`,
      waitSeconds: rateCheck.retryAfterSeconds,
    };
  }

  const userCheck = validateUsernameInput(params.username);
  if (!userCheck.ok) {
    return { ok: false, error: 'Enter your username.' };
  }

  const pin = params.pin.trim();
  if (!isValidFourDigitPin(pin)) {
    return { ok: false, error: 'Enter your 4-digit PIN.' };
  }

  const normalizedUsername = normalizeUsername(params.username);
  const admin = getSupabaseAdmin();

  const { data: account, error: lookupError } = await admin
    .from('pin_accounts')
    .select(
      'id, auth_user_id, display_username, pin_hash, pin_salt, failed_attempts, locked_until'
    )
    .eq('username_normalized', normalizedUsername)
    .maybeSingle();

  if (lookupError) {
    if (isMissingPinTableError(lookupError)) {
      return {
        ok: false,
        error:
          'Account storage is not initialized yet. Please apply Supabase migration 0004_pin_accounts.sql.',
      };
    }
    return { ok: false, error: 'Unable to sign in right now. Please try again.' };
  }

  if (!account) {
    // Perform equivalent scrypt work so missing usernames do not leak via timing
    await hashSecret(composeUsernamePinSecret(normalizedUsername, pin));
    const attempt = recordFailedPinAttempt(rateLimitKey);
    if (attempt.locked) {
      return {
        ok: false,
        error: `Too many attempts. Please wait ${attempt.retryAfterSeconds} seconds and try again.`,
        waitSeconds: attempt.retryAfterSeconds,
      };
    }
    return { ok: false, error: 'Incorrect username or PIN.' };
  }

  if (account.locked_until) {
    const lockedMs = new Date(account.locked_until as string).getTime() - Date.now();
    if (lockedMs > 0) {
      const waitSeconds = Math.ceil(lockedMs / 1000);
      return {
        ok: false,
        error: `Too many attempts. Please wait ${waitSeconds} seconds and try again.`,
        waitSeconds,
      };
    }
  }

  const pinValid = await verifySecret(
    composeUsernamePinSecret(normalizedUsername, pin),
    account.pin_hash as string,
    account.pin_salt as string
  );

  if (!pinValid) {
    const nextFailures = ((account.failed_attempts as number) ?? 0) + 1;
    const dbLocked = nextFailures >= MAX_DB_FAILURES;
    const nextLockUntil = dbLocked
      ? new Date(Date.now() + DB_LOCKOUT_MS).toISOString()
      : null;

    await admin
      .from('pin_accounts')
      .update({
        failed_attempts: dbLocked ? 0 : nextFailures,
        locked_until: nextLockUntil,
        updated_at: new Date().toISOString(),
      })
      .eq('id', account.id as string);

    const ipAttempt = recordFailedPinAttempt(rateLimitKey);
    if (dbLocked) {
      const waitSeconds = Math.ceil(DB_LOCKOUT_MS / 1000);
      return {
        ok: false,
        error: `Too many attempts. Please wait ${waitSeconds} seconds and try again.`,
        waitSeconds,
      };
    }
    if (ipAttempt.locked) {
      return {
        ok: false,
        error: `Too many attempts. Please wait ${ipAttempt.retryAfterSeconds} seconds and try again.`,
        waitSeconds: ipAttempt.retryAfterSeconds,
      };
    }

    return { ok: false, error: 'Incorrect username or PIN.' };
  }

  // Valid PIN: clear counters and rotate internal auth credential to establish Supabase SSR session
  await admin
    .from('pin_accounts')
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_login_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', account.id as string);

  clearPinRateLimit(rateLimitKey);

  const authUserId = account.auth_user_id as string;
  const { data: userLookup, error: userLookupError } =
    await admin.auth.admin.getUserById(authUserId);

  if (userLookupError || !userLookup.user?.email) {
    return {
      ok: false,
      error: 'Unable to open your account session. Please try again.',
    };
  }

  const ephemeralPassword = randomBytes(24).toString('hex');
  const { error: updatePassError } = await admin.auth.admin.updateUserById(
    authUserId,
    { password: ephemeralPassword }
  );

  if (updatePassError) {
    return {
      ok: false,
      error: 'Unable to verify your session right now. Please try again.',
    };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: userLookup.user.email,
    password: ephemeralPassword,
  });

  if (signInError) {
    return {
      ok: false,
      error: 'Could not start your session. Please try again.',
    };
  }

  const displayUsername = account.display_username as string;
  await setSupportSessionCookie({ mode: 'registered', username: displayUsername });

  return {
    ok: true,
    username: displayUsername,
    message: `Signed in as "${displayUsername}".`,
  };
}

export async function startAnonymousSupportSession(): Promise<PinAuthResult> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore if no Supabase user session existed
  }

  await setSupportSessionCookie({ mode: 'anonymous' });

  return {
    ok: true,
    message: 'Temporary anonymous session started.',
  };
}

export type PinAccountOverview = {
  username: string;
  createdAt: string;
  lastLoginAt: string | null;
};

export async function getPinAccountOverview(
  authUserId: string
): Promise<PinAccountOverview | null> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('pin_accounts')
    .select('display_username, created_at, last_login_at')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    username: data.display_username as string,
    createdAt: data.created_at as string,
    lastLoginAt: (data.last_login_at as string | null) ?? null,
  };
}

export async function changeAccountPin(params: {
  authUserId: string;
  currentPin: string;
  newPin: string;
  confirmNewPin: string;
}): Promise<PinAuthResult> {
  const currentPin = params.currentPin.trim();
  const newPin = params.newPin.trim();
  const confirmNewPin = params.confirmNewPin.trim();

  if (!isValidFourDigitPin(currentPin)) {
    return { ok: false, error: 'Enter your current 4-digit PIN.' };
  }
  if (!isValidFourDigitPin(newPin)) {
    return { ok: false, error: 'Enter a new 4-digit PIN.' };
  }
  if (!isValidFourDigitPin(confirmNewPin)) {
    return { ok: false, error: 'Confirm your new 4-digit PIN.' };
  }
  if (newPin !== confirmNewPin) {
    return { ok: false, error: "New PINs don't match. Try again." };
  }
  if (newPin === currentPin) {
    return { ok: false, error: 'Choose a new 4-digit PIN different from your current PIN.' };
  }

  const admin = getSupabaseAdmin();
  const { data: account, error: lookupError } = await admin
    .from('pin_accounts')
    .select('id, username_normalized, display_username, pin_hash, pin_salt, locked_until, failed_attempts')
    .eq('auth_user_id', params.authUserId)
    .maybeSingle();

  if (lookupError || !account) {
    return { ok: false, error: 'PIN account not found.' };
  }

  if (account.locked_until) {
    const lockedMs = new Date(account.locked_until as string).getTime() - Date.now();
    if (lockedMs > 0) {
      const waitSeconds = Math.ceil(lockedMs / 1000);
      return {
        ok: false,
        error: `Too many failed attempts. Please wait ${waitSeconds} seconds and try again.`,
        waitSeconds,
      };
    }
  }

  const normalizedUsername = account.username_normalized as string;
  const currentValid = await verifySecret(
    composeUsernamePinSecret(normalizedUsername, currentPin),
    account.pin_hash as string,
    account.pin_salt as string
  );

  if (!currentValid) {
    const nextFailures = ((account.failed_attempts as number) ?? 0) + 1;
    const locked = nextFailures >= MAX_DB_FAILURES;
    await admin
      .from('pin_accounts')
      .update({
        failed_attempts: locked ? 0 : nextFailures,
        locked_until: locked ? new Date(Date.now() + DB_LOCKOUT_MS).toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', account.id as string);

    return {
      ok: false,
      error: locked
        ? 'Too many incorrect PIN attempts. Please wait 5 minutes and try again.'
        : 'Current PIN is incorrect.',
      waitSeconds: locked ? Math.ceil(DB_LOCKOUT_MS / 1000) : undefined,
    };
  }

  const nextHashed = await hashSecret(
    composeUsernamePinSecret(normalizedUsername, newPin)
  );

  const { error: updateError } = await admin
    .from('pin_accounts')
    .update({
      pin_hash: nextHashed.hash,
      pin_salt: nextHashed.salt,
      failed_attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', account.id as string);

  if (updateError) {
    return { ok: false, error: 'Could not update your PIN right now. Please try again.' };
  }

  return {
    ok: true,
    username: account.display_username as string,
    message: 'Your 4-digit PIN has been updated.',
  };
}

export async function deletePinAccount(params: {
  authUserId: string;
  currentPin: string;
}): Promise<PinAuthResult> {
  const currentPin = params.currentPin.trim();
  if (!isValidFourDigitPin(currentPin)) {
    return { ok: false, error: 'Enter your current 4-digit PIN to confirm account deletion.' };
  }

  const admin = getSupabaseAdmin();
  const { data: account, error: lookupError } = await admin
    .from('pin_accounts')
    .select('id, username_normalized, pin_hash, pin_salt')
    .eq('auth_user_id', params.authUserId)
    .maybeSingle();

  if (lookupError || !account) {
    return { ok: false, error: 'PIN account not found.' };
  }

  const currentValid = await verifySecret(
    composeUsernamePinSecret(account.username_normalized as string, currentPin),
    account.pin_hash as string,
    account.pin_salt as string
  );

  if (!currentValid) {
    return { ok: false, error: 'Current PIN is incorrect.' };
  }

  // Scrub personal identity links from prior registered reports while preserving submitted records cleanly
  await admin
    .from('reports')
    .update({
      user_id: null,
      reporting_mode: 'anonymous',
      disclose_identity: false,
      reporter_display_name: null,
      safe_contact_method: null,
      safe_contact_value: null,
    })
    .eq('user_id', params.authUserId);

  await admin.from('user_profiles').delete().eq('user_id', params.authUserId);
  await admin.from('pin_accounts').delete().eq('id', account.id as string);
  await admin.auth.admin.deleteUser(params.authUserId).catch(() => undefined);

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore if session already terminated
  }

  const cookieStore = await cookies();
  cookieStore.set(SUPPORT_SESSION_COOKIE, '', getSupportCookieOptions(0));

  return {
    ok: true,
    message: 'Your PIN account and saved profile have been permanently removed.',
  };
}
