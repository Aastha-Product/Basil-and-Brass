import { NextResponse } from 'next/server';
import { CORS, findRun } from '@/lib/api';
import { addGuestToRun } from '@/lib/engine';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

/** POST /api/events/:id/guests  {name?, email, vip?}: add one guest to a live event and invite them now. */
export async function POST(req: Request, { params }: { params: { eventId: string } }) {
  try {
    const body = (await req.json().catch(() => null)) as { name?: string; email?: string; vip?: boolean | string } | null;
    if (!body || typeof body.email !== 'string') return NextResponse.json({ ok: false, error: 'Send JSON with at least an "email".' }, { status: 400, headers: CORS });
    const d = deps();
    const run = await findRun(d.store, params.eventId);
    if (!run) return NextResponse.json({ ok: false, error: 'No such event.' }, { status: 404, headers: CORS });
    const vip = body.vip === true || (typeof body.vip === 'string' && /^(yes|y|true|1)$/i.test(body.vip));
    const r = await addGuestToRun(d, run.runId, { name: body.name, email: body.email, vip });
    if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status, headers: CORS });
    return NextResponse.json({ ok: true, eventId: run.eventId, runId: run.runId, guestId: r.guest.guestId, name: r.guest.name, email: r.guest.email, vip: r.guest.vip, invited: r.invited }, { status: 201, headers: CORS });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'Could not add the guest.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
