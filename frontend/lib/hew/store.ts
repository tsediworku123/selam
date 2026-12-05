"use client";

import { createClient } from "@/lib/supabase/client";
import {
  DEMO_MEMBERS,
  DEMO_ORGANIZATION,
  SEED_ACTIVITY_LOGS,
  SEED_ALERTS,
  SEED_CASES,
  SEED_NOTIFICATIONS,
  SEED_REPORTS,
  SEED_SERVICES,
} from "@/lib/hew/seed";
import type {
  AlertChannel,
  AlertPriority,
  AlertRecord,
  AlertStatus,
  CaseActivityLog,
  CaseAssignment,
  ConsentedReport,
  OrganizationMember,
  ResponderNotification,
  ResponderSession,
  SupportService,
} from "@/lib/types/hew";

const STORAGE_KEYS = {
  session: "mulu_hew_session_v1",
  alerts: "mulu_hew_demo_alerts_v1",
  reports: "mulu_hew_demo_reports_v1",
  cases: "mulu_hew_demo_cases_v1",
  logs: "mulu_hew_demo_logs_v1",
  notifications: "mulu_hew_demo_notifications_v1",
} as const;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      !url.includes("your-project-id") &&
      !key.includes("your-supabase-anon-key")
  );
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

// ---------------------------------------------------------------------------
// Authentication / Responder Session
// ---------------------------------------------------------------------------
export async function getResponderSession(): Promise<ResponderSession | null> {
  if (typeof window === "undefined") return null;

  // Check demo session first
  const raw = window.localStorage.getItem(STORAGE_KEYS.session);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ResponderSession;
      if (parsed?.mode === "demo") return parsed;
    } catch {
      // Ignore malformed session
    }
  }

  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: member } = await supabase
      .from("organization_members")
      .select("*, organizations(*)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (member && member.organizations) {
      return {
        mode: "supabase",
        member: {
          id: member.id,
          organization_id: member.organization_id,
          user_id: member.user_id,
          full_name: member.full_name,
          email: member.email,
          role: member.role,
          is_active: member.is_active,
        },
        organization: member.organizations,
      };
    }

    // Authenticated Supabase user without an org row yet -> bind to demo org in Supabase mode
    return {
      mode: "supabase",
      member: {
        id: user.id,
        organization_id: DEMO_ORGANIZATION.id,
        user_id: user.id,
        full_name: user.email?.split("@")[0] ?? "Authorized Responder",
        email: user.email ?? "responder@mulu.org",
        role: "hew_responder",
        is_active: true,
      },
      organization: DEMO_ORGANIZATION,
    };
  } catch {
    return null;
  }
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ session: ResponderSession | null; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return {
      session: null,
      error:
        "Supabase environment variables are not configured yet. Use Demo Responder Sign-In or add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { session: null, error: error.message };

  const session = await getResponderSession();
  return { session, error: null };
}

export function signInDemo(memberIndex = 0): ResponderSession {
  const member = DEMO_MEMBERS[memberIndex] ?? DEMO_MEMBERS[0];
  const session: ResponderSession = {
    mode: "demo",
    member,
    organization: DEMO_ORGANIZATION,
  };
  writeLocal(STORAGE_KEYS.session, session);
  return session;
}

export async function signOutResponder(): Promise<void> {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEYS.session);
  }
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore signout errors
    }
  }
}

// ---------------------------------------------------------------------------
// Alerts + Supabase Realtime
// ---------------------------------------------------------------------------
export async function fetchAlerts(
  mode: "supabase" | "demo",
  orgId: string
): Promise<AlertRecord[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("alerts")
        .select("*")
        .or(`shared_with_org_id.is.null,shared_with_org_id.eq.${orgId}`)
        .order("created_at", { ascending: false });
      if (!error && data) return data as AlertRecord[];
    } catch {
      // Fallback to demo data if table isn't migrated yet
    }
  }
  return readLocal<AlertRecord[]>(STORAGE_KEYS.alerts, SEED_ALERTS);
}

export async function updateAlertStatus(
  mode: "supabase" | "demo",
  alertId: string,
  status: AlertStatus
): Promise<AlertRecord[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      await supabase
        .from("alerts")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", alertId);
    } catch {
      // Continue to local update fallback
    }
  }

  const alerts = readLocal<AlertRecord[]>(STORAGE_KEYS.alerts, SEED_ALERTS);
  const updated = alerts.map((a) =>
    a.id === alertId
      ? { ...a, status, updated_at: new Date().toISOString() }
      : a
  );
  writeLocal(STORAGE_KEYS.alerts, updated);
  return updated;
}

