-- Team 5: Support Service Finder & Referral Management (All-in-One Schema + Verified Seed)
-- Tables: support_services, referrals, referral_consent
-- Safety rules enforced:
--   1. No GPS / geolocation columns anywhere (manual region/kebele only)
--   2. Shelter street addresses are never stored or exposed (hide_address = true)
--   3. Verified public info + clearly marked synthetic demo referral partners

create extension if not exists pgcrypto;

-- 1. Support Services Directory
create table if not exists public.support_services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  description text not null,
  region text not null,
  city_or_woreda text,
  phone text,
  hours text,
  languages text[] not null default '{}',
  hide_address boolean not null default false,
  public_location_note text,
  accepts_referrals boolean not null default false,
  is_demo boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shelters_must_hide_address check (
    category <> 'shelter' or (hide_address = true and public_location_note is null)
  )
);

-- Ensure category constraint includes all supported categories (idempotent)
alter table public.support_services
  drop constraint if exists support_services_category_check;

alter table public.support_services
  add constraint support_services_category_check
  check (
    category in (
      'medical',
      'legal',
      'shelter',
      'hotline',
      'psychosocial',
      'one_stop_center',
      'police',
      'pheoc'
    )
  );

create index if not exists idx_support_services_region
  on public.support_services (region);

create index if not exists idx_support_services_category
  on public.support_services (category);

