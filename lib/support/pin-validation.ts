export const PIN_LENGTH = 4;
export const MIN_USERNAME_LENGTH = 2;
export const MAX_USERNAME_LENGTH = 40;

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanDisplayUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function composeUsernamePinSecret(
  normalizedUsername: string,
  pin: string
): string {
  return `${normalizedUsername}:${pin.trim()}`;
}

export function validateUsernameInput(rawUsername: string):
  | { ok: true; displayUsername: string; normalizedUsername: string }
  | { ok: false; error: string } {
  const displayUsername = cleanDisplayUsername(rawUsername);
  const normalizedUsername = normalizeUsername(rawUsername);

  if (!normalizedUsername) {
    return { ok: false, error: 'Enter a username.' };
  }

  if (displayUsername.length < MIN_USERNAME_LENGTH) {
    return {
      ok: false,
      error: `Username must be at least ${MIN_USERNAME_LENGTH} characters.`,
    };
  }

  if (displayUsername.length > MAX_USERNAME_LENGTH) {
    return {
      ok: false,
      error: `Username must be ${MAX_USERNAME_LENGTH} characters or fewer.`,
    };
  }

  if (/[\x00-\x1f\x7f<>]/.test(displayUsername)) {
    return {
      ok: false,
      error: 'Username contains unsupported characters.',
    };
  }

  return { ok: true, displayUsername, normalizedUsername };
}

export function validatePinRegistrationInput(params: {
  username: string;
  pin: string;
  confirmPin: string;
}):
  | {
      ok: true;
      displayUsername: string;
      normalizedUsername: string;
      pin: string;
    }
  | { ok: false; error: string } {
  const userCheck = validateUsernameInput(params.username);
  if (!userCheck.ok) {
    return { ok: false, error: 'Choose a valid username (2–40 characters).' };
  }

  const pin = params.pin.trim();
  const confirmPin = params.confirmPin.trim();

  if (!isValidFourDigitPin(pin)) {
    return { ok: false, error: 'Enter a 4-digit PIN.' };
  }

  if (!isValidFourDigitPin(confirmPin)) {
    return { ok: false, error: 'Confirm your 4-digit PIN.' };
  }

  if (pin !== confirmPin) {
    return { ok: false, error: "PINs don't match. Try again." };
  }

  return {
    ok: true,
    displayUsername: userCheck.displayUsername,
    normalizedUsername: userCheck.normalizedUsername,
    pin,
  };
}
