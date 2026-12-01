import { NextResponse } from 'next/server';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: { eventId: string } }) {
  const { store } = deps();
  const run = await store.findLatestByEventId(params.eventId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const [guests, outbound, inbound] = await Promise.all([store.listGuests(run.runId), store.listOutbound(run.runId), store.listInbound(run.runId)]);
  return NextResponse.json({
    run: { eventId: run.eventId, name: run.name, status: run.status, capacity: run.capacity, closesAt: run.closesAt },
    guests: guests.map((g) => ({ guestId: g.guestId, name: g.name, answer: g.answer, plusOnes: g.plusOnes, dietary: g.dietary, finalStatus: g.finalStatus, seats: g.seats })),
    outbound: outbound.map((o) => ({ key: o.key, kind: o.kind, to: o.to, subject: o.subject, body: o.body, status: o.status, attempts: o.attempts, error: o.error })),
    inbound: inbound.map((i) => ({ from: i.from, subject: i.subject, receivedAt: i.receivedAt, note: i.note })),
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
  });
}
