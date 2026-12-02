import { NextResponse } from 'next/server';
import { CORS } from '@/lib/api';
import { isTestAddress, startRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { isEmail } from '@/lib/validate';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Next free event ID after the base: DEMO-02 -> DEMO-03, EV -> EV-2. */
function nextId(base: string, used: Set<string>) {
  const m = /^(.*?)(\d+)$/.exec(base);
  for (let n = m ? Number(m[2]) + 1 : 2; n < 1000; n++) {
    const id = m ? `${m[1]}${String(n).padStart(m[2].length, '0')}` : `${base}-${n}`;
    if (!used.has(id.toUpperCase())) return id;
  }
  return `${base}-${Date.now()}`;
}

/**
 * POST /api/events/quick {name?, email, vip?, from}: when no event is live, start a new one-guest event
 * that copies the settings of event run `from` (capacity, reminder gap, window, host) and invite at once.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { name?: string; email?: string; vip?: boolean; from?: string } | null;
    const email = String(body?.email ?? '').trim();
    if (!isEmail(email)) return NextResponse.json({ ok: false, error: 'Enter a valid email address.' }, { status: 400, headers: CORS });
    const d = deps();
    const base = body?.from ? await d.store.getRun(String(body.from)) : null;
    if (!base) return NextResponse.json({ ok: false, error: 'Start your first event from an Excel file; quick invites copy its settings.' }, { status: 409, headers: CORS });
    const runs = await d.store.listRecentRuns(200);
    const eventId = nextId(base.eventId, new Set(runs.map((r) => r.eventId.toUpperCase())));
    const run = await startRun(d, { eventId, name: base.name, capacity: base.capacity, hostEmail: base.hostEmail, reminderGapMin: base.reminderGapMin, windowMin: base.windowMin },
      [{ guestId: 'G001', name: String(body?.name ?? '').trim().slice(0, 80), email, vip: body?.vip === true }]);
    await d.store.audit(run.runId, 'quick_invite', { copiedFrom: base.eventId, email }, d.now());
    return NextResponse.json({ ok: true, runId: run.runId, eventId, closesAt: run.closesAt, testAddress: isTestAddress(email), statusUrl: `/events/${run.runId}` }, { status: 201, headers: CORS });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'Could not start the quick invite.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
