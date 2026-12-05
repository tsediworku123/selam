-- ============================================================================
-- MULU 3.0 ("The Invisible Line") — Shared Spine & Member 4 (HEW Dashboard)
-- Run this in the Supabase SQL Editor for your shared team project.
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Member 4 Owned Tables: Organizations & Responders
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN ('hew_unit', 'one_stop_center', 'legal_aid', 'ngo', 'hotline')),
  region TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('coordinator', 'hew_responder', 'case_worker', 'viewer')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, email)
);

-- ----------------------------------------------------------------------------
-- 2. Shared Spine: Alerts (Inserted by Door 1 USSD & Door 2 Web; Read by HEW)
--    Safety rule: NO GPS / lat-lng columns. Consent-only region/kebele text.
--    Safety rule: NO survivor phone numbers. Anonymous reference IDs only.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anon_ref TEXT GENERATED ALWAYS AS ('MLU-' || upper(substring(id::text, 1, 4))) STORED,
  channel TEXT NOT NULL CHECK (channel IN ('ussd', 'web')),
  priority TEXT NOT NULL CHECK (priority IN ('urgent', 'medical', 'standard')),
  need_type TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Consent not provided',
  kebele TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'seen', 'followed_up')),
  shared_with_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Supabase Realtime on alerts (Spec S-03) - idempotent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'alerts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Shared Spine: Consented Reports (Referenced by Member 3 & Member 4)
