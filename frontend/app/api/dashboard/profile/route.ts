import { NextResponse } from 'next/server';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';
import { getUserProfile, upsertUserProfile } from '@/lib/reporting/service';
import { getPinAccountOverview } from '@/lib/support/pin-auth';
import type { SafeContactMethod } from '@/lib/reporting/types';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const [profile, account] = await Promise.all([
    getUserProfile(user.id),
    getPinAccountOverview(user.id),
  ]);
  return NextResponse.json({ profile, account }, { status: 200 });
}

export async function PUT(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      displayName?: string;
      preferredContactMethod?: SafeContactMethod;
      preferredContactValue?: string;
      trustedContacts?: Array<{
        name: string;
        relationship: string;
        contact: string;
      }>;
    };

    const profile = await upsertUserProfile(user.id, {
      displayName: body.displayName ?? '',
      preferredContactMethod: body.preferredContactMethod ?? 'none',
      preferredContactValue: body.preferredContactValue ?? '',
      trustedContacts: body.trustedContacts ?? [],
    });

    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to save profile.' },
      { status: 400 }
    );
  }
}
