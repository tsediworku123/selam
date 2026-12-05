"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { HewShell } from "@/components/hew/HewShell";
import { PriorityBadge } from "@/components/hew/StatusBadges";
import { useLanguage } from "@/lib/hew/i18n";
import {
  fetchNotifications,
  formatRelativeTime,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/hew/store";
import type { ResponderNotification, ResponderSession } from "@/lib/types/hew";

function NotificationsContent({ session }: { session: ResponderSession }) {
  const { t } = useLanguage();
  const [notifications, setNotifications] = useState<ResponderNotification[]>(
    []
  );

  useEffect(() => {
    let active = true;
    fetchNotifications(session.mode, session.organization.id).then((data) => {
      if (active) setNotifications(data);
    });
    return () => {
      active = false;
    };
  }, [session.mode, session.organization.id]);

  async function handleMarkRead(id: string) {
    const updated = await markNotificationRead(session.mode, id);
    setNotifications(updated);
  }

  async function handleMarkAllRead() {
    const updated = await markAllNotificationsRead(
      session.mode,
      session.organization.id
    );
    setNotifications(updated);
  }

  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {t.notificationsPage.title}
          </h1>
          <p className="text-sm text-slate-500">
            {t.notificationsPage.subtitle}
          </p>
        </div>

        {unread > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            {t.notificationsPage.markAllRead}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {t.notificationsPage.empty}
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 transition ${
                n.is_read
                  ? "border-slate-200 bg-white"
                  : "border-emerald-200 bg-emerald-50/40"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell
                    className={`h-4 w-4 ${
                      n.is_read ? "text-slate-400" : "text-emerald-700"
                    }`}
                  />
                  <span className="text-sm font-semibold text-slate-900">
                    {n.title}
                  </span>
                  <PriorityBadge priority={n.priority} />
                </div>
                <span className="text-xs text-slate-500">
                  {formatRelativeTime(n.created_at)}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-700">{n.message}</p>

              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="mt-3 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  {t.notificationsPage.markRead}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HewNotificationsPage() {
  return (
    <HewShell>
      {(session) => <NotificationsContent session={session} />}
    </HewShell>
  );
}
