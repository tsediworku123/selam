"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  NewReport,
  Report,
  ReportRowPayload,
  ReportStatus,
} from "@/lib/reports/types";
import { createClient, hasBrowserSupabaseConfig } from "@/lib/supabase/client";

export type {
  NewReport,
  Report,
  ReportSource,
  ReportStatus,
} from "@/lib/reports/types";

export type PartnerAccess =
  | "checking"
  | "signed-out"
  | "not-partner"
  | "authorized"
  | "error"
  | "unavailable";

type ReportContextValue = {
  reports: Report[];
  partnerAccess: PartnerAccess;
  loadingReports: boolean;
  accessError: string | null;
  addReport: (report: NewReport, idempotencyKey: string) => Promise<Report>;
  updateReportStatus: (id: string, status: ReportStatus) => Promise<void>;
  refreshReports: () => Promise<PartnerAccess>;
  signInPartner: (email: string, password: string) => Promise<void>;
  signOutPartner: () => Promise<void>;
};

const ReportContext = createContext<ReportContextValue | undefined>(undefined);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReportPayload(value: unknown): value is ReportRowPayload {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.case_id === "string" &&
    typeof value.tracking_code === "string" &&
    /^\d{6}$/.test(value.tracking_code) &&
    typeof value.category === "string" &&
    typeof value.location === "string" &&
    (typeof value.region === "string" || value.region === null) &&
    (typeof value.city === "string" || value.city === null) &&
    (typeof value.contact_phone === "string" || value.contact_phone === null) &&
    (typeof value.latitude === "number" || value.latitude === null) &&
    (typeof value.longitude === "number" || value.longitude === null) &&
    (value.status === "Pending" ||
      value.status === "In Progress" ||
      value.status === "Resolved") &&
    (value.source === "USSD" || value.source === "Flash SOS") &&
    typeof value.created_at === "string" &&
    Array.isArray(value.messages) &&
    value.messages.every((message) => typeof message === "string")
  );
}

function parseReport(value: unknown) {
  if (!isReportPayload(value)) {
    throw new Error("The server returned an invalid report.");
  }
  const timestamp = new Date(value.created_at);
  if (Number.isNaN(timestamp.getTime())) {
    throw new Error("The server returned an invalid report timestamp.");
  }
  return {
    id: value.id,
    caseId: value.case_id,
    trackingCode: value.tracking_code,
    category: value.category,
    location: value.location,
    region: value.region,
    city: value.city,
    phoneNumber: value.contact_phone,
    latitude: value.latitude,
    longitude: value.longitude,
    status: value.status,
    source: value.source,
    timestamp,
    messages: value.messages,
  } satisfies Report;
}

function getErrorMessage(value: unknown, fallback: string) {
  return isObject(value) && typeof value.error === "string"
    ? value.error
    : fallback;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new Error("The server returned an unreadable response.");
  }
}

