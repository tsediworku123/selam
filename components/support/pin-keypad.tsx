"use client";

import * as React from "react";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

export const PIN_LENGTH = 4;

const KEYPAD_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
];

interface PinSlotsProps {
  id: string;
  label: string;
  value: string;
  active: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  showActiveBadge?: boolean;
}

/**
 * Masked 4-digit PIN display with clickable focus target and visible label.
 * Uses non-password elements to avoid triggering browser password-save prompts.
 */
export function PinDigitField({
  id,
  label,
  value,
  active,
  disabled = false,
  onSelect,
  showActiveBadge = false,
}: PinSlotsProps) {
  return (
    <div className="space-y-2 text-left">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-sm font-medium text-[#234638]"
        >
          {label}
        </label>
        {showActiveBadge && active && (
          <span className="rounded-md bg-[#DCE9E2] px-2 py-0.5 text-[11px] font-semibold text-[#234638]">
            Active
          </span>
        )}
      </div>

      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={onSelect}
        aria-label={`${label}: ${value.length} of ${PIN_LENGTH} digits entered${
          active ? ", active field" : ""
        }`}
        aria-pressed={active}
        className={cn(
          "flex min-h-13 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
          active
            ? "border-[#234638] bg-[#FAF6EE] ring-2 ring-[#234638]/15"
            : "border-[#D8CCBA] bg-[#FAF6EE]/50 hover:border-[#234638]/50"
        )}
      >
        <div className="grid w-full grid-cols-4 gap-2">
          {Array.from({ length: PIN_LENGTH }).map((_, index) => {
            const filled = index < value.length;
            const currentSlot = active && index === value.length;
            return (
              <span
                key={index}
                aria-hidden="true"
                className={cn(
                  "flex h-11 items-center justify-center rounded-lg border bg-white text-xl font-semibold text-[#234638] transition-colors",
                  currentSlot
                    ? "border-[#234638] ring-1 ring-[#234638]/20"
                    : "border-[#E2D8C8]"
                )}
              >
                {filled ? "•" : ""}
              </span>
            );
          })}
        </div>
      </button>
    </div>
  );
}

interface PinKeypadProps {
  activeValueLength: number;
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}

export function PinKeypad({
  activeValueLength,
  disabled = false,
  onDigit,
  onBackspace,
  onClear,
}: PinKeypadProps) {
  return (
    <div
      className="grid w-full grid-cols-3 gap-2.5"
      role="group"
      aria-label="Numeric PIN keypad"
    >
      {KEYPAD_ROWS.flat().map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled || activeValueLength >= PIN_LENGTH}
          onClick={() => onDigit(digit)}
          className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-[#D8CCBA] bg-white text-base font-medium text-[#234638] transition-colors hover:bg-[#F1E8DA]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {digit}
        </button>
      ))}

      <button
        type="button"
        disabled={disabled || activeValueLength === 0}
        onClick={onClear}
        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl text-sm font-medium text-[#234638] transition-colors hover:bg-[#F1E8DA]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Clear
      </button>

      <button
        type="button"
        disabled={disabled || activeValueLength >= PIN_LENGTH}
        onClick={() => onDigit("0")}
        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-[#D8CCBA] bg-white text-base font-medium text-[#234638] transition-colors hover:bg-[#F1E8DA]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        0
      </button>

      <button
        type="button"
        aria-label="Delete last digit"
        disabled={disabled || activeValueLength === 0}
        onClick={onBackspace}
        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl text-[#234638] transition-colors hover:bg-[#F1E8DA]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Delete className="size-4.5" aria-hidden="true" />
      </button>
    </div>
  );
}
