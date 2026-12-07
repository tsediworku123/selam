"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  PIN_LENGTH,
  PinDigitField,
  PinKeypad,
} from "@/components/support/pin-keypad";
import {
  continueWithoutAccountAction,
  registerWithPinAction,
  signInWithPinAction,
} from "@/lib/support/actions";

export type AccessView = "choose" | "sign-in" | "create" | "anonymous";
type CreatePinTarget = "pin" | "confirmPin";

interface PinPadProps {
  redirectTo?: string;
  showAnonymousOption?: boolean;
  initialView?: AccessView;
}

function getSafeRedirectTarget(target: string | undefined): string {
  if (!target) return "/support";
  if (
    target.startsWith("/support") ||
    target.startsWith("/dashboard")
  ) {
    return target;
  }
  return "/support";
}

export function PinPad({
  redirectTo = "/support",
  showAnonymousOption = true,
  initialView = "choose",
}: PinPadProps = {}) {
  const router = useRouter();
  const safeRedirectTo = getSafeRedirectTarget(redirectTo);
  const [view, setView] = React.useState<AccessView>(initialView);
  const [username, setUsername] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");
  const [activePinField, setActivePinField] =
    React.useState<CreatePinTarget>("pin");

  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [waitSeconds, setWaitSeconds] = React.useState(0);

  // Countdown timer for temporary wait state
  React.useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setInterval(() => {
      setWaitSeconds((prev) => {
        if (prev <= 1) {
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [waitSeconds]);

  const switchView = React.useCallback((nextView: AccessView) => {
    setView(nextView);
    setUsername("");
    setPin("");
    setConfirmPin("");
    setActivePinField("pin");
    setError(null);
    setSuccessMessage(null);
  }, []);

  const isWaiting = waitSeconds > 0;
  const isKeypadView = view === "sign-in" || view === "create";

  const activePinValue =
    view === "create" && activePinField === "confirmPin" ? confirmPin : pin;

  const handleDigit = React.useCallback(
    (digit: string) => {
      if (isLoading || isWaiting) return;
      setError(null);
      setSuccessMessage(null);

      if (view === "sign-in") {
        setPin((prev) => (prev.length < PIN_LENGTH ? prev + digit : prev));
        return;
      }

      if (view === "create") {
        if (activePinField === "pin") {
          setPin((prev) => {
            if (prev.length >= PIN_LENGTH) return prev;
            const next = prev + digit;
            if (next.length === PIN_LENGTH && confirmPin.length < PIN_LENGTH) {
              setActivePinField("confirmPin");
            }
            return next;
          });
        } else {
          setConfirmPin((prev) =>
            prev.length < PIN_LENGTH ? prev + digit : prev
          );
        }
      }
    },
    [activePinField, confirmPin.length, isLoading, isWaiting, view]
  );

  const handleBackspace = React.useCallback(() => {
    if (isLoading) return;
    setError(null);

    if (view === "sign-in") {
      setPin((prev) => prev.slice(0, -1));
      return;
    }

    if (view === "create") {
      if (activePinField === "confirmPin") {
        if (confirmPin.length > 0) {
          setConfirmPin((prev) => prev.slice(0, -1));
        } else {
          setActivePinField("pin");
          setPin((prev) => prev.slice(0, -1));
        }
      } else {
        setPin((prev) => prev.slice(0, -1));
      }
    }
  }, [activePinField, confirmPin.length, isLoading, view]);

  const handleClear = React.useCallback(() => {
    if (isLoading) return;
    setError(null);

    if (view === "sign-in") {
      setPin("");
      return;
    }

    if (view === "create") {
      if (activePinField === "confirmPin") {
        setConfirmPin("");
      } else {
        setPin("");
      }
    }
  }, [activePinField, isLoading, view]);

  // Keyboard support for keypad when focus is not inside a text input
  React.useEffect(() => {
    if (!isKeypadView) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (isTextInput) return;

      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === "Escape") {
        event.preventDefault();
        handleClear();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleBackspace, handleClear, handleDigit, isKeypadView]);

  const handleSignInSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading || isWaiting) return;

    setError(null);
    setSuccessMessage(null);

    if (!username.trim()) {
      setError("Enter your username.");
      return;
    }
    if (pin.length !== PIN_LENGTH) {
      setError("Enter your 4-digit PIN.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await signInWithPinAction({ username, pin });
      if (!result.ok) {
        setError(result.error);
        if (result.waitSeconds) {
          setWaitSeconds(result.waitSeconds);
        }
      } else {
        setSuccessMessage(result.message);
        router.replace(safeRedirectTo);
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to sign in right now. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading || isWaiting) return;

    setError(null);
    setSuccessMessage(null);

    if (!username.trim()) {
      setError("Choose a username.");
      return;
    }
    if (pin.length !== PIN_LENGTH) {
      setError("Enter a 4-digit PIN.");
      setActivePinField("pin");
      return;
    }
    if (confirmPin.length !== PIN_LENGTH) {
      setError("Confirm your 4-digit PIN.");
      setActivePinField("confirmPin");
      return;
    }
    if (pin !== confirmPin) {
      setError("PINs don't match. Try again.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await registerWithPinAction({ username, pin, confirmPin });
      if (!result.ok) {
        setError(result.error);
        if (result.waitSeconds) {
          setWaitSeconds(result.waitSeconds);
        }
      } else {
        setSuccessMessage(result.message);
        router.replace(safeRedirectTo);
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to create account right now. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnonymousSubmit = async () => {
    if (isLoading) return;
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const result = await continueWithoutAccountAction();
      if (result.ok) {
        setSuccessMessage(result.message);
        router.replace(safeRedirectTo);
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to continue right now. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const displayError =
    waitSeconds > 0
      ? `Too many attempts. Please wait ${waitSeconds} second${
          waitSeconds === 1 ? "" : "s"
        } and try again.`
      : error;

  return (
    <Card className="w-full max-w-md border-[#E2D8C8] bg-white p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-11 items-center justify-center rounded-xl bg-[#DCE9E2] text-[#234638]">
          <Lock className="size-4.5" aria-hidden="true" />
        </div>

        <h1 className="mt-4 font-serif text-3xl font-normal text-[#234638] sm:text-4xl">
          My saved recipes
        </h1>

        {/* VIEW 1: CHOOSE */}
        {view === "choose" && (
          <div className="mt-2 w-full space-y-5">
            <p className="text-sm text-[#5C5248]">
              Choose how you’d like to open your recipe box.
            </p>

            <div className="space-y-3 text-left">
              <button
                type="button"
                onClick={() => switchView("sign-in")}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#D8CCBA] bg-white px-4 py-3 text-left transition-colors hover:border-[#234638]/50 hover:bg-[#FAF6EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#DCE9E2] text-[#234638]">
                    <UserCheck className="size-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-[#234638]">
                      Sign in
                    </span>
                    <span className="block text-xs text-[#5C5248]">
                      Use your username and 4-digit PIN
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-[#5C5248]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => switchView("create")}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#D8CCBA] bg-white px-4 py-3 text-left transition-colors hover:border-[#234638]/50 hover:bg-[#FAF6EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#DCE9E2] text-[#234638]">
                    <UserPlus className="size-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-[#234638]">
                      Create account
                    </span>
                    <span className="block text-xs text-[#5C5248]">
                      Pick a username and 4-digit PIN
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-[#5C5248]"
                  aria-hidden="true"
                />
              </button>

              {showAnonymousOption && (
                <button
                  type="button"
                  onClick={() => switchView("anonymous")}
                  className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#D8CCBA] bg-[#FAF6EE]/70 px-4 py-3 text-left transition-colors hover:border-[#234638]/50 hover:bg-[#F1E8DA]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F1E8DA] text-[#29231D]">
                      <UserX className="size-4" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-[#234638]">
                        Continue without an account
                      </span>
                      <span className="block text-xs text-[#5C5248]">
                        Enter without saving a username or PIN
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-[#5C5248]"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: SIGN IN */}
        {view === "sign-in" && (
          <form
            onSubmit={handleSignInSubmit}
            autoComplete="off"
            className="mt-2 w-full space-y-5 text-left"
          >
            <p className="text-center text-sm text-[#5C5248]">
              Sign in with your username and 4-digit PIN.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="signin-alias"
                className="block text-sm font-medium text-[#234638]"
              >
                Username
              </label>
              <Input
                id="signin-alias"
                name="kitchen-signin-alias"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                  setSuccessMessage(null);
                }}
                placeholder="Enter your username"
                disabled={isLoading || isWaiting}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-1p-ignore="true"
                data-lpignore="true"
                data-form-type="other"
                className="min-h-11 bg-white"
              />
            </div>

            <PinDigitField
              id="signin-pin"
              label="4-digit PIN"
              value={pin}
              active
              disabled={isLoading || isWaiting}
            />

            {displayError && (
              <p
                role="alert"
                className="text-center text-sm font-medium text-[#96392C]"
              >
                {displayError}
              </p>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl bg-[#DCE9E2]/80 px-3.5 py-3 text-xs leading-relaxed text-[#234638]"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>
            )}

            <PinKeypad
              activeValueLength={activePinValue.length}
              disabled={isLoading || isWaiting}
              onDigit={handleDigit}
              onBackspace={handleBackspace}
              onClear={handleClear}
            />

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="submit"
                size="lg"
                disabled={isLoading || isWaiting}
                className="min-h-11 w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Unlocking...</span>
                  </>
                ) : isWaiting ? (
                  <span>Wait {waitSeconds}s</span>
                ) : (
                  <span>Unlock</span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isLoading}
                onClick={() => switchView("choose")}
                className="min-h-11 w-full"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
            </div>
          </form>
        )}

        {/* VIEW 3: CREATE ACCOUNT */}
        {view === "create" && (
          <form
            onSubmit={handleCreateSubmit}
            autoComplete="off"
            className="mt-2 w-full space-y-4 text-left"
          >
            <p className="text-center text-sm text-[#5C5248]">
              Choose a username and 4-digit PIN.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="create-alias"
                className="block text-sm font-medium text-[#234638]"
              >
                Username
              </label>
              <Input
                id="create-alias"
                name="kitchen-create-alias"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                  setSuccessMessage(null);
                }}
                placeholder="Choose a username"
                disabled={isLoading || isWaiting}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-1p-ignore="true"
                data-lpignore="true"
                data-form-type="other"
                className="min-h-11 bg-white"
              />
              <p className="text-xs text-[#5C5248]">Don’t use your real name.</p>
            </div>

            <PinDigitField
              id="create-pin"
              label="4-digit PIN"
              value={pin}
              active={activePinField === "pin"}
              disabled={isLoading || isWaiting}
              onSelect={() => setActivePinField("pin")}
              showActiveBadge
            />

            <PinDigitField
              id="create-confirm-pin"
              label="Confirm 4-digit PIN"
              value={confirmPin}
              active={activePinField === "confirmPin"}
              disabled={isLoading || isWaiting}
              onSelect={() => setActivePinField("confirmPin")}
              showActiveBadge
            />

            <div className="rounded-xl border border-[#E2D8C8] bg-[#FAF6EE] px-3.5 py-2.5 text-xs text-[#5C5248]">
              A forgotten PIN can’t be recovered.
            </div>

            {displayError && (
              <p
                role="alert"
                className="text-center text-sm font-medium text-[#96392C]"
              >
                {displayError}
              </p>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl bg-[#DCE9E2]/80 px-3.5 py-3 text-xs leading-relaxed text-[#234638]"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>
            )}

            <PinKeypad
              activeValueLength={activePinValue.length}
              disabled={isLoading || isWaiting}
              onDigit={handleDigit}
              onBackspace={handleBackspace}
              onClear={handleClear}
            />

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="submit"
                size="lg"
                disabled={isLoading || isWaiting}
                className="min-h-11 w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Creating...</span>
                  </>
                ) : isWaiting ? (
                  <span>Wait {waitSeconds}s</span>
                ) : (
                  <span>Create</span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isLoading}
                onClick={() => switchView("choose")}
                className="min-h-11 w-full"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
            </div>
          </form>
        )}

        {/* VIEW 4: CONTINUE WITHOUT AN ACCOUNT */}
        {view === "anonymous" && (
          <div className="mt-2 w-full space-y-5">
            <p className="text-sm text-[#5C5248]">
              Continue without saving a username or PIN.
            </p>

            <div className="rounded-xl border border-[#E2D8C8] bg-[#FAF6EE] px-4 py-3.5 text-left text-sm leading-relaxed text-[#29231D]">
              You won’t be able to come back to what you send.
            </div>

            {displayError && (
              <p role="alert" className="text-sm font-medium text-[#96392C]">
                {displayError}
              </p>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl bg-[#DCE9E2]/80 px-3.5 py-3 text-left text-xs leading-relaxed text-[#234638]"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="button"
                size="lg"
                disabled={isLoading}
                onClick={handleAnonymousSubmit}
                className="min-h-11 w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Continuing...</span>
                  </>
                ) : (
                  <span>Continue</span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isLoading}
                onClick={() => switchView("choose")}
                className="min-h-11 w-full"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