export function ReportProvider({ children }: { children: ReactNode }) {
  const supabaseConfigured = hasBrowserSupabaseConfig();
  const [reports, setReports] = useState<Report[]>([]);
  const [partnerAccess, setPartnerAccess] = useState<PartnerAccess>(
    supabaseConfigured ? "checking" : "unavailable",
  );
  const [loadingReports, setLoadingReports] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(
    supabaseConfigured ? null : "Supabase is not configured for this deployment.",
  );
  const requestIdRef = useRef(0);

  const refreshReports = useCallback(async (): Promise<PartnerAccess> => {
    const requestId = ++requestIdRef.current;
    setLoadingReports(true);
    setAccessError(null);
    try {
      const response = await fetch("/api/reports", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const payload = await readJson(response);

      if (response.status === 401) {
        if (requestId === requestIdRef.current) {
          setReports([]);
          setPartnerAccess("signed-out");
        }
        return "signed-out";
      }
      if (response.status === 403) {
        if (requestId === requestIdRef.current) {
          setReports([]);
          setPartnerAccess("not-partner");
        }
        return "not-partner";
      }
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, "Unable to load reports."));
      }
      if (!isObject(payload) || !Array.isArray(payload.reports)) {
        throw new Error("The server returned an invalid report list.");
      }

      const parsedReports = payload.reports.map(parseReport);
      if (requestId === requestIdRef.current) {
        setReports(parsedReports);
        setPartnerAccess("authorized");
      }
      return "authorized";
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load reports.";
      if (requestId === requestIdRef.current) {
        setPartnerAccess("error");
        setAccessError(message);
      }
      return "error";
    } finally {
      if (requestId === requestIdRef.current) setLoadingReports(false);
    }
  }, []);

  const addReport = useCallback(async (
    newReport: NewReport,
    idempotencyKey: string,
  ) => {
    const response = await fetch("/api/reports", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": idempotencyKey,
      },
      credentials: "same-origin",
      body: JSON.stringify(newReport),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      throw new Error(getErrorMessage(payload, "Unable to submit your report."));
    }
    if (!isObject(payload) || !("report" in payload)) {
      throw new Error("The server returned an invalid report.");
    }

    const report = parseReport(payload.report);
    setReports((currentReports) => [
      report,
      ...currentReports.filter((current) => current.id !== report.id),
    ]);
    return report;
  }, []);

  const updateReportStatus = useCallback(
    async (id: string, status: ReportStatus) => {
      const response = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ status }),
      });
      const payload = await readJson(response);
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, "Unable to update this report."));
      }
      if (!isObject(payload) || !("report" in payload)) {
        throw new Error("The server returned an invalid report.");
      }

      const updatedReport = parseReport(payload.report);
      setReports((currentReports) =>
        currentReports.map((report) =>
          report.id === updatedReport.id ? updatedReport : report,
        ),
      );
    },
    [],
  );

  const signInPartner = useCallback(
    async (email: string, password: string) => {
      if (!hasBrowserSupabaseConfig()) {
        throw new Error("Supabase authentication is not configured.");
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw new Error("Sign-in failed. Check your email and password.");
      }

      const access = await refreshReports();
      if (access === "not-partner") {
        await supabase.auth.signOut();
        throw new Error("This account has not been approved for partner access.");
      }
      if (access !== "authorized") {
        throw new Error("Unable to verify partner access. Please try again.");
      }
    },
    [refreshReports],
  );

  const signOutPartner = useCallback(async () => {
    if (!hasBrowserSupabaseConfig()) {
      throw new Error("Supabase authentication is not configured.");
    }
    const { error } = await createClient().auth.signOut();
    if (error) {
      throw new Error("Unable to sign out. Please try again.");
    }
  }, []);

  useEffect(() => {
    if (!hasBrowserSupabaseConfig()) {
      return;
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        requestIdRef.current += 1;
        setReports([]);
        setPartnerAccess("signed-out");
        setAccessError(null);
        return;
      }
      setPartnerAccess("checking");
      queueMicrotask(() => {
        void refreshReports();
      });
    });

    return () => subscription.unsubscribe();
  }, [refreshReports]);

  useEffect(() => {
    if (partnerAccess !== "authorized") return;
    const supabase = createClient();
    const channel = supabase
      .channel("authorized-partner-reports")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reportss" },
        () => {
          void refreshReports();
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setAccessError("Live updates are temporarily unavailable. Refresh to retry.");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [partnerAccess, refreshReports]);

  const value = useMemo(
    () => ({
      reports,
      partnerAccess,
      loadingReports,
      accessError,
      addReport,
      updateReportStatus,
      refreshReports,
      signInPartner,
      signOutPartner,
    }),
    [
      reports,
      partnerAccess,
      loadingReports,
      accessError,
      addReport,
      updateReportStatus,
      refreshReports,
      signInPartner,
      signOutPartner,
    ],
  );

  return <ReportContext.Provider value={value}>{children}</ReportContext.Provider>;
}

export function useReports() {
  const context = useContext(ReportContext);
  if (!context) {
    throw new Error("useReports must be used within a ReportProvider");
  }
  return context;
}
