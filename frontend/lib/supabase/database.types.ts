export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ReportRow = {
  id: string;
  case_id: string;
  tracking_code: string;
  idempotency_key: string;
  category: string;
  location: string;
  region: string | null;
  city: string | null;
  contact_phone: string | null;
  latitude: number | null;
  longitude: number | null;
  status: "Pending" | "In Progress" | "Resolved";
  source: "USSD" | "Flash SOS";
  created_at: string;
  messages: Json;
};

export type PartnerReportRow = Omit<ReportRow, "idempotency_key">;

export type SupportServiceRow = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  region: string;
  city_or_woreda: string;
  phone: string | null;
  hours: string | null;
  languages: string[] | null;
  hide_address: boolean;
  public_location_note: string | null;
  accepts_referrals: boolean;
  is_demo: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      reportss: {
        Row: ReportRow;
        Insert: Omit<ReportRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<ReportRow, "id" | "created_at">>;
        Relationships: [];
      };
      partner_members: {
        Row: {
          user_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      support_services: {
        Row: SupportServiceRow;
        Insert: Omit<SupportServiceRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<SupportServiceRow, "id" | "created_at">>;
        Relationships: [];
      };
      report_submission_limits: {
        Row: {
          fingerprint_hash: string;
          window_started_at: string;
          request_count: number;
        };
        Insert: {
          fingerprint_hash: string;
          window_started_at?: string;
          request_count?: number;
        };
        Update: {
          window_started_at?: string;
          request_count?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      consume_report_submission_limit: {
        Args: {
          p_fingerprint_hash: string;
          p_max_requests: number;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
