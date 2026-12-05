'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSupportStore } from '@/lib/support/store';

const NAV_ITEMS = [
  { href: '/support/report', label: 'Overview', match: '^/support/report$' },
  { href: '/support/report/category', label: 'Report Incident', match: '^/support/report/' },
  { href: '/support/vault', label: 'Private Vault', match: '^/support/vault' },
  { href: '/support/track', label: 'Track Status', match: '^/support/track' },
];

export default function SupportShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { vaultSession, lockVaultInMemory, quickExit } = useSupportStore();

  return (
    <div className="min-h-screen bg-[#f6f4fc] text-[#1e1433] [background-image:radial-gradient(circle_at_12%_10%,rgba(91,50,163,0.08),transparent_42%),radial-gradient(circle_at_88%_88%,rgba(20,184,166,0.09),transparent_45%)]">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        <aside className="border-b border-[#e5ddf8] bg-white/90 px-4 py-4 backdrop-blur lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-5 lg:py-7">
          <div className="flex items-center justify-between lg:block">
            <Link href="/" className="flex items-center gap-3">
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
              <div>
                <p className="text-sm font-semibold tracking-tight text-[#1e1433]">
                  Private Workspace
                </p>
                <p className="text-xs text-[#695f80]">Session-only memory</p>
              </div>
            </Link>

            <button
              type="button"
              onClick={quickExit}
              className="rounded-full bg-[#24183b] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#140c24] lg:hidden"
            >
              Quick Exit
            </button>
          </div>

          <nav
            aria-label="Workspace navigation"
            className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:mt-8 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = new RegExp(item.match).test(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#4c2889] text-white shadow-sm shadow-[#4c2889]/20'
                      : 'text-[#544a6b] hover:bg-[#f1ecfc] hover:text-[#331a61]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 hidden rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4 lg:block">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0f766e]">
              <span className="h-2 w-2 rounded-full bg-[#14b8a6]" />
              Discreet Device Notice
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#2d5753]">
              No browser storage or cookies are used here. Quick Exit leaves this
              screen immediately, but it cannot erase OS camera gallery files,
              browser history, or network logs on shared devices.
            </p>
          </div>
        </aside>

        <div className="flex flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ddf8] bg-white/80 px-5 py-4 backdrop-blur lg:px-8">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efeafd] px-3 py-1 text-xs font-medium text-[#4c2889]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]" />
                  Secure &amp; Confidential
                </span>
                {vaultSession ? (
                  <button
                    type="button"
                    onClick={lockVaultInMemory}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f7f4] px-3 py-1 text-xs font-medium text-[#0f766e] transition hover:bg-[#d3f2ec]"
                    title="Clear vault session from memory"
                  >
                    Vault Unlocked · Lock Now
                  </button>
                ) : (
                  <Link
                    href="/support/vault/access"
                    className="inline-flex items-center rounded-full bg-[#f5f2fc] px-3 py-1 text-xs font-medium text-[#5d5375] hover:bg-[#ece6fa]"
                  >
                    Vault Locked · Unlock / Create
                  </Link>
                )}
              </div>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-[#1e1433] sm:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-sm text-[#5d5375]">{subtitle}</p>
              )}
            </div>

            <div className="hidden items-center gap-2.5 lg:flex">
              <button
                type="button"
                onClick={quickExit}
                className="rounded-full bg-[#24183b] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#120b21]"
              >
                Quick Exit
              </button>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-5xl">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
