import { NextResponse } from 'next/server';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';
import { createReportChangeRequest } from '@/lib/reporting/service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      requestType?: 'correction' | 'deletion';
      reason?: string;
    };

    const requestType =
      body.requestType === 'deletion' ? 'deletion' : 'correction';

    const result = await createReportChangeRequest({
      userId: user.id,
      reportId: id,
      requestType,
      reason: body.reason ?? '',
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to submit request.',
      },
      { status: 400 }
    );
  }
}
