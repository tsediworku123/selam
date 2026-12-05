import { Suspense } from "react";
import { AlertTriangle, FileText, Heart, MapPin, Search } from "lucide-react";
import { QuickExitButton } from "@/components/support/quick-exit-button";
import { SupportOptionCard } from "@/components/support/support-option-card";
import { requireSupportAccess } from "@/lib/support/access";

async function ProtectedSupportOptions() {
  await requireSupportAccess();

  return (
    <div className="space-y-8">
      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C5248]">
          Support options
        </p>
        <h1 className="font-serif text-4xl font-normal leading-tight text-[#234638] sm:text-5xl">
          What do you need right now?
        </h1>
        <p className="text-sm text-[#5C5248] sm:text-base">
          Choose an option when you’re ready.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SupportOptionCard
            href="/flash-sos"
            title="Emergency Help"
            description="See what to do if you need urgent assistance."
            Icon={AlertTriangle}
            prominent
          />
        </div>

        <SupportOptionCard
          href="/support/report"
          title="Report"
          description="Explore how to share what happened."
          Icon={FileText}
        />

        <SupportOptionCard
          href="/support/services"
          title="Find Services"
          description="Explore local and confidential resources."
          Icon={MapPin}
        />

        <div className="sm:col-span-2">
          <SupportOptionCard
            href="/support/track"
            title="Track Report"
            description="Find out how to check a report’s status."
            Icon={Search}
          />
        </div>
      </div>

      <div className="rounded-xl bg-[#DCE9E2]/70 px-4 py-3 text-xs leading-relaxed text-[#234638] sm:text-sm">
        Quick exit returns immediately to the recipes page. It does not clear
        browsing history.
      </div>
    </div>
  );
}

export default function SupportPage() {
  return (
    <div className="kitchen-theme flex min-h-screen flex-col">
      <header className="border-b border-[#E2D8C8] bg-[#FAF6EE]/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 text-base font-semibold text-[#234638]">
            <Heart className="size-4.5" aria-hidden="true" />
            <span>Support</span>
          </div>

          <QuickExitButton />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
        <Suspense
          fallback={
            <p className="text-sm text-[#5C5248]">Checking access...</p>
          }
        >
          <ProtectedSupportOptions />
        </Suspense>
      </main>
    </div>
  );
}