-- 2. Consent-Based Referrals (Anonymous Reference Code, Zero PII)
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  service_id uuid not null references public.support_services(id) on delete restrict,
  channel text not null default 'web' check (channel in ('web', 'ussd', 'hew')),
  region text not null,
  kebele_or_area text,
  urgency text not null default 'standard' check (urgency in ('urgent', 'medical', 'standard')),
  preferred_contact_method text not null default 'none' check (
    preferred_contact_method in ('none', 'hew_discreet', 'safe_call', 'in_person')
  ),
  notes text,
  status text not null default 'pending' check (
    status in ('pending', 'received', 'accepted', 'in_progress', 'completed', 'declined', 'cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_referrals_reference_code
  on public.referrals (reference_code);

create index if not exists idx_referrals_service_id
  on public.referrals (service_id);

-- 3. Explicit Referral Consent
create table if not exists public.referral_consent (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null unique references public.referrals(id) on delete cascade,
  consent_share_with_service boolean not null check (consent_share_with_service = true),
  consent_hew_followup boolean not null default false,
  consent_no_device_storage_ack boolean not null default true,
  consented_at timestamptz not null default now()
);

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_support_services_updated_at on public.support_services;
create trigger trg_support_services_updated_at
  before update on public.support_services
  for each row execute function public.set_updated_at();

drop trigger if exists trg_referrals_updated_at on public.referrals;
create trigger trg_referrals_updated_at
  before update on public.referrals
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.support_services enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_consent enable row level security;

drop policy if exists "Public read active support services" on public.support_services;
create policy "Public read active support services"
  on public.support_services
  for select
  using (is_active = true);

drop policy if exists "Authenticated manage support services" on public.support_services;
create policy "Authenticated manage support services"
  on public.support_services
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated read referrals" on public.referrals;
create policy "Authenticated read referrals"
  on public.referrals
  for select
  to authenticated
  using (true);

drop policy if exists "Authenticated update referrals" on public.referrals;
create policy "Authenticated update referrals"
  on public.referrals
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated read referral consent" on public.referral_consent;
create policy "Authenticated read referral consent"
  on public.referral_consent
  for select
  to authenticated
  using (true);

-- Seed Data: Verified Ethiopia GBV Reporting & Support Services + 2 Synthetic Demo Referral Partners
delete from public.support_services
where id not in (select distinct service_id from public.referrals);

insert into public.support_services (
  name,
  category,
  description,
  region,
  city_or_woreda,
  phone,
  hours,
  languages,
  hide_address,
  public_location_note,
  accepts_referrals,
  is_demo,
  is_active
)
values
  -- A. Police & National Emergency
  (
    'National Emergency & Federal Police Toll-Free',
    'police',
    'Report harassment, threats, assault, sexual violence, or other crimes. National emergency: 911. Federal Police toll-free lines: 990, 991, 987, 816.',
    'National',
    'All Regions',
    '911 / 991 / 990 / 987 / 816',
    '24/7',
    array['Amharic', 'Afaan Oromo', 'Tigrigna', 'English'],
    false,
    'Nationwide emergency dispatch',
    false,
    false,
    true
  ),
  (
    'Addis Ababa Police Emergency',
    'police',
    'Report harassment, threats, assault, sexual violence, or other crimes in Addis Ababa.',
    'Addis Ababa',
    'Addis Ababa',
    '991',
    '24/7',
    array['Amharic', 'Afaan Oromo', 'English'],
    false,
    'Addis Ababa City Police',
    false,
    false,
    true
  ),

  -- B. One-Stop Centres
  (
    'Gandhi Memorial Hospital One-Stop Centre',
    'one_stop_center',
    'Provides medical care, counselling, and referrals for legal and police assistance for survivors of sexual and gender-based violence.',
    'Addis Ababa',
    'Kirkos Sub-City',
    null,
    '24/7',
    array['Amharic', 'Afaan Oromo', 'English'],
    false,
    'Gandhi Memorial Hospital, Addis Ababa',
    true,
    false,
    true
  ),
  (
    'Menelik II Comprehensive Specialized Hospital One-Stop Centre',
    'one_stop_center',
    'Provides medical care, counselling, and referrals for legal and police assistance for survivors of sexual and gender-based violence.',
    'Addis Ababa',
    'Yeka Sub-City',
    null,
    '24/7',
    array['Amharic', 'Afaan Oromo', 'English'],
    false,
    'Menelik II Comprehensive Specialized Hospital, Addis Ababa',
    true,
    false,
    true
  ),

  -- C. EWLA
  (
    'Ethiopian Women Lawyers Association (EWLA)',
    'legal',
    'Free legal assistance to women, including legal advice, counselling, and court representation. Urgent shelter placement referrals available via +251 11 550 8783.',
    'Addis Ababa',
    'Kirkos Sub-City (Mexico)',
    '7711 / +251 11 550 8783',
    'Mon–Fri',
    array['Amharic', 'Afaan Oromo', 'Tigrigna'],
    false,
    'Near Bulgaria Mikael Church, Mexico, Kirkos Subcity, Addis Ababa',
    true,
    false,
    true
  ),

  -- D. AWSAD (Shelter addresses remain strictly confidential)
  (
    'Association for Women’s Sanctuary and Development (AWSAD)',
    'shelter',
    'Protection, shelter, counselling, and recovery services for women and girls. Safe house cities: Addis Ababa, Adama, Hawassa, Dessie, Debre Birhan, Weldiya, and Semera. Walk-ins are not accepted at shelters for security reasons; referrals go through EWLA (+251 11 550 8783) or local police Women and Children’s Desk.',
    'National',
    'Addis Ababa, Adama, Hawassa, Dessie, Debre Birhan, Weldiya, Semera',
    '+251 11 667 2290 / +251 95 593 8466',
    'Helpline & Referral Coordinated',
    array['Amharic', 'Afaan Oromo'],
    true,
    null,
    true,
    false,
    true
  ),

  -- E. UNHCR Ethiopia
  (
    'UNHCR Ethiopia — GBV & Protection Helpline',
    'psychosocial',
    'Protection, counselling, legal aid, and emergency referrals specifically for refugees and asylum-seekers experiencing gender-based violence.',
    'Addis Ababa',
    'Bole & Kirkos Sub-Cities',
    '+251 90 501 2823 / +251 11 617 0590',
    'Office & Helpline Hours',
    array['Amharic', 'Afaan Oromo', 'Somali', 'Tigrigna', 'Arabic', 'English'],
    false,
    'Bole Sub-City (near Atlas Junction / Edna Mall) & Multi-Purpose Hub in Kirkos Sub-City',
    true,
    false,
    true
  ),

  -- F. National GBV Helplines
  (
    'National GBV Helplines (929 / 7711 / 6388 / 8044)',
    'hotline',
    'Free, confidential phone counselling, emotional support, and referrals to safe shelters or legal aid for people facing domestic or gender-based violence. Phone-based national hotlines; no public walk-in address.',
    'National',
    'All Regions (Phone-based)',
    '929 / 7711 / 6388 / 8044',
    'Confidential Phone Support',
    array['Amharic', 'Afaan Oromo', 'Tigrigna', 'English'],
    false,
    'Phone-based national hotlines (no walk-in address)',
    false,
    false,
    true
  ),

  -- G. Ambulance - Ethiopian Red Cross Society
  (
    'Ethiopian Red Cross Society — Ambulance',
    'medical',
    '24/7 toll-free emergency ambulance service (907). National HQ: +251 11 518 0172.',
    'National',
    'All Regions (HQ in Addis Ababa)',
    '907 / +251 11 518 0172',
    '24/7',
    array['Amharic', 'Afaan Oromo', 'English'],
    false,
    'Ras Desta Damtew Avenue, near Addis Ababa Stadium (National HQ)',
    false,
    false,
    true
  ),

  -- 2A. Addis Ababa Police Stations (Bole & surrounding)
  ('Bole Police Station', 'police', 'Addis Ababa local police station (Bole area).', 'Addis Ababa', 'Bole', '011 667 2020', '24/7', array['Amharic'], false, 'Bole, Addis Ababa', false, false, true),
  ('Gerji Police Station', 'police', 'Addis Ababa local police station (Gerji area).', 'Addis Ababa', 'Gerji', '011 629 4862', '24/7', array['Amharic'], false, 'Gerji, Addis Ababa', false, false, true),
  ('CMC Police Station', 'police', 'Addis Ababa local police station (CMC area).', 'Addis Ababa', 'CMC', '011 645 7606', '24/7', array['Amharic'], false, 'CMC, Addis Ababa', false, false, true),
  ('Bulbula Police Station', 'police', 'Addis Ababa local police station (Bulbula area).', 'Addis Ababa', 'Bulbula', '011 655 5651', '24/7', array['Amharic'], false, 'Bulbula, Addis Ababa', false, false, true),
  ('Goro Police Station', 'police', 'Addis Ababa local police station (Goro area).', 'Addis Ababa', 'Goro', '011 645 1254', '24/7', array['Amharic'], false, 'Goro, Addis Ababa', false, false, true),
  ('Summit Police Station', 'police', 'Addis Ababa local police station (Summit area).', 'Addis Ababa', 'Summit', '011 667 8892', '24/7', array['Amharic'], false, 'Summit, Addis Ababa', false, false, true),
  ('Ayer Menged Police Station', 'police', 'Addis Ababa local police station (Ayer Menged area).', 'Addis Ababa', 'Ayer Menged', '011 663 0401', '24/7', array['Amharic'], false, 'Ayer Menged, Addis Ababa', false, false, true),

  -- 2B. Other Addis Ababa Police Stations
  ('Kazanchis Police Station', 'police', 'Addis Ababa local police station (Kazanchis area).', 'Addis Ababa', 'Kazanchis', '011 515 3134', '24/7', array['Amharic'], false, 'Kazanchis, Addis Ababa', false, false, true),
  ('Kirkos Police Station', 'police', 'Addis Ababa local police station (Kirkos area).', 'Addis Ababa', 'Kirkos', '011 552 8044', '24/7', array['Amharic'], false, 'Kirkos, Addis Ababa', false, false, true),
  ('Lideta Police Station', 'police', 'Addis Ababa local police station (Lideta area).', 'Addis Ababa', 'Lideta', '011 515 3760', '24/7', array['Amharic'], false, 'Lideta, Addis Ababa', false, false, true),
  ('Kolfe Police Station', 'police', 'Addis Ababa local police station (Kolfe area).', 'Addis Ababa', 'Kolfe', '011 279 1491', '24/7', array['Amharic'], false, 'Kolfe, Addis Ababa', false, false, true),
  ('Mekanisa Police Station', 'police', 'Addis Ababa local police station (Mekanisa area).', 'Addis Ababa', 'Mekanisa', '011 320 1372', '24/7', array['Amharic'], false, 'Mekanisa, Addis Ababa', false, false, true),
  ('Kotebe Police Station', 'police', 'Addis Ababa local police station (Kotebe area).', 'Addis Ababa', 'Kotebe', '011 646 2992', '24/7', array['Amharic'], false, 'Kotebe, Addis Ababa', false, false, true),
  ('Shiromeda Police Station', 'police', 'Addis Ababa local police station (Shiromeda area).', 'Addis Ababa', 'Shiromeda', '011 123 3806', '24/7', array['Amharic'], false, 'Shiromeda, Addis Ababa', false, false, true),

  -- 3. Regional Police Contacts
  ('Amhara Regional Police Commission (Bahir Dar)', 'police', 'Regional police headquarters for Amhara region.', 'Amhara', 'Bahir Dar', '+251 58 220 1327', '24/7', array['Amharic'], false, 'Bahir Dar, Amhara', false, false, true),
  ('Oromia Police Commission', 'police', 'Oromia regional police commission office.', 'Oromia', 'Oromia', '+251 11 416 422', '24/7', array['Afaan Oromo', 'Amharic'], false, 'Oromia Police Commission Office', false, false, true),
  ('Sidama Police', 'police', 'Published emergency contact for Sidama Police.', 'Sidama', 'Sidama', '8295', '24/7', array['Sidaamu Afoo', 'Amharic'], false, 'Sidama Region', false, false, true),
  ('South Ethiopia Police', 'police', 'Published emergency contact for South Ethiopia Police.', 'South Ethiopia', 'South Ethiopia', '6598', '24/7', array['Amharic'], false, 'South Ethiopia Region', false, false, true),

  -- 4. Regional Public Health Emergency Operation Centres (PHEOC — NOT police or GBV hotlines)
  ('Amhara Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Amhara', 'Amhara', '6981', 'Public Health Emergency Line', array['Amharic'], false, 'Amhara Region PHEOC', false, false, true),
  ('Oromia Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Oromia', 'Oromia', '6955', 'Public Health Emergency Line', array['Afaan Oromo', 'Amharic'], false, 'Oromia Region PHEOC', false, false, true),
  ('Tigray Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Tigray', 'Tigray', '6244', 'Public Health Emergency Line', array['Tigrigna'], false, 'Tigray Region PHEOC', false, false, true),
  ('Afar Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Afar', 'Afar', '6220', 'Public Health Emergency Line', array['Afar', 'Amharic'], false, 'Afar Region PHEOC', false, false, true),
  ('Somali Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Somali', 'Somali', '6599', 'Public Health Emergency Line', array['Somali', 'Amharic'], false, 'Somali Region PHEOC', false, false, true),
  ('Gambella Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Gambela', 'Gambela', '6184', 'Public Health Emergency Line', array['Amharic'], false, 'Gambela Region PHEOC', false, false, true),
  ('Benishangul-Gumuz Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Benishangul-Gumuz', 'Benishangul-Gumuz', '6016', 'Public Health Emergency Line', array['Amharic'], false, 'Benishangul-Gumuz Region PHEOC', false, false, true),
  ('Harari Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Harari', 'Harari', '6864', 'Public Health Emergency Line', array['Amharic', 'Afaan Oromo'], false, 'Harari Region PHEOC', false, false, true),
  ('Dire Dawa Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Dire Dawa', 'Dire Dawa', '6407', 'Public Health Emergency Line', array['Amharic', 'Afaan Oromo', 'Somali'], false, 'Dire Dawa PHEOC', false, false, true),
  ('Sidama Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Sidama', 'Sidama', '7794', 'Public Health Emergency Line', array['Sidaamu Afoo', 'Amharic'], false, 'Sidama Region PHEOC', false, false, true),
  ('South Ethiopia Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'South Ethiopia', 'South Ethiopia', '6929', 'Public Health Emergency Line', array['Amharic'], false, 'South Ethiopia Region PHEOC', false, false, true),
  ('Addis Ababa Public Health Emergency Operation Centre (PHEOC)', 'pheoc', 'Public Health Emergency Operation Centre (not a police or GBV reporting hotline; may help locate regional health services).', 'Addis Ababa', 'Addis Ababa', '6406', 'Public Health Emergency Line', array['Amharic'], false, 'Addis Ababa PHEOC', false, false, true);
