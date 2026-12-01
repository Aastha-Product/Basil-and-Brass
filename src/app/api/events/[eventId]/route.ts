import { NextResponse } from 'next/server';
import { processRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { eventDetail } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(_: Request, { params }: { params: { eventId: string } }) {
  const d = deps();
  let run = await d.store.findLatestByEventId(decodeURIComponent(params.eventId));
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (run.status === 'RUNNING') {
    // Looking at an event also moves it forward (same locked, once-only step as /api/tick),
    // so reminders and the close are on time even between scheduler runs.
    await processRun(d, run.runId).catch(() => {});
    run = (await d.store.getRun(run.runId)) ?? run;
  }
  return NextResponse.json({ ...(await eventDetail(d.store, run)), commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' });
}
