# Tila

Tila is a safe-reporting prototype with USSD and Flash SOS report intake, a
partner dashboard, and a follow-up chat simulator. Report records are stored in
Supabase. Anonymous visitors can submit reports; only explicitly approved
partner accounts can view and update them.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL, anon
   key, and service-role key. Never expose `SUPABASE_SERVICE_ROLE_KEY` through a
   `NEXT_PUBLIC_` variable or client-side code.
3. Apply the SQL migrations in `supabase/migrations/` to the project in
   filename order using the Supabase CLI or SQL Editor. The migrations reload
   PostgREST's schema cache after database changes.
4. Run `npm run dev`.

Local development skips Turnstile only when no Turnstile secret is configured.
Production report intake fails closed unless both Turnstile keys are present.

## Production setup

### Configure Supabase

- Apply all pending SQL migrations before deploying. They create the report,
  partner membership, and rate-limit tables; add row-level security; and enable
  authorized report updates and Realtime.
- If report submission logs `PGRST202` for
  `consume_report_submission_limit`, apply all pending migrations and allow the
  PostgREST schema-cache reload to complete before retrying.
- The USSD help lookup reads active, non-demo records from
  `public.support_services`. Keep its location, phone, hours, language, and
  public-location fields current; those directory entries are displayed to
  visitors.
- USSD reports store the selected region and city in separate `region` and
  `city` columns, alongside the combined `location` label.
- Configure the Supabase Auth site URL and redirect URLs for the deployed
  application.
- Disable public sign-up. Create partner accounts through the Supabase Auth
  dashboard or a trusted administrative process.
- Grant dashboard access only after a partner account is approved. Run this
  query as a Supabase administrator, replacing the email:

  ```sql
  insert into public.partner_members (user_id)
  select id
  from auth.users
  where email = lower('partner@example.org')
  on conflict (user_id) do nothing;
  ```

- Do not grant `anon` access to report rows. The migration deliberately allows
  anonymous report creation only through the server API, which validates input,
  verifies Turnstile, and applies a database-backed rate limit.

### Configure environment variables

Set the variables in `.env.example` in the hosting provider:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are used by
  Supabase Auth in the browser and the server-side partner session.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only and is required for validated
  anonymous report inserts and rate-limit checks.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` enable Cloudflare
  Turnstile on report submission.
- `TURNSTILE_EXPECTED_HOSTNAME` is optional; when set, it must be the hostname
  authorized for the Turnstile widget, without a scheme or path.

The hosting platform or trusted reverse proxy must provide a sanitized
`x-real-ip` or `x-forwarded-for` header for per-connection rate limiting. Do
not trust client-supplied forwarding headers unless the ingress overwrites them.

## Security and operational notes

- Report reads and status updates require an authenticated user listed in
  `public.partner_members`; database RLS is the enforcement boundary.
- Anonymous intake never returns precise SOS coordinates to the submitter.
  Exact coordinates are visible only to authorized partners and are collected
  only if the browser grants geolocation permission.
- Emergency USSD reports collect a caller-provided phone number. It is stored
  with the report and shown only to authorized partners in the dashboard.
- The SOS flow records a report and exposes it to the authorized dashboard. It
  does **not** dispatch emergency services, send SMS, or guarantee a human
  response. Connect a staffed, monitored response service before using this
  system for real incidents.
- The SMS page remains a conversation simulator; messages are not delivered to
  a real support agent.
- Configure Supabase backups, retention, access monitoring, and incident
  response procedures before storing real survivor data.
