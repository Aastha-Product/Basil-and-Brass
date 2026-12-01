import { allocate, seatingQueue } from './allocate';
import { stripQuoted } from './gemini';
import type { Store } from './store';
import type { GuestRow, InboundRow, OutboundRow, RunRow } from './types';

/** Plain-language status of one guest, used on the dashboard and the event page. */
export function guestState(g: GuestRow, run: RunRow): string {
  if (g.finalStatus) return g.finalStatus;
  if (g.answer === 'YES') return 'ATTENDING (pending seating)';
  if (g.answer === 'NO') return 'DECLINED';
  if (g.answer === 'OPT_OUT') return 'OPTED OUT';
  if (g.answer === 'CLARIFYING') return 'CLARIFYING';
  if (g.answer === 'UNCLEAR_FINAL') return 'UNCLEAR (not attending)';
  return run.status === 'CLOSED' ? 'NO_REPLY' : 'AWAITING';
}

const REPLY_ORDER = ['SEATED', 'WAITLIST', 'DECLINE_ACK', 'NOTE', 'CONFIRM', 'CLARIFY', 'REMINDER_2', 'REMINDER_1', 'INVITE'];
const label: Record<string, string> = {
  INVITE: 'Invitation', REMINDER_1: 'Reminder 1', REMINDER_2: 'Reminder 2', CLARIFY: 'Clarifying question',
  CONFIRM: 'Acknowledged', DECLINE_ACK: 'Decline noted', SEATED: "You're confirmed", NOTE: 'Not-counted note', WAITLIST: 'Waitlist notice', FINAL: 'Final headcount', ESCALATION: 'VIP escalation',
};
const statusText = (o: OutboundRow) =>
  o.status === 'sent' ? 'sent' : o.status === 'skipped_test_address' ? 'not sent: test address' : o.status === 'failed' ? `failed (attempt ${o.attempts} of 3)` : o.status;

export function counts(run: RunRow, guests: GuestRow[]) {
  const by = (f: (g: GuestRow) => boolean) => guests.filter(f).length;
  const attendingGuests = guests.filter((g) => (g.finalStatus ? g.finalStatus === 'ATTENDING' : g.answer === 'YES'));
  return {
    invited: by((g) => g.invited),
    total: guests.length,
    replied: by((g) => g.answer !== 'NONE'),
    attending: attendingGuests.length,
    seats: attendingGuests.reduce((n, g) => n + (g.finalStatus ? g.seats : 1 + g.plusOnes), 0),
    capacity: run.capacity,
    awaiting: by((g) => g.answer === 'NONE'),
    clarifying: by((g) => g.answer === 'CLARIFYING'),
    out: by((g) => ['NO', 'OPT_OUT', 'UNCLEAR_FINAL'].includes(g.answer)),
    waitlisted: by((g) => g.finalStatus === 'WAITLISTED'),
    vipSilent: guests.filter((g) => g.vip && g.answer === 'NONE').map((g) => ({ guestId: g.guestId, name: g.name })),
  };
}

const runView = (r: RunRow) => ({
  runId: r.runId, eventId: r.eventId, name: r.name, status: r.status, capacity: r.capacity, hostEmail: r.hostEmail,
  reminderGapMin: r.reminderGapMin, windowMin: r.windowMin, createdAt: r.createdAt, closesAt: r.closesAt, finalSentAt: r.finalSentAt,
});