export async function simulateIncomingAlert(
  mode: "supabase" | "demo",
  orgId: string,
  overrides?: Partial<{
    channel: AlertChannel;
    priority: AlertPriority;
    need_type: string;
    region: string;
    kebele: string;
  }>
): Promise<AlertRecord> {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-0000-4000-8000-000000000000`;
  const anon_ref = `MLU-${id.substring(0, 4).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const newAlert: AlertRecord = {
    id,
    anon_ref,
    channel: overrides?.channel ?? (Math.random() > 0.5 ? "ussd" : "web"),
    priority: overrides?.priority ?? "urgent",
    need_type:
      overrides?.need_type ??
      "I need medical help (Simulated Live Alert)",
    region: overrides?.region ?? "Addis Ababa",
    kebele: overrides?.kebele ?? "Bole Woreda 05",
    status: "new",
    shared_with_org_id: orgId,
    is_simulated: true,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("alerts")
        .insert({
          channel: newAlert.channel,
          priority: newAlert.priority,
          need_type: newAlert.need_type,
          region: newAlert.region,
          kebele: newAlert.kebele,
          status: "new",
          shared_with_org_id: orgId,
          is_simulated: true,
        })
        .select()
        .single();
      if (!error && data) return data as AlertRecord;
    } catch {
      // Fall back to local demo simulation
    }
  }

  const current = readLocal<AlertRecord[]>(STORAGE_KEYS.alerts, SEED_ALERTS);
  writeLocal(STORAGE_KEYS.alerts, [newAlert, ...current]);

  const notifs = readLocal<ResponderNotification[]>(
    STORAGE_KEYS.notifications,
    SEED_NOTIFICATIONS
  );
  const newNotif: ResponderNotification = {
    id: `notif-${Date.now()}`,
    organization_id: orgId,
    alert_id: newAlert.id,
    title: `New ${newAlert.priority.toUpperCase()} Alert — ${newAlert.anon_ref}`,
    message: `${newAlert.channel.toUpperCase()} request from ${newAlert.region}${newAlert.kebele ? ` (${newAlert.kebele})` : ""}: ${newAlert.need_type}`,
    priority: newAlert.priority,
    is_read: false,
    created_at: nowIso,
  };
  writeLocal(STORAGE_KEYS.notifications, [newNotif, ...notifs]);

  return newAlert;
}

export function subscribeToAlerts(
  mode: "supabase" | "demo",
  onInsert: (alert: AlertRecord) => void,
  onUpdate: (alert: AlertRecord) => void
): () => void {
  if (mode !== "supabase" || !isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = createClient();
  const channel = supabase
    .channel("hew-alerts-realtime")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "alerts" },
      (payload) => {
        if (payload.new) onInsert(payload.new as AlertRecord);
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "alerts" },
      (payload) => {
        if (payload.new) onUpdate(payload.new as AlertRecord);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Consented Reports (Only reports shared with responder's organization)
// ---------------------------------------------------------------------------
export async function fetchConsentedReports(
  mode: "supabase" | "demo",
  orgId: string
): Promise<ConsentedReport[]> {
  try {
    const res = await fetch(`${API_BASE}/api/hew/reports`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { reports?: ConsentedReport[] };
      if (data.reports && data.reports.length > 0) {
        return data.reports;
      }
    }
  } catch {
    // Fallback to direct Supabase or demo seed
  }

  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("reports")
        .select("*")
        .eq("consent_to_share", true)
        .eq("shared_with_org_id", orgId)
        .order("created_at", { ascending: false });
      if (!error && data) return data as ConsentedReport[];
    } catch {
      // Fallback
    }
  }
  return readLocal<ConsentedReport[]>(STORAGE_KEYS.reports, SEED_REPORTS).filter(
    (r) => r.consent_to_share && r.shared_with_org_id === orgId
  );
}

// ---------------------------------------------------------------------------
// Cases & Activity Logs
// ---------------------------------------------------------------------------
export async function fetchCases(
  mode: "supabase" | "demo",
  orgId: string
): Promise<CaseAssignment[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("case_assignments")
        .select("*")
        .eq("organization_id", orgId)
        .order("updated_at", { ascending: false });
      if (!error && data) return data as CaseAssignment[];
    } catch {
      // Fallback
    }
  }
  return readLocal<CaseAssignment[]>(STORAGE_KEYS.cases, SEED_CASES).filter(
    (c) => c.organization_id === orgId
  );
}

