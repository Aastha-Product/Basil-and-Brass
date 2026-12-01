import { NextResponse } from 'next/server';
import { renderEmailHtml } from '@/lib/emailHtml';
import * as T from '@/lib/emails';
import type { GuestRow, OutKind, RunRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** GET /api/email-preview?kind=INVITE: shows the designed email with sample data. Sends nothing. */
const KINDS = ['INVITE', 'REMINDER_1', 'REMINDER_2', 'CLARIFY', 'CONFIRM', 'NOTE', 'SEATED', 'WAITLIST', 'FINAL', 'ESCALATION', 'REJECTION'] as const;

export async function GET(req: Request) {
  const kind = (new URL(req.url).searchParams.get('kind') ?? '').toUpperCase();
  if (!(KINDS as readonly string[]).includes(kind)) {
    const links = KINDS.map((k) => `<li><a href="?kind=${k}">${k}</a></li>`).join('');
    return new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;padding:20px"><h2>Email designs (sample data, nothing is sent)</h2><ul>${links}</ul></body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  const now = new Date();
  const run: RunRow = {
    runId: 'preview', eventId: 'EV-01', name: 'Annual Client Dinner', capacity: 14, hostEmail: 'host@example.com', reminderGapMin: 15, windowMin: 45,
    status: 'RUNNING', firstEmailAt: now, closesAt: new Date(now.getTime() + 45 * 60_000), finalSentAt: null, lockUntil: null, createdAt: now,
  };
  const g: GuestRow = {
    runId: 'preview', guestId: 'G001', name: 'Aastha Pandey', email: 'guest@example.com', vip: kind === 'ESCALATION', order: 0, answer: 'YES', plusOnes: 1,
    dietary: ['Vegetarian', 'Vegetarian'], decidedAt: now, remindersSent: 0, clarifySent: false, invited: true, lastEmailedAt: now, finalStatus: 'ATTENDING', seats: 2,
  };
  const replyTo = 'rsvp+EV-01.G001@example.com';
  const text: Record<string, { subject: string; text: string }> = {
    INVITE: T.invite(run, g), REMINDER_1: T.reminder(run, g, 1), REMINDER_2: T.reminder(run, g, 2), CLARIFY: T.clarify(run, g), CONFIRM: T.confirm(run, g),
    NOTE: T.notCounted(run, g), SEATED: T.seated(run, g), WAITLIST: T.waitlist(run, g), ESCALATION: T.escalation(run, g),
    FINAL: { subject: '[EV-01] Final headcount', text: ['G001 | ATTENDING | 2', 'G002 | DECLINED | 0', 'G003 | WAITLISTED | 0', 'G004 | NO_REPLY | 0', '', 'Total headcount: 2', '', 'Dietary requirements:', 'Vegetarian: 2'].join('\n') },
    REJECTION: { subject: '[EV-01] Guest list problem', text: '' },
  };
  const t = text[kind];
  const html = renderEmailHtml({
    kind: kind as OutKind | 'REJECTION', run, guest: g, subject: t.subject, text: t.text, replyTo,
    problems: ['Guest G003 (row 4): email is missing.', 'venue_capacity must be a whole number above 0 (found "forty").'],
  });
  return new NextResponse(html ?? 'no design for this kind', { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
