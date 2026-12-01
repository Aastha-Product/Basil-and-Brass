import { NextResponse } from 'next/server';
import { deps } from '@/lib/services';
import { dashboard } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

/** Read-only and fast: the scheduler (and opening an event page) moves events forward. */
export async function GET() {
  try {
    return NextResponse.json(await dashboard(deps().store));
  } catch (e) {
    return NextResponse.json({ error: 'Could not load the dashboard.', detail: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
