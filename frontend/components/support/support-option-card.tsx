import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface SupportOptionCardProps {
  href: string;
  title: string;
  description: string;
  Icon: LucideIcon;
  prominent?: boolean;
}

export function SupportOptionCard({
  href,
  title,
  description,
  Icon,
  prominent = false,
}: SupportOptionCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center justify-between gap-4 rounded-2xl border p-5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638] sm:p-6",
        prominent
          ? "border-[#96392C]/65 bg-[#FDF7F5] shadow-xs ring-1 ring-[#96392C]/15 hover:border-[#96392C] hover:bg-[#FAF0ED]"
          : "border-[#E2D8C8] bg-white hover:border-[#234638]/40 hover:bg-[#FAF6EE]/60"
      )}
    >
      <div className="flex items-start gap-4">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            prominent
              ? "bg-[#96392C] text-[#FAF6EE]"
              : "bg-[#DCE9E2] text-[#234638]"
          )}
        >
          <Icon className="size-4.5" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#234638]">
              {title}
            </h2>
            {prominent && (
              <span className="rounded-md bg-[#96392C]/12 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#96392C]">
                Urgent
              </span>
            )}
          </div>
          <p className="text-sm leading-relaxed text-[#5C5248]">
            {description}
          </p>
        </div>
      </div>

      <ArrowRight
        className={cn(
          "size-4 shrink-0 transition-transform group-hover:translate-x-0.5",
          prominent ? "text-[#96392C]" : "text-[#5C5248]"
        )}
        aria-hidden="true"
      />
    </Link>
  );
}
