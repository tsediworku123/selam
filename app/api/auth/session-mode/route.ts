import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSupportSessionInfo } from '@/lib/support/access';

export async function GET() {
  try {
    const [sessionInfo, supabase] = await Promise.all([
      getSupportSessionInfo(),
      createClient(),
    ]);

    if (!sessionInfo.allowed) {
      return NextResponse.json({ mode: null }, { status: 200 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && sessionInfo.mode !== 'anonymous') {
      return NextResponse.json({ mode: 'registered' }, { status: 200 });
    }

    return NextResponse.json({ mode: 'anonymous' }, { status: 200 });
  } catch {
    return NextResponse.json({ mode: null }, { status: 200 });
  }
}
