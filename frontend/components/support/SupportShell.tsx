'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  FolderLock,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Umbrella,
  Unlock,
  UserCog,
} from 'lucide-react';
import { useSupportStore } from '@/lib/support/store';

type ShellMode = 'anonymous' | 'registered';

const ANON_NAV_ITEMS = [
  {
    href: '/support',
    label: 'Support Home',
    match: '^/support$',
    Icon: Home,
  },
  {
    href: '/support/report/anonymous',
    label: 'Anonymous Report',
    match: '^/support/report/anonymous',
    Icon: ShieldCheck,
  },
  {
    href: '/support/vault',
    label: 'Private Vault',
    match: '^/support/vault',
    Icon: FolderLock,
  },
  {
    href: '/support/track',
    label: 'Track Status',
    match: '^/support/track',
    Icon: Search,
  },
];

const ENTRY_NAV_ITEMS = [
  {
    href: '/support',
    label: 'Support Home',
    match: '^/support$',
    Icon: Home,
  },
  {
    href: '/support/report',
    label: 'Reporting Entry',
    match: '^/support/report$',
    Icon: FileText,
  },
  {
    href: '/support/report/anonymous',
    label: 'Anonymous Report',
    match: '^/support/report/anonymous',
    Icon: ShieldCheck,
  },
  {
    href: '/support/vault',
    label: 'Private Vault',
    match: '^/support/vault',
    Icon: FolderLock,
  },
  {
    href: '/support/track',
    label: 'Track Status',
    match: '^/support/track',
    Icon: Search,
  },
];

const REGISTERED_NAV_ITEMS = [
  {
    href: '/support',
    label: 'Support Home',
    match: '^/support$',
    Icon: Home,
  },
  {
    href: '/dashboard/reports',
    label: 'My Dashboard',
    match: '^/dashboard/reports',
    Icon: LayoutDashboard,
  },
  {
    href: '/support/report/registered',
    label: 'Registered Report',
    match: '^/support/report/registered',
    Icon: FileText,
  },
  {
    href: '/dashboard/profile',
    label: 'My Profile & PIN',
    match: '^/dashboard/profile',
    Icon: UserCog,
  },
  {
    href: '/support/report/anonymous',
    label: 'Anonymous Report',
    match: '^/support/report/anonymous',
    Icon: ShieldCheck,
  },
  {
    href: '/support/vault',
    label: 'Private Vault',
    match: '^/support/vault',
    Icon: FolderLock,
  },
  {
    href: '/support/track',
    label: 'Track Status',
    match: '^/support/track',
    Icon: Search,
  },
];

export default function SupportShell({
  title,
  subtitle,
  mode,
  children,
}: {
  title: string;
  subtitle?: string;
  mode?: ShellMode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { vaultSession, lockVaultInMemory, quickExit } = useSupportStore();
  const lastEscRef = useRef<number>(0);
  const [detectedMode, setDetectedMode] = useState<ShellMode | null>(null);

  useEffect(() => {
    if (mode) return;
    let active = true;

    fetch('/api/auth/session-mode', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { mode?: ShellMode | null }) => {
        if (active && (data.mode === 'anonymous' || data.mode === 'registered')) {
          setDetectedMode(data.mode);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [mode]);

  const effectiveMode = mode ?? detectedMode;
  const navItems =
    effectiveMode === 'anonymous'
      ? ANON_NAV_ITEMS
      : effectiveMode === 'registered'
        ? REGISTERED_NAV_ITEMS
        : ENTRY_NAV_ITEMS;

  // Double-tap Escape anywhere to jump straight to /recipes
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscRef.current < 900) {
        e.preventDefault();
        quickExit();
      } else {
        lastEscRef.current = now;
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickExit]);

  return (
    <div
      className="flex min-h-screen w-full flex-col text-[#251a35] lg:flex-row"
      style={{
        background:
          'radial-gradient(ellipse at 96% 0%, rgba(15, 118, 110, 0.055), transparent 32%), linear-gradient(180deg, #fbfaff 0%, #f8f6fb 100%)',
      }}
    >
      {/* Left Dashboard Sidebar */}
      <aside className="sticky top-0 z-20 flex flex-col justify-between border-b border-[#e9e3ef] bg-white px-4 py-3.5 lg:static lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-5 lg:py-6">
        <div>
          <div className="flex items-center justify-between gap-3 lg:block">
            <Link href="/support" className="group flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#6525a8] text-white shadow-xs transition group-hover:bg-[#4b1882]">
                <Umbrella className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold tracking-tight text-[#35164f]">
                  Tila<span className="text-[#0f766e]">.</span> Support
                </p>
                <p className="text-[11px] font-medium text-[#617473]">
                  {effectiveMode === 'anonymous'
                    ? 'Anonymous session'
                    : 'Private · PIN protected'}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={quickExit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#96392C] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#7d2e23] lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick Exit</span>
            </button>
          </div>

          <nav
            aria-label="Workspace navigation"
            className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:mt-7 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
          >
            {navItems.map((item) => {
              const active = new RegExp(item.match).test(pathname);
              const NavIcon = item.Icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#6525a8] text-white shadow-xs'
                      : 'text-[#5b6d6c] hover:bg-[#f5effa] hover:text-[#35164f]'
                  }`}
                >
                  <NavIcon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-white' : 'text-[#8c62b3]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/support/services"
              className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium text-[#0f766e] transition hover:bg-[#f1faf7]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0f766e]" aria-hidden="true" />
              <span>Service Finder</span>
            </Link>
          </nav>
        </div>

        <div className="mt-6 hidden rounded-xl border border-[#d7ece6] bg-[#f1faf7] p-4 lg:block">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0f766e]">
            <span className="h-2 w-2 rounded-full bg-[#0f766e]" />
            Quick Exit Active
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Click <strong>Quick Exit</strong> or press{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] text-slate-700">
              Esc
            </kbd>{' '}
            twice to clear session state and return straight to{' '}
            <span className="font-medium text-slate-800">/recipes</span>.
          </p>
        </div>
      </aside>

      {/* Main Content Area (Full Width) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 lg:px-8">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                {effectiveMode === 'anonymous'
                  ? 'Anonymous Mode · No Account'
                  : 'Secure & Confidential'}
              </span>
              {vaultSession ? (
                <button
                  type="button"
                  onClick={lockVaultInMemory}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200 transition hover:bg-teal-100"
                  title="Clear vault session from memory"
                >
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>Vault Unlocked · Lock Now</span>
                </button>
              ) : (
                <Link
                  href="/support/vault/access"
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-200/70"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Vault Locked · Unlock</span>
                </Link>
              )}
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
            )}
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            <button
              type="button"
              onClick={quickExit}
              className="inline-flex items-center gap-2 rounded-xl bg-[#96392C] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#7d2e23] active:scale-[0.99]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Quick Exit to Recipes</span>
              <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium">
                Esc×2
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
