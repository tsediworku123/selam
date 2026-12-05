"use client";

import { Umbrella } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { TEAM5_TEXT, useTeam5I18n } from "@/lib/team5/i18n";

interface SupportShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Tila. support layout matching the main Tila purple + teal design system.
 * Pressing Escape or clicking Quick Exit returns immediately to "/" (recipes).
 */
export function SupportShell({ title, subtitle, children }: SupportShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, toggleLocale } = useTeam5I18n();
  const t = TEAM5_TEXT[locale];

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
    { href: "/support/services", label: t.navServices },
    { href: "/support/referral", label: t.navReferral },
    { href: "/support/referral/status", label: t.navStatus },
  ];

  return (
    <div
      className="min-h-screen text-[#251a35]"
      style={{
        background:
          "radial-gradient(ellipse at 96% 0%, rgba(15, 118, 110, 0.055), transparent 32%), linear-gradient(180deg, #fbfaff 0%, #f8f6fb 100%)",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-[#e9e3ef] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/support/services"
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#35164f]"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#6525a8] text-white shadow-xs">
                <Umbrella className="h-5 w-5" />
              </span>
              <span>
                {t.brand}
                <span className="text-[#0f766e]">.</span>
              </span>
            </Link>

            <nav className="flex items-center gap-1.5">
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href === "/support/services" &&
                    pathname?.startsWith("/support/services/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#f5effa] text-[#4b1882]"
                        : "text-[#5b6d6c] hover:bg-[#f5effa]/60 hover:text-[#35164f]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              className="rounded-lg border border-[#dccbe9] bg-[#f5effa] px-3 py-1.5 text-xs font-semibold text-[#4b1882] transition hover:bg-[#ebdef7]"
              aria-label="Switch language"
            >
              {locale === "en" ? "አማርኛ" : "English"}
            </button>

            <button
              type="button"
              onClick={() => router.replace("/")}
              className="rounded-lg border border-[#dfe9e7] bg-white px-3 py-1.5 text-xs font-semibold text-[#37504e] transition hover:border-[#c7b1dc] hover:bg-[#f5effa] hover:text-[#4b1882]"
              title="Quick Exit (Esc)"
            >
              {t.quickExit}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#35164f] sm:text-3xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#617473]">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="mb-8 rounded-xl border border-[#d7ece6] bg-[#f1faf7] px-4 py-2.5 text-xs leading-relaxed text-[#0f5e57]">
          {t.privacyNoteBefore}{" "}
          <kbd className="rounded border border-[#bfe0d6] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0f766e]">
            Esc
          </kbd>{" "}
          {t.privacyNoteAfter}
        </div>

        {children}
      </main>
    </div>
  );
}
