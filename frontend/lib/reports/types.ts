export type ReportStatus = "Pending" | "In Progress" | "Resolved";
export type ReportSource = "USSD" | "Flash SOS";

export type Report = {
  id: string;
  caseId: string;
  trackingCode: string;
  category: string;
  location: string;
  region: string | null;
  city: string | null;
  phoneNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  status: ReportStatus;
  source: ReportSource;
  timestamp: Date;
  messages: string[];
};

export type NewReport = {
  category: string;
  location: string;
  region?: string;
  city?: string;
  phoneNumber?: string;
  latitude?: number | null;
  longitude?: number | null;
  source: ReportSource;
  captchaToken?: string;
};

export type ReportRowPayload = {
  id: string;
  case_id: string;
  tracking_code: string;
  category: string;
  location: string;
  region: string | null;
  city: string | null;
  contact_phone: string | null;
  latitude: number | null;
  longitude: number | null;
  status: ReportStatus;
  source: ReportSource;
  created_at: string;
  messages: string[];
};
