import { cn } from "@/lib/utils";

interface KitchenLogoProps {
  variant?: "header" | "footer";
  className?: string;
}

export function KitchenLogo({
  variant = "header",
  className,
}: KitchenLogoProps) {
  const isFooter = variant === "footer";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg",
          isFooter
            ? "bg-[#fbfaff] text-[#6525a8]"
            : "bg-[#6525a8] text-[#fbfaff]"
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4.5"
        >
          <path d="M9 5.5c0-1 .7-1.7.7-2.5" />
          <path d="M13 5.5c0-1 .7-1.7.7-2.5" />
          <path d="M4 11h16" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <path d="M8.5 18h7" />
        </svg>
      </span>
      <span
        className={cn(
          "font-serif text-lg font-medium tracking-tight sm:text-xl",
          isFooter ? "text-[#fbfaff]" : "text-[#6525a8]"
        )}
      >
        Enat’s Kitchen
      </span>
    </span>
  );
}

