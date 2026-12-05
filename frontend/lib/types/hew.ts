export type AlertChannel = "ussd" | "web";

export type AlertPriority = "urgent" | "medical" | "standard";

export type AlertStatus = "new" | "seen" | "followed_up";

export type CaseStatus =
  | "New"
  | "Received"
  | "Under Review"
  | "Assigned"
  | "Referral Offered"
  | "Support in Progress"
  | "Closed";

export const CASE_STATUSES: CaseStatus[] = [
  "New",
  "Received",
  "Under Review",
  "Assigned",
  "Referral Offered",
  "Support in Progress",
  "Closed",
];

export interface Organization {
  id: string;
  name: string;
  org_type: "hew_unit" | "one_stop_center" | "legal_aid" | "ngo" | "hotline";
  region: string;
  is_demo: boolean;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  role: "coordinator" | "hew_responder" | "case_worker" | "viewer";
  is_active: boolean;
}

export interface AlertRecord {
  id: string;
  anon_ref: string;
  channel: AlertChannel;
  priority: AlertPriority;
  need_type: string;
  region: string;
  kebele?: string | null;
  status: AlertStatus;
  shared_with_org_id?: string | null;
  is_simulated: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConsentedReport {
  id: string;
  reference_code: string;
  channel: AlertChannel;
  category: string;
  summary: string;
  region: string;
  kebele?: string | null;
  priority: AlertPriority;
  consent_to_share: boolean;
  shared_with_org_id: string;
  has_evidence: boolean;
  evidence_sha256?: string | null;
  status: CaseStatus;
  created_at: string;
  updated_at: string;
}

export interface CaseAssignment {
  id: string;
  alert_id?: string | null;
  report_id?: string | null;
  organization_id: string;
  assigned_member_id?: string | null;
  assigned_member_name?: string | null;
  case_ref: string;
  priority: AlertPriority;
  status: CaseStatus;
  need_summary: string;
  region: string;
  kebele?: string | null;
  referred_service_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseActivityLog {
  id: string;
  case_assignment_id: string;
  actor_member_id?: string | null;
  actor_name: string;
  action_type:
    | "status_change"
    | "assignment"
    | "follow_up_note"
    | "referral_offered"
    | "alert_acknowledged";
  note: string;
  previous_status?: string | null;
  new_status?: string | null;
  created_at: string;
}

export interface ResponderNotification {
  id: string;
  organization_id: string;
  alert_id?: string | null;
  case_assignment_id?: string | null;
  title: string;
  message: string;
  priority: AlertPriority;
  is_read: boolean;
  created_at: string;
}

export interface SupportService {
  id: string;
  name: string;
  category: "medical" | "legal" | "shelter" | "hotline" | "psychosocial";
  region: string;
  city_or_zone: string;
  phone?: string | null;
  availability: string;
  accepts_referrals: boolean;
  address_hidden_for_safety: boolean;
  public_location_note: string;
  is_verified_public: boolean;
}

export interface ResponderSession {
  mode: "supabase" | "demo";
  member: OrganizationMember;
  organization: Organization;
}
