import { NextResponse } from 'next/server';
import { processRun, receiveEmail } from '@/lib/engine';
import { authorised, deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const maxDuration = 60;

/** Webhook path for inbound mail (e.g. from a forwarder). Body: {providerId?, from, to?, subject, body, receivedAt?} */
export async function POST(req: Request) {
  if (!authorised(req, 'INBOUND_SECRET')) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  const j = (await req.json().catch(() => null)) as Record<string, string> | null;
  if (!j || !j.from || !j.subject || typeof j.body !== 'string') return NextResponse.json({ error: 'from, subject, body required' }, { status: 400 });
  const d = deps();
  const r = await receiveEmail(d, {
    providerId: j.providerId || `hook-${crypto.randomUUID()}`,
    from: j.from, to: j.to ?? '', subject: j.subject, body: j.body,
    receivedAt: j.receivedAt ? new Date(j.receivedAt) : new Date(),
  });
  // Act on the reply now instead of waiting for the next cron tick (safe: processRun is locked and idempotent).
  if (r.runId) await processRun(d, r.runId);
  return NextResponse.json({ ok: true, runId: r.runId });
}