/** Everything the event page shows. */
export async function eventDetail(store: Store, run: RunRow) {
  const [guests, outbound, inbound, audit] = await Promise.all([
    store.listGuests(run.runId), store.listOutbound(run.runId), store.listInbound(run.runId), store.listAudit(run.runId),
  ]);
  const lastReply = (id: string) => inbound.filter((i) => i.guestId === id && !String(i.note ?? '').startsWith('bounce')).sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime())[0];
  const ourReply = (id: string) => {
    const mine = outbound.filter((o) => o.guestId === id);
    for (const k of REPLY_ORDER) {
      const o = mine.filter((x) => x.kind === k).pop();
      if (o) return { kind: label[k] ?? k, subject: o.subject, body: o.body, status: statusText(o) };
    }
    return null;
  };
  return {
    run: runView(run),
    counts: counts(run, guests),
    guests: guests.sort((a, b) => a.order - b.order).map((g) => {
      const r = lastReply(g.guestId);
      return {
        guestId: g.guestId, name: g.name, email: g.email, vip: g.vip, state: guestState(g, run), answer: g.answer, bounced: inbound.some((i) => i.guestId === g.guestId && String(i.note ?? '').startsWith('bounce')),
        plusOnes: g.plusOnes, dietary: g.dietary, seats: g.seats, finalStatus: g.finalStatus, remindersSent: g.remindersSent, lastEmailedAt: g.lastEmailedAt, invited: g.invited,
        theirWords: r ? stripQuoted(r.body).slice(0, 400) : null, repliedAt: r?.receivedAt ?? null,
        ourReply: ourReply(g.guestId),
      };
    }),
    hostEmails: outbound.filter((o) => o.kind === 'FINAL' || o.kind === 'ESCALATION').map((o) => ({ kind: label[o.kind], to: o.to, subject: o.subject, body: o.body, status: statusText(o) })),
    activity: audit.slice(-60).reverse(),
    emailsSent: outbound.filter((o) => o.status === 'sent').length,
    emailsFailed: outbound.filter((o) => o.status === 'failed').length,
  };
}

