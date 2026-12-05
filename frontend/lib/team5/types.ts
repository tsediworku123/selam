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

export interface CreateReferralPayload {
  service_id: string;
  channel?: ReferralChannel;
  region: string;
  kebele_or_area?: string;
  urgency: ReferralUrgency;
  preferred_contact_method: PreferredContactMethod;
  notes?: string;
  consent_share_with_service: boolean;
  consent_hew_followup: boolean;
  consent_no_device_storage_ack: boolean;
}

export interface CreateReferralResponse {
  reference_code: string;
  status: ReferralStatus;
  service_name: string;
  created_at: string;
}

export interface ReferralStatusResponse {
  referral: {
    reference_code: string;
    channel: ReferralChannel;
    region: string;
    kebele_or_area: string | null;
    urgency: ReferralUrgency;
    preferred_contact_method: PreferredContactMethod;
    status: ReferralStatus;
    created_at: string;
    updated_at: string;
    service: {
      id: string;
      name: string;
      category: ServiceCategory;
      region: string;
      phone: string | null;
      hours: string | null;
      hide_address: boolean;
      public_location_note: string | null;
      is_demo: boolean;
    } | null;
    consent: {
      consent_share_with_service: boolean;
      consent_hew_followup: boolean;
      consented_at: string;
    } | null;
  };
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  one_stop_center: "One-Stop Center",
  medical: "Medical / Ambulance",
  legal: "Legal Aid",
  shelter: "Safe Shelter",
  hotline: "National Hotline",
  psychosocial: "Psychosocial / Protection",
  police: "Police & Emergency",
  pheoc: "Public Health (PHEOC)",
};

export const ETHIOPIA_REGIONS = [
  "National",
  "Addis Ababa",
  "Oromia",
  "Amhara",
  "Sidama",
  "South Ethiopia",
  "Tigray",
  "Somali",
  "SNNPR",
  "Afar",
  "Benishangul-Gumuz",
  "Gambela",
  "Harari",
  "Dire Dawa",
];
