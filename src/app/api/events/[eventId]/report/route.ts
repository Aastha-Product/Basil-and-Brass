import { NextResponse } from 'next/server';
import { apiStatus, CORS, findRun } from '@/lib/api';
import { ingest, processRun } from '@/lib/engine';
import { headcountCsv } from '@/lib/records';
import { deps } from '@/lib/services';
import { stripQuoted } from '@/lib/gemini';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/events/:runId/report (?format=csv for a spreadsheet): the exact text of the host's "[EVENT_ID] Final headcount" email,
 * as text/plain, once the RSVP window has closed.
 */
export async function GET(req: Request, { params }: { params: { eventId: string } }) {
  try {
    const d = deps();
    let run = await findRun(d.store, params.eventId);
    if (!run) return NextResponse.json({ error: 'not found', id: params.eventId }, { status: 404, headers: CORS });
    if (run.status === 'RUNNING') {
      // Read new replies first, so nobody who has just replied gets a reminder.
      await ingest(d).catch(() => {});
      await processRun(d, run.runId).catch(() => {}); // closes it now if the window has ended
      run = (await d.store.getRun(run.runId)) ?? run;
    }
    const final = await d.store.getOutbound(run.runId, 'FINAL');
    if (!final) {
      return NextResponse.json({
        status: apiStatus(run), closesAt: run.closesAt,
        error: run.status === 'SUPERSEDED' ? 'This run was replaced by a newer upload before it closed, so it has no report.' : 'The RSVP window has not closed yet, so there is no final report.',
      }, { status: 409, headers: CORS });
    }
    if (new URL(req.url).searchParams.get('format') === 'csv') {
      // Spreadsheet version: one row per guest (status, seats, dietary, their reply), then the total and dietary counts.
      const [guests, inbound] = await Promise.all([d.store.listGuests(run.runId), d.store.listInbound(run.runId)]);
      const replies = new Map<string, string>();
      for (const m of inbound.filter((i) => i.guestId && !String(i.note ?? '').startsWith('bounce')).sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime())) replies.set(m.guestId!, stripQuoted(m.body).slice(0, 300));
      return new NextResponse(headcountCsv(run, guests, replies), { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${run.eventId}-final-headcount.csv"`, ...CORS } });
    }
    return new NextResponse(final.body, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-report-subject': final.subject, ...CORS } });
  } catch (e) {
    return NextResponse.json({ error: 'Could not load the report.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
