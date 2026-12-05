"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

interface SupportShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Clean, calm MULU support layout with a subtle plum/purple accent.
 * Pressing Escape or clicking Quick Exit returns immediately to "/" (recipes)
 * without deleting any server-side records.
 */
export function SupportShell({ title, subtitle, children }: SupportShellProps) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        router.replace("/");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  const navItems = [
    { href: "/support/services", label: "Services" },
    { href: "/support/referral", label: "Request referral" },
    { href: "/support/referral/status", label: "Check status" },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/support/services"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-stone-900"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-purple-700" />
              <span>Mulu Support</span>
            </Link>

            <nav className="flex items-center gap-5">
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href === "/support/services" &&
                    pathname?.startsWith("/support/services/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`border-b-2 py-1 text-sm transition ${
                      active
                        ? "border-purple-700 font-medium text-purple-900"
                        : "border-transparent text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => router.replace("/")}
            className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-900"
            title="Quick Exit (Esc)"
          >
            Quick exit (Esc)
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-600">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="mb-8 border-l-2 border-purple-700 bg-purple-50/70 px-4 py-2.5 text-xs leading-relaxed text-stone-700">
          No GPS or device location is used. Nothing is saved on your phone or
          browser. Press <kbd className="rounded border border-stone-300 bg-white px-1 py-0.5 font-mono text-[11px]">Esc</kbd> anytime to return to recipes.
        </div>

        {children}
      </main>
    </div>
  );
}
