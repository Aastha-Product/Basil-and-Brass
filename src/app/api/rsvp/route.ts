import { NextResponse } from 'next/server';
import { processRun } from '@/lib/engine';
import { DIET_CATEGORIES } from '@/lib/replyRules';
import { readRsvpToken } from '@/lib/rsvpToken';
import { deps } from '@/lib/services';
import type { ReplyParse } from '@/lib/types';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_PLUS = 10;
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

async function load(token: string) {
  const t = readRsvpToken(token);
  if (!t) return null;
  const { store } = deps();
  const run = await store.getRun(t.runId);
  if (!run) return null;
  const guest = (await store.listGuests(run.runId)).find((g) => g.guestId === t.guestId);
  if (!guest) return null;
  return { run, guest };
}

function view(run: { name: string; eventId: string; status: string; closesAt: Date | null; capacity: number }, g: { name: string; answer: string; plusOnes: number; dietary: string[]; finalStatus: string | null }, now: Date) {
  const open = run.status === 'RUNNING' && !!run.closesAt && now < run.closesAt;
  return {
    ok: true, open, eventName: run.name, eventId: run.eventId, closesAt: run.closesAt,
    reason: open ? null : run.status === 'SUPERSEDED' ? 'This invitation was replaced by a newer one. Please use the link in the latest email.' : 'RSVPs for this event have closed.',
    guest: { firstName: (g.name || '').trim().split(/\s+/)[0] || 'there', answer: g.answer, plusOnes: g.plusOnes, dietary: g.dietary, finalStatus: g.finalStatus },
    diets: DIET_CATEGORIES.filter((d) => d !== 'Other'),
  };
}

/** GET /api/rsvp?t=TOKEN: what the guest's RSVP page shows. */
export async function GET(req: Request) {
  const x = await load(new URL(req.url).searchParams.get('t') ?? '');
  if (!x) return bad('This RSVP link is not valid.', 404);
  return NextResponse.json(view(x.run, x.guest, new Date()));
}

/**
 * POST /api/rsvp {t, attending, plusOnes, dietary[], note}: a guest's answer from the RSVP page.
 * It goes through the same reply rules, seating and threaded answer email as an emailed reply.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return bad('Could not read the answer.');
  const d = deps();
  const x = await load(String(body.t ?? ''));
  if (!x) return bad('This RSVP link is not valid.', 404);
  const now = d.now();
  if (!(x.run.status === 'RUNNING' && x.run.closesAt && now < x.run.closesAt)) return NextResponse.json({ ...view(x.run, x.guest, now), ok: false, error: 'RSVPs for this event have closed.' }, { status: 409 });

  const attending = body.attending === true;
  const plusOnes = Math.max(0, Math.min(MAX_PLUS, Math.trunc(Number(body.plusOnes) || 0)));
  // dietary: [{ k: 'Vegetarian', n: 2 }] per person; capped at the party size.
  const allowed = new Set<string>(DIET_CATEGORIES);
  const dietary: string[] = [];
  if (attending && Array.isArray(body.dietary)) {
    for (const item of body.dietary) {
      const k = String(item?.k ?? '');
      const label = allowed.has(k) ? k : k.trim() ? 'Other' : '';
      if (!label) continue;
      const n = Math.max(1, Math.min(1 + plusOnes, Math.trunc(Number(item?.n) || 1)));
      for (let i = 0; i < n && dietary.length < 1 + plusOnes; i++) dietary.push(label === 'Other' ? k.trim().slice(0, 40) : label);
    }
  }
  const note = String(body.note ?? '').trim().slice(0, 300);
  const text = attending
    ? `Yes, I'll be there.${plusOnes ? ` Bringing ${plusOnes} guest${plusOnes > 1 ? 's' : ''}.` : ' Just me.'} Dietary: ${dietary.length ? dietary.join(', ') : 'none'}.${note ? `\n${note}` : ''}`
    : `Sorry, I can't make it.${note ? `\n${note}` : ''}`;
  const parsed: ReplyParse = { intent: attending ? 'attending' : 'declining', plusOnes: attending ? plusOnes : 0, plusOnesVague: false, dietary, confidence: 1, reader: 'form' };

  await d.store.addInbound({
    id: crypto.randomUUID(), runId: x.run.runId, guestId: x.guest.guestId, providerId: `form-${crypto.randomUUID()}`,
    from: x.guest.email, to: 'rsvp-page', subject: `Re: [${x.run.eventId}] ${x.run.name}: RSVP page`, body: text,
    receivedAt: now, processed: false, note: null, parsed,
  });
  await d.store.audit(x.run.runId, 'rsvp_page', { guestId: x.guest.guestId, attending, plusOnes, dietary }, now);
  // Answer straight away (the same locked, once-only step as the scheduler). If a tick holds the lock,
  // the next tick (within 30 s) handles it.
  await processRun(d, x.run.runId).catch(() => {});
  const after = await load(String(body.t));
  return NextResponse.json({ ...view(after!.run, after!.guest, d.now()), saved: { attending, plusOnes, dietary } });
}
