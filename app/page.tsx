'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSupportStore } from '@/lib/support/store';

export default function HomePage() {
  const router = useRouter();
  const { resetReportDraft, quickExit } = useSupportStore();

  function openReportPage() {
    resetReportDraft();
    router.push('/support/report/category');
  }

  return (
    <div className="min-h-screen bg-[#f6f4fc] text-[#1e1433] [background-image:radial-gradient(circle_at_10%_8%,rgba(91,50,163,0.10),transparent_42%),radial-gradient(circle_at_90%_85%,rgba(20,184,166,0.10),transparent_44%)]">
      <header className="sticky top-0 z-40 border-b border-[#e5ddf8] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#efeafd] text-[#4c2889] ring-1 ring-[#ddd2fb]">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3z" />
                <path d="M9.5 11.5a2.5 2.5 0 0 1 2.5-2.5c.9 0 1.7.5 2 1.2.3-.7 1.1-1.2 2-1.2a2.5 2.5 0 0 1 0 5c-1 1.2-2.8 2.6-4 3.5-1.2-.9-3-2.3-4-3.5" />
              </svg>
            </span>
            <span className="text-base font-bold tracking-tight text-[#1e1433]">
              SafeSpace
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#544a6b] md:flex"
          >
            <Link
              href="/support/report/category"
              className="transition hover:text-[#4c2889]"
            >
              Report Incident
            </Link>
            <Link
              href="/support/vault"
              className="transition hover:text-[#4c2889]"
            >
              Private Vault
            </Link>
            <Link
              href="/support/track"
              className="transition hover:text-[#4c2889]"
            >
              Track Status
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={quickExit}
              className="rounded-full border border-[#dcd0fb] bg-white px-4 py-2 text-xs font-semibold text-[#24183b] transition hover:bg-[#f4f0fd]"
            >
              Quick Exit
            </button>
            <button
              type="button"
              onClick={openReportPage}
              className="rounded-full bg-[#4c2889] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
            >
              Report Incident
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-5 py-10 sm:py-14">
        <section className="grid items-center gap-8 rounded-3xl border border-[#e3daf6] bg-white/95 p-7 shadow-sm sm:p-10 lg:grid-cols-[1.2fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e6f7f4] px-3.5 py-1 text-xs font-semibold text-[#0f766e]">
              <span className="h-2 w-2 rounded-full bg-[#14b8a6]" />
              Private Evidence Vault &amp; Confidential Reporting
            </span>

            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-[#1e1433] sm:text-5xl">
              You are
              <br />
              <span className="text-[#4c2889]">not alone.</span>
            </h1>

            <p className="mt-3 text-lg font-medium text-[#3d2d5c]">
              Report. Preserve evidence. Move at your own pace.
            </p>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5d5375]">
              Save photos, videos, audio, or documents in a private vault
              without submitting a report, or submit a confidential report on
              one simple page whenever you choose.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={openReportPage}
                className="rounded-full bg-[#4c2889] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
              >
                Report Incident
              </button>
              <Link
                href="/support/vault"
                className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-6 py-3 text-sm font-semibold text-[#4c2889] transition hover:bg-[#ebe3fc]"
              >
                Private Vault
              </Link>
              <Link
                href="/support/track"
                className="rounded-full border border-[#bceae3] bg-[#eaf8f6] px-5 py-3 text-sm font-semibold text-[#0f766e] transition hover:bg-[#d9f3ef]"
              >
                Track Status
              </Link>
            </div>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#efeafd] via-[#f7f5fc] to-[#dff4f0] p-6 ring-1 ring-[#e3daf6]">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#4c2889] text-white shadow-sm">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#1e1433]">
                  You&apos;re safe here.
                </p>
                <p className="text-xs text-[#5d5375]">
                  Memory-only browser session · No tracking cookies
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="rounded-2xl bg-white/90 px-4 py-3 text-xs text-[#3d2d5c] shadow-xs">
                <strong className="text-[#4c2889]">Private Vault:</strong>{' '}
                Capture and keep evidence privately without submitting a report.
              </div>
              <div className="rounded-2xl bg-white/90 px-4 py-3 text-xs text-[#3d2d5c] shadow-xs">
                <strong className="text-[#0f766e]">One-Page Report:</strong>{' '}
                Submit with new evidence, saved vault items, or no evidence.
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <button
            type="button"
            onClick={openReportPage}
            className="group rounded-3xl border border-[#dcd0fb] bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#4c2889]"
          >
            <h2 className="text-lg font-bold text-[#1e1433]">
              Report an Incident
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5d5375]">
              Everything on one normal page: select a category, adjust the
              suggested details, optionally attach or capture evidence, and
              submit or save to your vault.
            </p>
            <span className="mt-4 inline-block text-xs font-semibold text-[#4c2889] group-hover:underline">
              Open Report Page →
            </span>
          </button>

          <Link
            href="/support/vault"
            className="group rounded-3xl border border-[#bceae3] bg-[#eaf8f6] p-6 transition hover:-translate-y-0.5 hover:border-[#0f766e]"
          >
            <h2 className="text-lg font-bold text-[#1e1433]">
              Private Evidence Vault
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#2d5753]">
              Preserve photos, videos, audio recordings, or documents safely in
              private cloud storage without submitting a formal report.
            </p>
            <span className="mt-4 inline-block text-xs font-semibold text-[#0f766e] group-hover:underline">
              Open Private Vault →
            </span>
          </Link>
        </section>

        <section className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-xs">
          <h2 className="text-sm font-bold text-[#1e1433]">
            Privacy &amp; Device Safety Limitations
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5d5375]">
            This app stores zero data in browser storage, cookies, or automatic
            location APIs. Quick Exit clears in-memory state immediately, though
            it cannot erase browser history, OS photo gallery files, or network
            logs on shared devices.
          </p>
        </section>
      </main>
    </div>
  );
}