export async function fetchCaseDetail(
  mode: "supabase" | "demo",
  caseId: string
): Promise<{
  caseItem: CaseAssignment | null;
  logs: CaseActivityLog[];
}> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const [{ data: caseItem }, { data: logs }] = await Promise.all([
        supabase
          .from("case_assignments")
          .select("*")
          .eq("id", caseId)
          .maybeSingle(),
        supabase
          .from("case_activity_logs")
          .select("*")
          .eq("case_assignment_id", caseId)
          .order("created_at", { ascending: false }),
      ]);
      if (caseItem) {
        return {
          caseItem: caseItem as CaseAssignment,
          logs: (logs ?? []) as CaseActivityLog[],
        };
      }
    } catch {
      // Fallback
    }
  }

  const cases = readLocal<CaseAssignment[]>(STORAGE_KEYS.cases, SEED_CASES);
  const logs = readLocal<CaseActivityLog[]>(
    STORAGE_KEYS.logs,
    SEED_ACTIVITY_LOGS
  );
  return {
    caseItem: cases.find((c) => c.id === caseId) ?? null,
    logs: logs.filter((l) => l.case_assignment_id === caseId),
  };
}

export async function createCaseFromAlert(
  mode: "supabase" | "demo",
  alert: AlertRecord,
  session: ResponderSession
): Promise<CaseAssignment> {
  const existing = (await fetchCases(mode, session.organization.id)).find(
    (c) => c.alert_id === alert.id
  );
  if (existing) return existing;

  const nowIso = new Date().toISOString();
  const newCase: CaseAssignment = {
    id: `case-${Date.now()}`,
    alert_id: alert.id,
    report_id: null,
    organization_id: session.organization.id,
    assigned_member_id: session.member.id,
    assigned_member_name: session.member.full_name,
    case_ref: alert.anon_ref,
    priority: alert.priority,
    status: "Assigned",
    need_summary: alert.need_type,
    region: alert.region,
    kebele: alert.kebele,
    referred_service_id: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("case_assignments")
        .insert({
          alert_id: alert.id,
          organization_id: session.organization.id,
          assigned_member_id: session.member.id,
          case_ref: alert.anon_ref,
          priority: alert.priority,
          status: "Assigned",
          need_summary: alert.need_type,
          region: alert.region,
          kebele: alert.kebele,
        })
        .select()
        .single();
      if (!error && data) return data as CaseAssignment;
    } catch {
      // Fallback
    }
  }

  const cases = readLocal<CaseAssignment[]>(STORAGE_KEYS.cases, SEED_CASES);
  writeLocal(STORAGE_KEYS.cases, [newCase, ...cases]);

  const logs = readLocal<CaseActivityLog[]>(
    STORAGE_KEYS.logs,
    SEED_ACTIVITY_LOGS
  );
  const newLog: CaseActivityLog = {
    id: `log-${Date.now()}`,
    case_assignment_id: newCase.id,
    actor_member_id: session.member.id,
    actor_name: session.member.full_name,
    action_type: "alert_acknowledged",
    note: `Opened case from ${alert.channel.toUpperCase()} alert ${alert.anon_ref}.`,
    previous_status: "New",
    new_status: "Assigned",
    created_at: nowIso,
  };
  writeLocal(STORAGE_KEYS.logs, [newLog, ...logs]);

  return newCase;
}

export async function updateCaseRecord(
  mode: "supabase" | "demo",
  caseId: string,
  updates: Partial<
    Pick<
      CaseAssignment,
      "status" | "assigned_member_id" | "assigned_member_name" | "referred_service_id"
    >
  >,
  logEntry: Omit<CaseActivityLog, "id" | "case_assignment_id" | "created_at">
): Promise<{ caseItem: CaseAssignment | null; logs: CaseActivityLog[] }> {
  const nowIso = new Date().toISOString();

  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      await supabase
        .from("case_assignments")
        .update({ ...updates, updated_at: nowIso })
        .eq("id", caseId);
      await supabase.from("case_activity_logs").insert({
        case_assignment_id: caseId,
        ...logEntry,
      });
    } catch {
      // Fallback
    }
  }

  const cases = readLocal<CaseAssignment[]>(STORAGE_KEYS.cases, SEED_CASES);
  const updatedCases = cases.map((c) =>
    c.id === caseId ? { ...c, ...updates, updated_at: nowIso } : c
  );
  writeLocal(STORAGE_KEYS.cases, updatedCases);

  const logs = readLocal<CaseActivityLog[]>(
    STORAGE_KEYS.logs,
    SEED_ACTIVITY_LOGS
  );
  const newLog: CaseActivityLog = {
    id: `log-${Date.now()}`,
    case_assignment_id: caseId,
    ...logEntry,
    created_at: nowIso,
  };
  const updatedLogs = [newLog, ...logs];
  writeLocal(STORAGE_KEYS.logs, updatedLogs);

  return {
    caseItem: updatedCases.find((c) => c.id === caseId) ?? null,
    logs: updatedLogs.filter((l) => l.case_assignment_id === caseId),
  };
}

