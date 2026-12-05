'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { KitchenLogo } from '@/components/kitchen/kitchen-logo';
import { PinPad } from '@/components/support/pin-pad';

function SupportAuthContent() {
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get('next') || '/support/report/registered';
  const safeNext =
    nextRaw.startsWith('/support') || nextRaw.startsWith('/dashboard')
      ? nextRaw
      : '/support/report/registered';

  return (
    <div className="w-full max-w-md space-y-4">
      <PinPad
        redirectTo={safeNext}
        showAnonymousOption={false}
        initialView="choose"
      />
      <div className="text-center">
        <Link
          href="/support/report/anonymous"
          className="text-xs font-medium text-[#234638] underline-offset-4 hover:underline"
        >
          Or report anonymously without an account →
        </Link>
      </div>
    </div>
  );
}

export default function SupportAuthPage() {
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
            href="/support/report"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#29231D] transition-colors hover:text-[#234638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234638]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to reporting options</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <PinPad
              redirectTo="/support/report/registered"
              showAnonymousOption={false}
            />
          }
        >
          <SupportAuthContent />
        </Suspense>
      </main>
    </div>
  );
}
