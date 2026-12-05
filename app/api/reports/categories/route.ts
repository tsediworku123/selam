import { NextResponse } from 'next/server';
import { listReportCategories } from '@/lib/reporting/service';

export async function GET() {
  const categories = await listReportCategories();
  return NextResponse.json({ categories }, { status: 200 });
}
