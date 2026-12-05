export type ReportChannel = 'web' | 'ussd';
export type ReportingMode = 'anonymous' | 'registered';
export type SafeContactMethod =
  | 'none'
  | 'phone'
  | 'email'
  | 'trusted_contact'
  | 'in_person';

export type ReportStatus =
  | 'submitted'
  | 'under_review'
  | 'referred'
  | 'resolved'
  | 'closed';

export type ReportCategory = {
  id?: string;
  slug: string;
  label: string;
  description: string;
  ussdCode: string;
};

export const CANONICAL_REPORT_CATEGORIES: ReportCategory[] = [
  {
    slug: 'physical-violence',
    label: 'Physical Violence',
    description: 'Physical harm, assault, or threats to bodily safety.',
    ussdCode: '1',
  },
  {
    slug: 'sexual-violence',
    label: 'Sexual Violence',
    description: 'Non-consensual sexual acts, coercion, or harassment.',
    ussdCode: '2',
  },
  {
    slug: 'psychological-abuse',
    label: 'Psychological Abuse',
    description: 'Intimidation, isolation, coercion, or ongoing emotional harm.',
    ussdCode: '3',
  },
  {
    slug: 'economic-abuse',
    label: 'Economic Abuse',
    description: 'Withholding money, documents, shelter, or basic resources.',
    ussdCode: '4',
  },
  {
    slug: 'digital-harassment',
    label: 'Digital Harassment',
    description: 'Stalking, threats, or non-consensual sharing via phone or online.',
    ussdCode: '5',
  },
  {
    slug: 'other',
    label: 'Other / Prefer Not to Say',
    description: 'Any other urgent situation where support or documentation is needed.',
    ussdCode: '6',
  },
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  referred: 'Referred for Support',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const CATEGORY_SUGGESTED_DESCRIPTIONS: Record<
  string,
  { summary: string; quickPrompts: string[] }
> = {
  'physical-violence': {
    summary:
      'I experienced physical violence or threats to my bodily safety. Please help review this incident and connect me with safe support options.',
    quickPrompts: [
      'Injuries occurred and medical attention may be needed.',
      'This happened at home and I need a safe follow-up plan.',
      'There have been repeated incidents.',
    ],
  },
  'sexual-violence': {
    summary:
      'I experienced non-consensual sexual contact, coercion, or harassment and would like confidential support and documentation.',
    quickPrompts: [
      'Medical care or confidential counseling is needed.',
      'I preserved supporting evidence in my vault.',
      'I prefer confidential outreach only when safe.',
    ],
  },
  'psychological-abuse': {
    summary:
      'I am experiencing ongoing intimidation, verbal threats, isolation, or emotional abuse that is affecting my safety and well-being.',
    quickPrompts: [
      'I am being monitored or prevented from contacting family.',
      'Threats are escalating.',
      'I need guidance on safety planning.',
    ],
  },
  'economic-abuse': {
    summary:
      'My money, identification documents, or essential resources are being withheld or controlled against my consent.',
    quickPrompts: [
      'Access to household money or bank accounts is blocked.',
      'Important personal or ID documents were taken.',
      'I need support with shelter or financial resources.',
    ],
  },
  'digital-harassment': {
    summary:
      'I am facing stalking, unwanted tracking, threats, or non-consensual sharing of messages or images via phone or online.',
    quickPrompts: [
      'Harassing calls or messages continue from multiple accounts.',
      'Screenshots or call logs have been preserved.',
      'My phone or accounts may be monitored.',
    ],
  },
  other: {
    summary:
      'I am facing an urgent safety concern and would like confidential support and documentation of what occurred.',
    quickPrompts: [
      'I need a safe callback or local support center referral.',
      'This is an ongoing situation.',
    ],
  },
};

export function getSuggestedDescription(categorySlug: string): string {
  return (
    CATEGORY_SUGGESTED_DESCRIPTIONS[categorySlug]?.summary ??
    CATEGORY_SUGGESTED_DESCRIPTIONS.other.summary
  );
}

export function getCategoryQuickPrompts(categorySlug: string): string[] {
  return (
    CATEGORY_SUGGESTED_DESCRIPTIONS[categorySlug]?.quickPrompts ??
    CATEGORY_SUGGESTED_DESCRIPTIONS.other.quickPrompts
  );
}

export function isUntouchedSuggestedDescription(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return Object.values(CATEGORY_SUGGESTED_DESCRIPTIONS).some(
    (entry) => entry.summary === trimmed
  );
}

export type SubmitReportInput = {
  channel?: ReportChannel;
  reportingMode?: ReportingMode;
  userId?: string | null;
  categorySlug: string;
  incidentSummary: string;
  incidentTimeframe?: string;
  locationText?: string;
  immediateDanger?: boolean;
  assistanceRequested?: boolean;
  discloseIdentity?: boolean;
  reporterDisplayName?: string;
  safeContactMethod?: SafeContactMethod;
  safeContactValue?: string;
  consentGiven: boolean;
  evidenceIds?: string[];
  vaultId?: string;
};

export function validateReportInput(
  input: SubmitReportInput
): { ok: true; cleanSummary: string } | { ok: false; error: string } {
  if (!input.consentGiven) {
    return {
      ok: false,
      error: 'Explicit consent is required before submitting a report.',
    };
  }

  const mode: ReportingMode = input.reportingMode ?? 'anonymous';
  if (mode === 'registered' && !input.userId) {
    return {
      ok: false,
      error: 'You must be signed in to submit a registered report.',
    };
  }

  const categoryValid = CANONICAL_REPORT_CATEGORIES.some(
    (c) => c.slug === input.categorySlug
  );
  if (!categoryValid) {
    return { ok: false, error: 'Please select a valid incident category.' };
  }

  const cleanSummary = (input.incidentSummary ?? '').trim();
  if (cleanSummary.length < 5) {
    return {
      ok: false,
      error: 'Please enter at least a brief description (minimum 5 characters).',
    };
  }
  if (cleanSummary.length > 4000) {
    return {
      ok: false,
      error: 'Incident description cannot exceed 4,000 characters.',
    };
  }

  if (input.safeContactValue && input.safeContactValue.trim().length > 160) {
    return {
      ok: false,
      error: 'Contact details must be 160 characters or fewer.',
    };
  }

  if (input.evidenceIds && input.evidenceIds.length > 0 && !input.vaultId) {
    return {
      ok: false,
      error: 'An authorized vault session is required to attach vault evidence.',
    };
  }

  return { ok: true, cleanSummary };
}
