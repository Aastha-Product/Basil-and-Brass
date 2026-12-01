import type { GuestRow, RunRow } from './types';
import type { Allocation } from './allocate';
import { DIET_CATEGORIES } from './replyRules';
import { rsvpUrl } from './rsvpToken';

export const subject = (eventId: string, rest: string) => `[${eventId}] ${rest}`;

/** "5:42 pm, Tue 1 Dec" in India time. */
export const istTime = (d: Date) =>
  d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true, weekday: 'short', day: 'numeric', month: 'short' });

/** Reply-To tag so a reply can be tied to one guest: mailbox+EV-01.G001@domain */
export function tagAddress(base: string, eventId: string, guestId: string): string {
  const [local, domain] = base.split('@');
  return `${local}+${eventId}.${guestId}@${domain}`;
}
export function parseTag(address: string): { eventId: string; guestId: string } | null {
  const m = /\+([^@]+)@/.exec(address);
  if (!m) return null;
  const tag = m[1];
  const dot = tag.lastIndexOf('.');
  if (dot <= 0) return null;
  return { eventId: tag.slice(0, dot), guestId: tag.slice(dot + 1) };
}

export function invite(run: RunRow, g: GuestRow) {
  return {
    subject: subject(run.eventId, `${run.name}: will you join us?`),
    text: `Hello ${g.name},

You are invited to ${run.name}. Please reply to this email and tell us:

1. Are you coming?
2. Are you bringing anyone? If so, how many people?
3. Do you have any dietary requirements?

Answer in two quick steps: ${rsvpUrl(run.runId, g.guestId)}
Or reply in your own words, as soon as you can. If you would rather not hear from us again, just say so and we will stop.

Thank you,
Basil & Brass Events`,
  };
}

export function reminder(run: RunRow, g: GuestRow, n: 1 | 2) {
  return {
    subject: invite(run, g).subject, // same thread as the invitation
    text: `Hello ${g.name},

A quick reminder about ${run.name}. We have not heard from you yet. Please reply to this email and tell us:

1. Are you coming?
2. Are you bringing anyone? If so, how many people?
3. Do you have any dietary requirements?

Answer in two quick steps: ${rsvpUrl(run.runId, g.guestId)}

If you would rather not hear from us again, just say so and we will stop.

Thank you,
Basil & Brass Events`,
  };
}

export function clarify(run: RunRow, g: GuestRow) {
  return {
    subject: invite(run, g).subject,
    text: `Hello ${g.name},

Thank you for getting back to us. We could not tell for certain whether you are coming to ${run.name}, or how many people will join you.

Could you reply with a clear yes or no, and the number of people you are bringing (0 if just you)?

Thank you,
Basil & Brass Events`,
  };
}

/** Reply back to a clear "yes", so the guest knows what we recorded. Seats are decided when the RSVP window closes. */
export function confirm(run: RunRow, g: GuestRow) {
  const party = g.plusOnes > 0 ? `you and ${g.plusOnes} guest${g.plusOnes > 1 ? 's' : ''} (${g.plusOnes + 1} seats)` : 'you (1 seat)';
  const diet = g.dietary.length ? g.dietary.join(', ') : 'none';
  return {
    subject: invite(run, g).subject,
    text: `Thanks ${g.name || 'there'}! Noted: ${g.plusOnes + 1} seat${g.plusOnes ? 's' : ''}${g.dietary.length ? `, ${diet}` : ''}.

We'll confirm your seat when RSVPs close${run.closesAt ? ` at ${istTime(run.closesAt)} IST` : ''}.

What we have recorded:
- Coming: yes
- Party: ${party}
- Dietary requirements: ${diet}

If anything is wrong, just reply to this email with the correction.

Thank you,
Basil & Brass Events`,
  };
}

/** One short answer to a clear "no". After this the guest is never emailed again. */
export function declineAck(run: RunRow, g: GuestRow) {
  return {
    subject: invite(run, g).subject,
    text: `Hello ${g.name || 'there'},

Thank you for letting us know. We are sorry you cannot make it to ${run.name}, and we have noted that you will not be attending.

We will not send you any more reminders about this event. If your plans change before RSVPs close${run.closesAt ? ` (${istTime(run.closesAt)} IST)` : ''}, just reply to this email.

Thank you,
Basil & Brass Events`,
  };
}

/** Answer to a reply that is still unclear after the one clarifying question. */
export function notCounted(run: RunRow, g: GuestRow) {
  return {
    subject: invite(run, g).subject,
    text: `Hello ${g.name || 'there'},

Thank you for writing back. We still could not tell whether you are coming, so for now you are not counted in the headcount for ${run.name}.

If you would like to attend, reply with a clear "yes" and how many people are coming before RSVPs close.

Thank you,
Basil & Brass Events`,
  };
}

/** At close, to every guest who got a seat. */
export function seated(run: RunRow, g: GuestRow) {
  const diet = g.dietary.length ? g.dietary.join(', ') : 'none';
  return {
    subject: subject(run.eventId, "You're confirmed"),
    text: `Hello ${g.name || 'there'},

Good news: your place at ${run.name} is confirmed.

- Seats: ${g.seats} (you${g.plusOnes > 0 ? ` and ${g.plusOnes} guest${g.plusOnes > 1 ? 's' : ''}` : ''})
- Dietary requirements noted: ${diet}

We look forward to seeing you.

Thank you,
Basil & Brass Events`,
  };
}

export function waitlist(run: RunRow, g: GuestRow) {
  return {
    subject: subject(run.eventId, "You're on the waitlist"),
    text: `Hello ${g.name},

Thank you for your reply. ${run.name} is full, so you are on the WAITLIST and we are not able to confirm your seat${g.plusOnes > 0 ? 's' : ''}.

If seats become available we will let you know. Until then, please do not count on a place.

Thank you,
Basil & Brass Events`,
  };
}

/** The exact host report (also returned by GET /api/events/:runId/report). */
export function finalHeadcount(run: RunRow, guests: GuestRow[], alloc: Allocation) {
  const lines = guests
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((g) => {
      const s = alloc.statuses.get(g.guestId)!;
      return `${g.guestId} | ${s.status} | ${s.seats}`;
    });
  const order = (k: string) => { const i = (DIET_CATEGORIES as readonly string[]).indexOf(k); return i < 0 ? 99 : i; };
  const diet = [...alloc.dietary.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]));
  const text = [...lines, '', `Total headcount: ${alloc.totalHeadcount}`, '', 'Dietary requirements:', ...(diet.length ? diet.map(([k, v]) => `${k}: ${v}`) : ['None'])].join('\n');
  return { subject: subject(run.eventId, 'Final headcount'), text };
}

export function escalation(run: RunRow, g: GuestRow) {
  return {
    subject: subject(run.eventId, `ESCALATION [${g.guestId}]`),
    text: `VIP ${g.name} (${g.guestId}, ${g.email}) did not reply before the RSVP window for ${run.name} closed.

This VIP is NOT included in the final headcount. Whether to hold a place for them is your decision.`,
  };
}

export function rejection(eventId: string | null, problems: string[]) {
  return {
    subject: `[${eventId ?? 'NO-EVENT-ID'}] Guest list problem`,
    text: `We could not start this event because the file has problems. No emails were sent to any guest.

${problems.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Please fix the file and upload it again.`,
  };
}