// ---------------------------------------------------------------------------
// Notifications, Services, & Org Members
// ---------------------------------------------------------------------------
export async function fetchNotifications(
  mode: "supabase" | "demo",
  orgId: string
): Promise<ResponderNotification[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("responder_notifications")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false });
      if (!error && data) return data as ResponderNotification[];
    } catch {
      // Fallback
    }
  }
  return readLocal<ResponderNotification[]>(
    STORAGE_KEYS.notifications,
    SEED_NOTIFICATIONS
  );
}

export async function markNotificationRead(
  mode: "supabase" | "demo",
  notificationId: string
): Promise<ResponderNotification[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      await supabase
        .from("responder_notifications")
        .update({ is_read: true })
        .eq("id", notificationId);
    } catch {
      // Fallback
    }
  }
  const notifs = readLocal<ResponderNotification[]>(
    STORAGE_KEYS.notifications,
    SEED_NOTIFICATIONS
  );
  const updated = notifs.map((n) =>
    n.id === notificationId ? { ...n, is_read: true } : n
  );
  writeLocal(STORAGE_KEYS.notifications, updated);
  return updated;
}

export async function markAllNotificationsRead(
  mode: "supabase" | "demo",
  orgId: string
): Promise<ResponderNotification[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      await supabase
        .from("responder_notifications")
        .update({ is_read: true })
        .eq("organization_id", orgId);
    } catch {
      // Fallback
    }
  }
  const notifs = readLocal<ResponderNotification[]>(
    STORAGE_KEYS.notifications,
    SEED_NOTIFICATIONS
  );
  const updated = notifs.map((n) => ({ ...n, is_read: true }));
  writeLocal(STORAGE_KEYS.notifications, updated);
  return updated;
}

export interface Team5ReferralSummary {
  reference_code: string;
  channel: string;
  region: string;
  kebele_or_area: string | null;
  urgency: string;
  preferred_contact_method: string;
  status: string;
  created_at: string;
  service_name: string;
  service_category: string;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:4000";

export async function fetchTeam5Referrals(): Promise<Team5ReferralSummary[]> {
  try {
    const res = await fetch(`${API_BASE}/api/referrals`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { referrals?: Team5ReferralSummary[] };
    return data.referrals ?? [];
  } catch {
    return [];
  }
}

export async function updateTeam5ReferralStatus(
  referenceCode: string,
  status: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `${API_BASE}/api/referrals/${encodeURIComponent(referenceCode)}/hew-status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSupportServices(
  mode: "supabase" | "demo"
): Promise<SupportService[]> {
  // 1. Prefer Team 5's backend API (/api/services -> support_services)
  try {
    const res = await fetch(`${API_BASE}/api/services`, { cache: "no-store" });
    if (res.ok) {
      const payload = (await res.json()) as {
        services?: Array<{
          id: string;
          name: string;
          category: string;
          region: string;
          city_or_woreda: string | null;
          phone: string | null;
          hours: string | null;
          accepts_referrals: boolean;
          hide_address: boolean;
          public_location_note: string | null;
          is_demo: boolean;
        }>;
      };
      if (payload.services && payload.services.length > 0) {
        return payload.services.map((s) => ({
          id: s.id,
          name: s.name,
          category:
            s.category === "medical" ||
            s.category === "legal" ||
            s.category === "shelter" ||
            s.category === "hotline" ||
            s.category === "psychosocial"
              ? s.category
              : "medical",
          region: s.region,
          city_or_zone: s.city_or_woreda || s.region,
          phone: s.phone,
          availability: s.hours || "Contact for hours",
          accepts_referrals: s.accepts_referrals,
          address_hidden_for_safety: s.hide_address || s.category === "shelter",
          public_location_note:
            s.hide_address || s.category === "shelter"
              ? "Address hidden for survivor safety"
              : s.public_location_note || s.region,
          is_verified_public: !s.is_demo,
        }));
      }
    }
  } catch {
    // Fallback to direct Supabase or seed
  }

  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase.from("services").select("*");
      if (!error && data && data.length > 0) return data as SupportService[];
    } catch {
      // Fallback
    }
  }
  return SEED_SERVICES;
}

export async function fetchOrgMembers(
  mode: "supabase" | "demo",
  orgId: string
): Promise<OrganizationMember[]> {
  if (mode === "supabase" && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("organization_members")
        .select("*")
        .eq("organization_id", orgId)
        .eq("is_active", true);
      if (!error && data && data.length > 0) {
        return data as OrganizationMember[];
      }
    } catch {
      // Fallback
    }
  }
  return DEMO_MEMBERS;
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}