/** The home dashboard: recent events, what needs the host, and the reply feed. */
export async function dashboard(store: Store) {
  const runs = await store.listRecentRuns(50); // every past run stays listed (nothing is deleted)
  const events: Array<ReturnType<typeof runView> & { counts: ReturnType<typeof counts>; outcome: { attending: number; waitlisted: number; declined: number; noReply: number }; diet: [string, number][] }> = [];
  const attention: { kind: string; eventId: string; runId: string; text: string }[] = [];
  const feed: { eventId: string; runId: string; guestId: string; name: string; at: Date; words: string; note: string | null; ourReply: string | null; ourReplyStatus: string | null; ourReplyFull: string | null; ourReplyKind: string | null; via: 'email' | 'rsvp page' }[] = [];
  // "Needs your call" covers live events and the most recent finished one, not every old run.
  const latestDone = runs.find((r) => r.status !== 'RUNNING')?.runId;

  for (const run of runs) {
    const [guests, inbound, outbound] = await Promise.all([store.listGuests(run.runId), store.listInbound(run.runId), store.listOutbound(run.runId)]);
    const c = counts(run, guests);
    const fin = (s: string) => guests.filter((g) => g.finalStatus === s).length;
    const diet = new Map<string, number>();
    for (const g of guests) if (g.finalStatus ? g.finalStatus === 'ATTENDING' : g.answer === 'YES') for (const x of g.dietary) diet.set(x, (diet.get(x) ?? 0) + 1);
    events.push({ ...runView(run), counts: c, outcome: { attending: fin('ATTENDING'), waitlisted: fin('WAITLISTED'), declined: fin('DECLINED'), noReply: fin('NO_REPLY') }, diet: [...diet.entries()].sort((a, b) => b[1] - a[1]) });
    const relevant = run.status === 'RUNNING' || run.runId === latestDone;
    if (relevant) {
      for (const v of c.vipSilent) {
        attention.push(run.status === 'RUNNING'
          ? { kind: 'VIP silent', eventId: run.eventId, runId: run.runId, text: `${v.name} (${v.guestId}) hasn't replied. If they stay silent, the host gets an escalation email when RSVPs close.` }
          : { kind: 'VIP escalated', eventId: run.eventId, runId: run.runId, text: `${v.name} (${v.guestId}) never replied, so they are not counted. The escalation email went to the host.` });
      }
      if (run.status === 'RUNNING' && c.clarifying) attention.push({ kind: 'Clarifying', eventId: run.eventId, runId: run.runId, text: `${c.clarifying} guest(s) were asked to clarify an unclear reply.` });
      const failed = outbound.filter((o) => o.status === 'failed').length;
      if (failed) attention.push({ kind: 'Email failed', eventId: run.eventId, runId: run.runId, text: `${failed} email(s) failed to send. Open the event to see why.` });
    }

    const byId = new Map(guests.map((g) => [g.guestId, g]));
    const bouncedIds = new Set(inbound.filter((i) => i.guestId && String(i.note ?? '').startsWith('bounce')).map((i) => i.guestId!));
    if (relevant) for (const id of bouncedIds) {
      const g = guests.find((x) => x.guestId === id);
      attention.push({ kind: 'Email bounced', eventId: run.eventId, runId: run.runId, text: `${g?.name || id} (${id}): ${g?.email ?? 'this address'} could not receive mail. Check the address; the desk stopped emailing it.` });
    }
    for (const m of inbound.filter((i: InboundRow) => i.guestId && !String(i.note ?? '').startsWith('bounce'))) {
      const g = byId.get(m.guestId!);
      const reply = outbound.find((o) => o.key === `${m.guestId}:CONFIRM:${m.id}` || o.key === `${m.guestId}:NOTE:${m.id}` || o.key === `${m.guestId}:DECLINE_ACK:${m.id}`)
        ?? (m.note?.startsWith('unclear: asked') ? outbound.find((o) => o.key === `${m.guestId}:CLARIFY`) : undefined);
      // The opening of the desk's answer (skip the greeting and the bullet list).
      const gist = reply ? reply.body.split('\n').map((l) => l.trim()).filter((l) => l && !/^(hello|hi|dear)\b/i.test(l) && !l.startsWith('-')).slice(0, 2).join(' ').slice(0, 260) : null;
      feed.push({
        eventId: run.eventId, runId: run.runId, guestId: m.guestId!, name: g?.name ?? m.guestId!, at: m.receivedAt, words: stripQuoted(m.body).slice(0, 300), note: m.note,
        ourReply: gist, ourReplyStatus: reply ? statusText(reply) : null,
        ourReplyFull: reply ? reply.body : null, ourReplyKind: reply ? label[reply.kind] ?? reply.kind : null, via: m.providerId.startsWith('form-') ? 'rsvp page' : 'email',
      });
    }
  }
  feed.sort((a, b) => b.at.getTime() - a.at.getTime());
  const live = events.filter((e) => e.status === 'RUNNING');
  return {
    totals: {
      liveEvents: live.length,
      invited: live.reduce((n, e) => n + e.counts.invited, 0),
      attending: live.reduce((n, e) => n + e.counts.attending, 0),
      seats: live.reduce((n, e) => n + e.counts.seats, 0),
      capacity: live.reduce((n, e) => n + e.counts.capacity, 0),
      awaiting: live.reduce((n, e) => n + e.counts.awaiting, 0),
      replied: live.reduce((n, e) => n + e.counts.replied, 0),
      total: live.reduce((n, e) => n + e.counts.total, 0),
      headcountsDelivered: events.filter((e) => e.finalSentAt).length,
    },
    events, attention, feed: feed.slice(0, 30),
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
  };
}

