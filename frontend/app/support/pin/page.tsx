import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { KitchenLogo } from "@/components/kitchen/kitchen-logo";
import { PinPad } from "@/components/support/pin-pad";
import { hasSupportAccess } from "@/lib/support/access";

async function PinGateContent() {
  const alreadyUnlocked = await hasSupportAccess();
  if (alreadyUnlocked) {
    redirect("/support");
  }

  return <PinPad />;
}

export default function SupportPinPage() {
  return (
    <div className="kitchen-theme flex min-h-screen flex-col">
      <header className="border-b border-[#E2D8C8] bg-[#FAF6EE]/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638]"
          >
            <KitchenLogo variant="header" />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#29231D] transition-colors hover:text-[#234638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Suspense fallback={<PinPad />}>
          <PinGateContent />
        </Suspense>
      </main>
    </div>
  );
}
