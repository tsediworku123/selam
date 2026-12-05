"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Bell,
  FileText,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Umbrella,
} from "lucide-react";
import { LanguageToggle } from "@/components/hew/LanguageToggle";
import { useLanguage } from "@/lib/hew/i18n";
import {
  fetchNotifications,
  getResponderSession,
  signOutResponder,
} from "@/lib/hew/store";
import type { ResponderSession } from "@/lib/types/hew";

interface HewShellProps {
  children: (session: ResponderSession) => React.ReactNode;
}

function HewShellInner({ children }: HewShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [session, setSession] = useState<ResponderSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = [
    { href: "/hew-dashboard", label: t.nav.overview, icon: LayoutDashboard },
    { href: "/hew-dashboard/alerts", label: t.nav.alerts, icon: ShieldAlert },
    { href: "/hew-dashboard/reports", label: t.nav.reports, icon: Inbox },
    { href: "/hew-dashboard/cases", label: t.nav.cases, icon: FileText },
    {
      href: "/hew-dashboard/notifications",
      label: t.nav.notifications,
      icon: Bell,
    },
  ];

  useEffect(() => {
    let active = true;
    (async () => {
      const s = await getResponderSession();
      if (!active) return;
      if (!s) {
        router.replace("/hew-dashboard/login");
        return;
      }
      setSession(s);
      const notifs = await fetchNotifications(s.mode, s.organization.id);
      if (active) {
        setUnreadCount(notifs.filter((n) => !n.is_read).length);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router, pathname]);

  async function handleSignOut() {
    await signOutResponder();
    router.replace("/hew-dashboard/login");
  }

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        {t.common.verifying}
      </div>
    );
  }

  return (
    <div
      className="min-h-screen text-[#251a35]"
      style={{
        background:
          "radial-gradient(ellipse at 96% 0%, rgba(15, 118, 110, 0.055), transparent 32%), linear-gradient(180deg, #fbfaff 0%, #f8f6fb 100%)",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-[#e9e3ef] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-800 text-white">
              <Umbrella className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  {t.brandName}
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-sm font-semibold text-slate-700">
                  {t.dashboardTitle}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                  title="Realtime listener active"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  {session.mode === "supabase" ? t.live : t.demoLive}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {session.organization.name} · {session.member.full_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <Link
              href="/hew-dashboard/notifications"
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label={t.nav.notifications}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.signOut}
            </button>
          </div>
        </div>

        <div className="border-t border-amber-100 bg-amber-50/80 px-4 py-1.5 text-center text-xs text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            {t.safetyBanner}
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          <nav className="flex flex-row gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/hew-dashboard"
                  ? pathname === "/hew-dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#6525a8] text-white shadow-xs"
                      : "text-slate-600 hover:bg-[#f5effa] hover:text-[#35164f]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.href === "/hew-dashboard/notifications" &&
                    unreadCount > 0 && (
                      <span
                        className={`ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {unreadCount}
                      </span>
                    )}
                </Link>
              );
            })}

            <div className="hidden border-t border-slate-200 pt-2 lg:block" />
            <Link
              href="/support/services"
              className="inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-purple-800 transition hover:bg-purple-50"
            >
              <HeartHandshake className="h-4 w-4" />
              <span>Support Directory</span>
            </Link>
          </nav>
        </aside>

        <main className="min-w-0">{children(session)}</main>
      </div>
    </div>
  );
}

export function HewShell({ children }: HewShellProps) {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
          {t.common.loadingDashboard}
        </div>
      }
    >
      <HewShellInner>{children}</HewShellInner>
    </Suspense>
  );
}
