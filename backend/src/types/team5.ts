export type ServiceCategory =
  | "medical"
  | "legal"
  | "shelter"
  | "hotline"
  | "psychosocial"
  | "one_stop_center"
  | "police"
  | "pheoc";

export type ReferralChannel = "web" | "ussd" | "hew";

export type ReferralUrgency = "urgent" | "medical" | "standard";

export type PreferredContactMethod =
  | "none"
  | "hew_discreet"
  | "safe_call"
  | "in_person";

export type ReferralStatus =
  | "pending"
  | "received"
  | "accepted"
  | "in_progress"
  | "completed"
  | "declined"
  | "cancelled";

export interface SupportService {
  id: string;
  name: string;
  category: ServiceCategory;
  description: string;
  region: string;
  city_or_woreda: string | null;
  phone: string | null;
  hours: string | null;
  languages: string[];
  hide_address: boolean;
  public_location_note: string | null;
  accepts_referrals: boolean;
  is_demo: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateReferralInput {
  service_id: string;
  channel?: ReferralChannel;
  region: string;
  kebele_or_area?: string;
  urgency?: ReferralUrgency;
  preferred_contact_method?: PreferredContactMethod;
  notes?: string;
  consent_share_with_service: boolean;
  consent_hew_followup?: boolean;
  consent_no_device_storage_ack?: boolean;
}
