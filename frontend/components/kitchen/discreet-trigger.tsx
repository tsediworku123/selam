"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

const LONG_PRESS_MS = 700;

/**
 * Subtle footer mark that opens the PIN screen only after a deliberate
 * long press (mouse/touch) or keyboard hold / Shift+Enter alternative.
 */
export function DiscreetTrigger({ className }: { className?: string }) {
  const router = useRouter();
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = React.useState(false);

  const clearPress = React.useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  }, []);

  const startPress = React.useCallback(() => {
    if (timerRef.current !== null) return;
    setHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      router.push("/support/pin");
    }, LONG_PRESS_MS);
  }, [router]);

  React.useEffect(() => clearPress, [clearPress]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" && event.shiftKey) {
      event.preventDefault();
      clearPress();
      router.push("/support/pin");
      return;
    }

    if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
      event.preventDefault();
      startPress();
    }
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      clearPress();
    }
  };

  return (
    <button
      type="button"
      aria-label="Additional kitchen options (press and hold, or press Shift+Enter)"
      aria-keyshortcuts="Shift+Enter"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startPress();
      }}
      onPointerUp={clearPress}
      onPointerLeave={clearPress}
      onPointerCancel={clearPress}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={clearPress}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "inline-flex size-8 select-none items-center justify-center rounded-full text-[#fbfaff]/65 transition-all hover:text-[#fbfaff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fbfaff]/60",
        holding && "scale-90 text-[#fbfaff]",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
        aria-hidden="true"
      >
        <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9Z" />
      </svg>
    </button>
  );
}

