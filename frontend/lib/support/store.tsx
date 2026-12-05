'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { clearSession } from '@/lib/report/session';
import type {
  PendingUploadSessionItem,
  SavedReportDraft,
  VaultEvidenceItem,
} from '@/lib/vault/service';
import type {
  ReportStatus,
  ReportingMode,
  SafeContactMethod,
} from '@/lib/reporting/types';
import { exitSupportSession } from '@/lib/support/actions';

export type VaultSessionState = {
  vaultId: string;
  sessionToken: string;
  expiresAt: string;
};

export type OneTimeVaultKeys = {
  accessKey: string | null;
  recoveryKey: string;
  kind: 'created' | 'recovered';
  pinLabel?: string;
};

export type ReportDraft = {
  mode: 'immediate' | 'standard';
  reportingMode: ReportingMode;
  categorySlug: string;
  incidentSummary: string;
  incidentTimeframe: string;
  locationText: string;
  immediateDanger: boolean;
  assistanceRequested: boolean;
  discloseIdentity: boolean;
  reporterDisplayName: string;
  safeContactMethod: SafeContactMethod;
  safeContactValue: string;
  selectedEvidenceIds: string[];
  consentGiven: boolean;
};

export type ReportReceipt = {
  reportId: string;
  reportingMode?: ReportingMode;
  referenceCode: string;
  trackingPasscode: string;
  status: ReportStatus;
  attachedEvidenceCount: number;
  createdAt: string;
};

const INITIAL_DRAFT: ReportDraft = {
  mode: 'standard',
  reportingMode: 'anonymous',
  categorySlug: '',
  incidentSummary: '',
  incidentTimeframe: '',
  locationText: '',
  immediateDanger: false,
  assistanceRequested: false,
  discloseIdentity: false,
  reporterDisplayName: '',
  safeContactMethod: 'none',
  safeContactValue: '',
  selectedEvidenceIds: [],
  consentGiven: false,
};

type SupportContextValue = {
  vaultSession: VaultSessionState | null;
  setVaultSession: (session: VaultSessionState | null) => void;
  oneTimeKeys: OneTimeVaultKeys | null;
  setOneTimeKeys: (keys: OneTimeVaultKeys | null) => void;
  vaultItems: VaultEvidenceItem[];
  setVaultItems: React.Dispatch<React.SetStateAction<VaultEvidenceItem[]>>;
  incompleteSessions: PendingUploadSessionItem[];
  setIncompleteSessions: React.Dispatch<
    React.SetStateAction<PendingUploadSessionItem[]>
  >;
  refreshVaultEvidence: (overrideToken?: string) => Promise<void>;
  savedVaultDraft: SavedReportDraft | null;
  saveDraftToVault: (
    overrideDraft?: ReportDraft,
    overrideToken?: string
  ) => Promise<boolean>;
  reportDraft: ReportDraft;
  updateReportDraft: (patch: Partial<ReportDraft>) => void;
  resetReportDraft: () => void;
  reportReceipt: ReportReceipt | null;
  setReportReceipt: (receipt: ReportReceipt | null) => void;
  registerCleanupHook: (fn: () => void) => () => void;
  quickExit: () => void;
  lockVaultInMemory: () => void;
};

const SupportContext = createContext<SupportContextValue | null>(null);

