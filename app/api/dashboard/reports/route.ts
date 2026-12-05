import { NextResponse } from 'next/server';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';
import { listRegisteredUserReports } from '@/lib/reporting/service';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const reports = await listRegisteredUserReports(user.id);
  return NextResponse.json({ reports }, { status: 200 });
}