/** Everything the Events, Guests and Reports pages need, in one read. */
export async function overview(store: Store) {
  const runs = await store.listRecentRuns(100);
  const latestDone = runs.find((r) => r.status !== 'RUNNING')?.runId;
  const out = [];
  for (const run of runs) {
    const [guests, inbound, outbound] = await Promise.all([store.listGuests(run.runId), store.listInbound(run.runId), store.listOutbound(run.runId)]);
    const c = counts(run, guests);
    const real = inbound.filter((i) => i.guestId && !String(i.note ?? '').startsWith('bounce'));
    const bounced = new Set(inbound.filter((i) => i.guestId && String(i.note ?? '').startsWith('bounce')).map((i) => i.guestId!));
    const start = (run.firstEmailAt ?? run.createdAt).getTime();
    const firstReply = new Map<string, InboundRow>();
    const lastReply = new Map<string, InboundRow>();
    for (const m of [...real].sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime())) {
      if (!firstReply.has(m.guestId!)) firstReply.set(m.guestId!, m);
      lastReply.set(m.guestId!, m);
    }
    const diet = new Map<string, number>();
    for (const g of guests) if (g.finalStatus ? g.finalStatus === 'ATTENDING' : g.answer === 'YES') for (const x of g.dietary) diet.set(x, (diet.get(x) ?? 0) + 1);
    const failed = outbound.filter((o) => o.status === 'failed').length;
    const relevant = run.status === 'RUNNING' || run.runId === latestDone;
    const needsYou = relevant && (c.vipSilent.length > 0 || (run.status === 'RUNNING' && c.clarifying > 0) || failed > 0 || bounced.size > 0);
    // Seating queue: the real result once closed, a live projection ("if it closed now") while running.
    const proj = run.status === 'RUNNING' ? allocate(guests, run.capacity).statuses : null;
    let used = 0;
    const queue = seatingQueue(guests).map((g, i) => {
      const party = 1 + Math.max(0, g.plusOnes);
      const status = proj ? proj.get(g.guestId)?.status ?? 'WAITLISTED' : g.finalStatus ?? 'WAITLISTED';
      if (status === 'ATTENDING') used += party;
      return { rank: i + 1, guestId: g.guestId, name: g.name, email: g.email, vip: g.vip, party, decidedAt: g.decidedAt, status, seatsUsedAfter: used, dietary: g.dietary };
    });
    const inbox = inbound.filter((m) => m.guestId).map((m) => {
      const g = guests.find((x) => x.guestId === m.guestId);
      const reply = outbound.find((o) => o.key === `${m.guestId}:CONFIRM:${m.id}` || o.key === `${m.guestId}:NOTE:${m.id}` || o.key === `${m.guestId}:DECLINE_ACK:${m.id}`)
        ?? (m.note?.startsWith('unclear: asked') ? outbound.find((o) => o.key === `${m.guestId}:CLARIFY`) : undefined);
      const p = (m.parsed ?? null) as { intent?: string; plusOnes?: number; plusOnesVague?: boolean; dietary?: string[]; confidence?: number; reader?: string } | null;
      return {
        id: m.id, guestId: m.guestId, name: g?.name ?? m.guestId, from: m.from, vip: g?.vip ?? false, receivedAt: m.receivedAt, subject: m.subject,
        words: stripQuoted(m.body).slice(0, 500), note: m.note, processed: m.processed, bounce: String(m.note ?? '').startsWith('bounce'),
        parsed: p ? { intent: p.intent, plusOnes: p.plusOnes, vague: p.plusOnesVague, dietary: p.dietary, confidence: p.confidence, reader: p.reader ?? null } : null,
        ourReply: reply ? { kind: label[reply.kind] ?? reply.kind, status: statusText(reply), text: reply.body } : null,
      };
    });
    out.push({
      ...runView(run), counts: c, needsYou, failed, queue, inbox,
      remindersSent: outbound.filter((o) => (o.kind === 'REMINDER_1' || o.kind === 'REMINDER_2') && o.status === 'sent').length,
      emailsSent: outbound.filter((o) => o.status === 'sent').length,
      diet: [...diet.entries()].sort((a, b) => b[1] - a[1]),
      guests: guests.sort((a, b) => a.order - b.order).map((g) => {
        const f = firstReply.get(g.guestId); const l = lastReply.get(g.guestId);
        return {
          guestId: g.guestId, name: g.name, email: g.email, vip: g.vip, state: guestState(g, run), answer: g.answer, finalStatus: g.finalStatus,
          plusOnes: g.plusOnes, seats: g.seats, dietary: g.dietary, remindersSent: g.remindersSent, bounced: bounced.has(g.guestId),
          replyMins: f ? Math.max(0, (f.receivedAt.getTime() - start) / 60000) : null,
          words: l ? stripQuoted(l.body).slice(0, 240) : null, repliedAt: l?.receivedAt ?? null,
        };
      }),
    });
  }
  return { runs: out, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' };
}
