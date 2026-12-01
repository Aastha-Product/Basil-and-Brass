import { NextResponse } from 'next/server';
import { deps } from '@/lib/services';
import { eventDetail } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: { eventId: string } }) {
  const { store } = deps();
  const run = await store.findLatestByEventId(decodeURIComponent(params.eventId));
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ...(await eventDetail(store, run)), commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' });
}