export function SupportProvider({ children }: { children: React.ReactNode }) {
  const [vaultSession, setVaultSession] = useState<VaultSessionState | null>(
    null
  );
  const [oneTimeKeys, setOneTimeKeys] = useState<OneTimeVaultKeys | null>(null);
  const [vaultItems, setVaultItems] = useState<VaultEvidenceItem[]>([]);
  const [incompleteSessions, setIncompleteSessions] = useState<
    PendingUploadSessionItem[]
  >([]);
  const [savedVaultDraft, setSavedVaultDraft] =
    useState<SavedReportDraft | null>(null);
  const [reportDraft, setReportDraft] = useState<ReportDraft>(INITIAL_DRAFT);
  const [reportReceipt, setReportReceipt] = useState<ReportReceipt | null>(
    null
  );

  const cleanupHooksRef = useRef<Set<() => void>>(new Set());

  const registerCleanupHook = useCallback((fn: () => void) => {
    cleanupHooksRef.current.add(fn);
    return () => {
      cleanupHooksRef.current.delete(fn);
    };
  }, []);

  const refreshVaultEvidence = useCallback(
    async (overrideToken?: string) => {
      const token = overrideToken ?? vaultSession?.sessionToken;
      if (!token) return;

      const res = await fetch('/api/vault/evidence', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });

      if (!res.ok) {
        if (res.status === 401) {
          setVaultSession(null);
          setVaultItems([]);
          setIncompleteSessions([]);
        }
        return;
      }

      const data = (await res.json()) as {
        items?: VaultEvidenceItem[];
        incompleteSessions?: PendingUploadSessionItem[];
        savedDraft?: SavedReportDraft | null;
      };

      setVaultItems(data.items ?? []);
      setIncompleteSessions(data.incompleteSessions ?? []);
      setSavedVaultDraft(data.savedDraft ?? null);

      if (data.savedDraft) {
        const loaded = data.savedDraft;
        setReportDraft((prev) => {
          const isLocalEmpty =
            !prev.categorySlug &&
            !prev.incidentSummary.trim() &&
            prev.selectedEvidenceIds.length === 0;
          if (!isLocalEmpty) return prev;
          return {
            ...prev,
            categorySlug: loaded.categorySlug || prev.categorySlug,
            incidentSummary: loaded.incidentSummary || prev.incidentSummary,
            incidentTimeframe: loaded.incidentTimeframe || prev.incidentTimeframe,
            locationText: loaded.locationText || prev.locationText,
            immediateDanger: loaded.immediateDanger,
            selectedEvidenceIds: loaded.selectedEvidenceIds ?? [],
          };
        });
      }
    },
    [vaultSession?.sessionToken]
  );

  const saveDraftToVault = useCallback(
    async (overrideDraft?: ReportDraft, overrideToken?: string): Promise<boolean> => {
      const token = overrideToken ?? vaultSession?.sessionToken;
      if (!token) return false;
      const draft = overrideDraft ?? reportDraft;
      try {
        const res = await fetch('/api/vault/draft', {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            categorySlug: draft.categorySlug,
            incidentSummary: draft.incidentSummary,
            incidentTimeframe: draft.incidentTimeframe,
            locationText: draft.locationText,
            immediateDanger: draft.immediateDanger,
            selectedEvidenceIds: draft.selectedEvidenceIds,
          }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as { savedDraft?: SavedReportDraft };
        if (data.savedDraft) {
          setSavedVaultDraft(data.savedDraft);
        }
        return true;
      } catch {
        return false;
      }
    },
    [reportDraft, vaultSession?.sessionToken]
  );

  const updateReportDraft = useCallback((patch: Partial<ReportDraft>) => {
    setReportDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetReportDraft = useCallback(() => {
    setReportDraft(INITIAL_DRAFT);
  }, []);

  const lockVaultInMemory = useCallback(() => {
    cleanupHooksRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup hook errors
      }
    });
    setVaultSession(null);
    setOneTimeKeys(null);
    setVaultItems([]);
    setIncompleteSessions([]);
    setSavedVaultDraft(null);
    setReportDraft((prev) => ({ ...prev, selectedEvidenceIds: [] }));
  }, []);

  const quickExit = useCallback(() => {
    cleanupHooksRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup hook errors
      }
    });
    clearSession();
    setVaultSession(null);
    setOneTimeKeys(null);
    setVaultItems([]);
    setIncompleteSessions([]);
    setSavedVaultDraft(null);
    setReportDraft(INITIAL_DRAFT);
    setReportReceipt(null);
    void exitSupportSession().finally(() => {
      window.location.replace('/recipes');
    });
  }, []);

  const value = useMemo<SupportContextValue>(
    () => ({
      vaultSession,
      setVaultSession,
      oneTimeKeys,
      setOneTimeKeys,
      vaultItems,
      setVaultItems,
      incompleteSessions,
      setIncompleteSessions,
      refreshVaultEvidence,
      savedVaultDraft,
      saveDraftToVault,
      reportDraft,
      updateReportDraft,
      resetReportDraft,
      reportReceipt,
      setReportReceipt,
      registerCleanupHook,
      quickExit,
      lockVaultInMemory,
    }),
    [
      vaultSession,
      oneTimeKeys,
      vaultItems,
      incompleteSessions,
      refreshVaultEvidence,
      savedVaultDraft,
      saveDraftToVault,
      reportDraft,
      updateReportDraft,
      resetReportDraft,
      reportReceipt,
      registerCleanupHook,
      quickExit,
      lockVaultInMemory,
    ]
  );

  return (
    <SupportContext.Provider value={value}>{children}</SupportContext.Provider>
  );
}

export function useSupportStore(): SupportContextValue {
  const ctx = useContext(SupportContext);
  if (!ctx) {
    throw new Error('useSupportStore must be used inside SupportProvider.');
  }
  return ctx;
}
