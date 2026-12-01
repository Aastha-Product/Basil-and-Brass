import { NextResponse } from 'next/server';
import { deps } from '@/lib/services';
import { overview } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

/** Read-only and fast: the scheduler (and opening an event page) moves events forward. */
export async function GET() {
  try {
    return NextResponse.json(await overview(deps().store));
  } catch (e) {
    return NextResponse.json({ error: 'Could not load the overview.', detail: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
