import { NextResponse } from 'next/server';
import { apiStatus, CORS, findRun } from '@/lib/api';
import { ingest, processRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { eventDetail } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** GET /api/events/:id  (id = runId, or an event ID such as EV-01 for its newest run). */
export async function GET(_: Request, { params }: { params: { eventId: string } }) {
  try {
    const d = deps();
    let run = await findRun(d.store, params.eventId);
    if (!run) return NextResponse.json({ error: 'not found', id: params.eventId }, { status: 404, headers: CORS });
    if (run.status === 'RUNNING') {
      // Looking at an event also moves it forward (same locked, once-only step as /api/tick).
      // Read new replies first, so nobody who has just replied gets a reminder.
      await ingest(d).catch(() => {});
      await processRun(d, run.runId).catch(() => {});
      run = (await d.store.getRun(run.runId)) ?? run;
    }
    const detail = await eventDetail(d.store, run);
    return NextResponse.json({
      runId: run.runId, eventId: run.eventId, eventName: run.name, status: apiStatus(run),
      startedAt: run.firstEmailAt ?? run.createdAt, closesAt: run.closesAt, closedAt: run.finalSentAt,
      ...detail, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    }, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: 'Could not load this event.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
