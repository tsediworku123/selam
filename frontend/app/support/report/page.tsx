import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import {
  ArrowRight,
  CheckCircle2,
  FolderLock,
  LayoutDashboard,
  Lock,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import SupportShell from '@/components/support/SupportShell';
import { createClient } from '@/lib/supabase/server';
import { getSupportSessionInfo } from '@/lib/support/access';

async function ReportingEntryGate() {
  await connection();
  const [sessionInfo, supabase] = await Promise.all([
    getSupportSessionInfo(),
    createClient(),
  ]);

  let hasSupabaseUser = false;
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    hasSupabaseUser = Boolean(user);
  } catch {
    hasSupabaseUser = false;
  }

  if (sessionInfo.allowed && sessionInfo.mode === 'anonymous' && !hasSupabaseUser) {
    redirect('/support/report/anonymous');
  }

  const isSignedIn = Boolean(sessionInfo.allowed && hasSupabaseUser);

  const accountCta = isSignedIn ? (
    <div className="flex flex-wrap gap-2.5">
      <Link
        href="/support/report/registered"
        className="inline-flex items-center gap-2 rounded-full bg-[#5b349a] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#47267c]"
      >
        <span>Continue as Registered User</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <Link
        href="/dashboard/reports"
        className="inline-flex items-center gap-1.5 rounded-full border border-[#dcd0fb] bg-white px-5 py-2.5 text-sm font-semibold text-[#4c2889] transition hover:bg-[#f4f0fd]"
      >
        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
        <span>My Dashboard</span>
      </Link>
    </div>
  ) : (
    <Link
      href="/support/auth?next=/support/report/registered"
      className="inline-flex items-center gap-2 rounded-full bg-[#5b349a] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#47267c]"
    >
      <Lock className="h-4 w-4" aria-hidden="true" />
      <span>Sign in with PIN or register</span>
    </Link>
  );

  return (
    <SupportShell
      title="Choose a Reporting Method"
      subtitle="Registration is always optional. Pick whichever option feels safest for you right now."
      mode={isSignedIn ? 'registered' : undefined}
    >
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Option A: Report anonymously */}
          <section className="flex flex-col justify-between rounded-3xl border border-[#a8dfd7] bg-gradient-to-b from-[#effaf8] to-white p-6 shadow-sm sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0f766e] shadow-2xs ring-1 ring-[#bceae3]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Option A · No Account Needed
                </span>
                <span className="text-[11px] font-semibold text-[#0f766e]">
                  Fastest privacy
                </span>
              </div>

              <h2 className="mt-4 text-xl font-bold tracking-tight text-[#1e1433]">
                Report anonymously
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#2d5753]">
                Submit a report immediately without creating an account or sharing
                your identity.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs text-[#284f4b]">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0f766e]"
                    aria-hidden="true"
                  />
                  <span>No real name, email, or phone number required.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0f766e]"
                    aria-hidden="true"
                  />
                  <span>
                    Optionally upload new files or select items from your Private
                    Vault.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0f766e]"
                    aria-hidden="true"
                  />
                  <span>
                    Receive a one-time Reference Code and Secret Tracking Code.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0f766e]"
                    aria-hidden="true"
                  />
                  <span>No account-based report history is retained.</span>
                </li>
              </ul>
            </div>

            <div className="mt-7">
              <Link
                href="/support/report/anonymous"
                className="inline-flex items-center gap-2 rounded-full bg-[#0f766e] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0c625b]"
              >
                <span>Continue anonymously</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* Option B: Report with an account */}
          <section className="flex flex-col justify-between rounded-3xl border border-[#dcd0fb] bg-gradient-to-b from-[#f8f5fe] to-white p-6 shadow-sm sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#5b349a] shadow-2xs ring-1 ring-[#e2d7fb]">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Option B · PIN Account Dashboard
                </span>
                <span className="text-[11px] font-semibold text-[#5b349a]">
                  Track history
                </span>
              </div>

              <h2 className="mt-4 text-xl font-bold tracking-tight text-[#1e1433]">
                Report with an account
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5d5375]">
                Register with a username and 4-digit PIN (or sign in) to manage
                reports from your personal dashboard.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs text-[#4f4566]">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#5b349a]"
                    aria-hidden="true"
                  />
                  <span>
                    View submitted reports, status history, and updates without
                    re-entering codes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#5b349a]"
                    aria-hidden="true"
                  />
                  <span>
                    Choose per report whether to disclose an alias or stay
                    private to responders.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#5b349a]"
                    aria-hidden="true"
                  />
                  <span>Attach new uploads or Private Vault evidence.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#5b349a]"
                    aria-hidden="true"
                  />
                  <span>
                    Save optional contact preferences, trusted contacts, and
                    request corrections/deletion.
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-7">{accountCta}</div>
          </section>
        </div>

        {/* Visible Privacy Explanation + Quick Links */}
        <section className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl space-y-1.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#1e1433]">
                <Lock className="h-4 w-4 text-[#5b349a]" aria-hidden="true" />
                <span>Privacy &amp; Safety Guarantee</span>
              </h2>
              <p className="text-xs leading-relaxed text-[#5d5375]">
                Both reporting paths share the same encrypted validation and
                storage backend. Your account details are never automatically
                shared with report recipients unless you explicitly opt in per
                report. Submitting a report does not automatically dispatch
                emergency responders.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/support/vault"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-xs font-semibold text-[#4c2889] hover:bg-[#f0e9fc]"
              >
                <FolderLock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Private Vault</span>
              </Link>
              <Link
                href="/support/track"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#bceae3] bg-[#effaf8] px-3.5 py-2 text-xs font-semibold text-[#0f766e] hover:bg-[#e1f5f1]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Track Anonymous Report</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </SupportShell>
  );
}

export default function ReportingEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f7f4fb] text-sm text-[#5d5375]">
          Loading reporting workspace...
        </div>
      }
    >
      <ReportingEntryGate />
    </Suspense>
  );
}
