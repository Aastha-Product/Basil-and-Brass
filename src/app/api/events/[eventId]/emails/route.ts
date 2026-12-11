import { NextResponse } from 'next/server';
import { CORS, findRun } from '@/lib/api';
import { emailLog, logCsv } from '@/lib/records';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/events/:id/emails            every email sent and received for the event (JSON)
 * GET /api/events/:id/emails?format=csv the same as a CSV download
 * GET /api/events/:id/emails?verify=1   also looks up each recorded Gmail message ID in the desk's
 *                                       mailbox, to prove the record matches what Gmail holds
 */
export async function GET(req: Request, { params }: { params: { eventId: string } }) {
  try {
    const d = deps();
    const run = await findRun(d.store, params.eventId);
    if (!run) return NextResponse.json({ error: 'not found' }, { status: 404, headers: CORS });
    const rows = await emailLog(d.store, run);
    const q = new URL(req.url).searchParams;
    if (q.get('format') === 'csv') {
      return new NextResponse(logCsv(rows), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${run.eventId}-email-record.csv"`, ...CORS } });
    }
    let verify: unknown = undefined;
    const gw = d.gateway as typeof d.gateway & { messageLabels?: (id: string) => Promise<string[] | null> };
    if (q.get('verify') === '1' && gw.messageLabels) {
      const checks = await Promise.all(rows.filter((r) => r.providerId).slice(0, 200).map(async (r) => {
        const labels = await gw.messageLabels!(r.providerId!);
        const ok = labels !== null && (r.direction === 'sent' ? labels.includes('SENT') : true);
        return { at: r.at, direction: r.direction, kind: r.kind, name: r.name, providerId: r.providerId, inGmail: labels !== null, labels: labels ?? [], ok };
      }));
      const sentRecorded = rows.filter((r) => r.direction === 'sent' && r.status === 'sent');
      verify = {
        checkedAt: new Date().toISOString(),
        sentRecorded: sentRecorded.length,
        sentWithGmailId: sentRecorded.filter((r) => r.providerId).length,
        receivedRecorded: rows.filter((r) => r.direction === 'received').length,
        checked: checks.length, foundInGmail: checks.filter((c) => c.ok).length,
        missing: checks.filter((c) => !c.ok),
      };
    }
    return NextResponse.json({ runId: run.runId, eventId: run.eventId, rows, verify }, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: 'Could not load the email record.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
