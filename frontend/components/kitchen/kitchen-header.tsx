import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { KitchenLogo } from "@/components/kitchen/kitchen-logo";

export function KitchenHeader() {
  return (
    <header className="border-b border-[#e9e3ef] bg-[#fbfaff]/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6525a8]"
        >
          <KitchenLogo variant="header" />
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-7">
          <Link
            href="/tila-home"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#29231D]/85 transition-colors hover:text-[#6525a8]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Tila Home</span>
          </Link>
          <Link
            href="/"
            className="hidden text-sm font-medium text-[#29231D]/85 transition-colors hover:text-[#6525a8] sm:inline-block"
          >
            Home
          </Link>
          <Link
            href="/recipes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6525a8] transition-colors hover:text-[#0f766e]"
          >
            <span>Recipes</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