--    Only reports explicitly shared with an organization are visible to HEWs.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL CHECK (channel IN ('ussd', 'web')),
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Consent not provided',
  kebele TEXT,
  priority TEXT NOT NULL DEFAULT 'standard' CHECK (priority IN ('urgent', 'medical', 'standard')),
  consent_to_share BOOLEAN NOT NULL DEFAULT false,
  shared_with_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  has_evidence BOOLEAN NOT NULL DEFAULT false,
  evidence_sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'New' CHECK (
    status IN ('New', 'Received', 'Under Review', 'Assigned', 'Referral Offered', 'Support in Progress', 'Closed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Member 4 Owned Tables: Case Assignments, Activity Logs & Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.case_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id UUID REFERENCES public.alerts(id) ON DELETE SET NULL,
  report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  assigned_member_id UUID REFERENCES public.organization_members(id) ON DELETE SET NULL,
  case_ref TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'standard' CHECK (priority IN ('urgent', 'medical', 'standard')),
  status TEXT NOT NULL DEFAULT 'New' CHECK (
    status IN ('New', 'Received', 'Under Review', 'Assigned', 'Referral Offered', 'Support in Progress', 'Closed')
  ),
  need_summary TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Consent not provided',
  kebele TEXT,
  referred_service_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.case_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_assignment_id UUID NOT NULL REFERENCES public.case_assignments(id) ON DELETE CASCADE,
  actor_member_id UUID REFERENCES public.organization_members(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (
    action_type IN ('status_change', 'assignment', 'follow_up_note', 'referral_offered', 'alert_acknowledged')
  ),
  note TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.responder_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES public.alerts(id) ON DELETE CASCADE,
  case_assignment_id UUID REFERENCES public.case_assignments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'standard' CHECK (priority IN ('urgent', 'medical', 'standard')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Shared Spine: Support Services Directory (Spec S-02 & Teammate 4 Data)
--    Safety rule: NEVER store or expose street addresses for shelters.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('medical', 'legal', 'shelter', 'hotline', 'psychosocial')),
  region TEXT NOT NULL,
  city_or_zone TEXT NOT NULL,
  phone TEXT,
  availability TEXT NOT NULL,
  accepts_referrals BOOLEAN NOT NULL DEFAULT false,
  address_hidden_for_safety BOOLEAN NOT NULL DEFAULT false,
  public_location_note TEXT NOT NULL,
  is_verified_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responder_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- Public/anonymous doors (Door 1 USSD & Door 2 Web) can INSERT alerts & consented reports
DROP POLICY IF EXISTS "Doors can insert alerts" ON public.alerts;
CREATE POLICY "Doors can insert alerts" ON public.alerts
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Doors can insert consented reports" ON public.reports;
CREATE POLICY "Doors can insert consented reports" ON public.reports
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Public/authenticated can read support services
DROP POLICY IF EXISTS "Anyone can read public services" ON public.services;
CREATE POLICY "Anyone can read public services" ON public.services
  FOR SELECT TO anon, authenticated USING (true);

-- Authorized organization members can read/update alerts shared with their org (or unassigned demo alerts)
DROP POLICY IF EXISTS "Responders read org alerts" ON public.alerts;
CREATE POLICY "Responders read org alerts" ON public.alerts
  FOR SELECT TO authenticated
  USING (
    shared_with_org_id IS NULL
    OR shared_with_org_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

DROP POLICY IF EXISTS "Responders update org alerts" ON public.alerts;
CREATE POLICY "Responders update org alerts" ON public.alerts
  FOR UPDATE TO authenticated
  USING (
    shared_with_org_id IS NULL
    OR shared_with_org_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

-- Authorized responders only see reports explicitly consented & shared with their organization
DROP POLICY IF EXISTS "Responders read consented org reports" ON public.reports;
CREATE POLICY "Responders read consented org reports" ON public.reports
  FOR SELECT TO authenticated
  USING (
    consent_to_share = true
    AND shared_with_org_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

-- Organization members read their own org & colleagues
DROP POLICY IF EXISTS "Members read own organization" ON public.organizations;
CREATE POLICY "Members read own organization" ON public.organizations
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

DROP POLICY IF EXISTS "Members read org roster" ON public.organization_members;
CREATE POLICY "Members read org roster" ON public.organization_members
  FOR SELECT TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

-- Case assignments, activity logs, and notifications scoped to organization
DROP POLICY IF EXISTS "Responders manage org cases" ON public.case_assignments;
CREATE POLICY "Responders manage org cases" ON public.case_assignments
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

DROP POLICY IF EXISTS "Responders manage org case logs" ON public.case_activity_logs;
CREATE POLICY "Responders manage org case logs" ON public.case_activity_logs
  FOR ALL TO authenticated
  USING (
    case_assignment_id IN (
      SELECT id FROM public.case_assignments
      WHERE organization_id IN (
        SELECT organization_id FROM public.organization_members
        WHERE user_id = auth.uid() AND is_active = true
      )
    )
  );

DROP POLICY IF EXISTS "Responders manage org notifications" ON public.responder_notifications;
CREATE POLICY "Responders manage org notifications" ON public.responder_notifications
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND is_active = true
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Seed Data (Demo Organizations, 2+ Seeded Alerts, Ethiopian Services)
-- ----------------------------------------------------------------------------
INSERT INTO public.organizations (id, name, org_type, region, is_demo)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Bole Sub-City HEW Unit (Demo)', 'hew_unit', 'Addis Ababa', true),
  ('22222222-2222-2222-2222-222222222222', 'Bahir Dar Health Post Network (Demo)', 'hew_unit', 'Amhara', true)
ON CONFLICT (id) DO NOTHING;

-- Seed 2 pre-existing synthetic alerts (Spec D-08)
INSERT INTO public.alerts (id, channel, priority, need_type, region, kebele, status, shared_with_org_id, is_simulated)
VALUES
  (
    '4f2a1000-0000-4000-8000-000000000001',
    'ussd',
    'medical',
    'I need medical help (One-Stop Center referral)',
    'Addis Ababa',
    'Bole Woreda 03',
    'new',
    '11111111-1111-1111-1111-111111111111',
    true
  ),
  (
    '8c912000-0000-4000-8000-000000000002',
    'web',
    'urgent',
    'Immediate safety check-in & HEW follow-up',
    'Oromia',
    'Adama Kebele 04',
    'seen',
    '11111111-1111-1111-1111-111111111111',
    true
  )
ON CONFLICT (id) DO NOTHING;

-- Seed Ethiopian Support Services (Spec S-02 & Safety Rule #3: No shelter addresses)
INSERT INTO public.services (id, name, category, region, city_or_zone, phone, availability, accepts_referrals, address_hidden_for_safety, public_location_note, is_verified_public)
VALUES
  (
    'aaaa1111-1111-4111-8111-000000000001',
    'Gandhi Memorial Hospital One-Stop Center',
    'medical',
    'Addis Ababa',
    'Kirkos Sub-City',
    '011-551-8185',
    '24/7 Emergency Medical & Psychosocial Care',
    true,
    false,
    'Located within Gandhi Memorial Hospital compound (public hospital)',
    true
  ),
  (
    'aaaa1111-1111-4111-8111-000000000002',
    'Ethiopian Women Lawyers Association (EWLA)',
    'legal',
    'Addis Ababa',
    'National / Regional Chapters',
    '011-550-7774',
    'Mon–Fri 8:30 AM – 5:00 PM',
    true,
    false,
    'Free legal aid & court accompaniment (Addis Ababa & regional offices)',
    true
  ),
  (
    'aaaa1111-1111-4111-8111-000000000003',
    'National GBV & Child Protection Hotline',
    'hotline',
    'National',
    'All Regions (Toll-Free)',
    '7711 / 8098',
    '24/7 Toll-Free Confidential Support',
    false,
    false,
    'Accessible from any Ethio Telecom or Safaricom line',
    true
  ),
  (
    'aaaa1111-1111-4111-8111-000000000004',
    'AWSAD Safe House Network (Referral-Only)',
    'shelter',
    'Addis Ababa',
    'Addis Ababa & Adama',
    NULL,
    '24/7 Intake via Authorized HEW / OSC Referral',
    true,
    true,
    'Address withheld for survivor & staff safety — coordinate via HEW focal person',
    true
  ),
  (
    'aaaa1111-1111-4111-8111-000000000005',
    'Felege Hiwot Hospital One-Stop Center',
    'medical',
    'Amhara',
    'Bahir Dar',
    '058-220-0011',
    '24/7 Medical, Legal & Counseling Support',
    true,
    false,
    'Located within Felege Hiwot Comprehensive Specialized Hospital',
    true
  )
ON CONFLICT (id) DO NOTHING;
