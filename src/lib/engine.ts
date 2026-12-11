import { allocate } from './allocate';
import { renderEmailHtml } from './emailHtml';
import { CONFIG } from './config';
import * as T from './emails';
import type { EmailGateway, IncomingEmail } from './email/gateway';
import { stripQuoted, type ReplyParser } from './gemini';
import { applyReply, looksLikeOptOut } from './replyRules';
import type { Store } from './store';
import type { GuestRow, OutKind, ParsedEvent, ParsedGuest, ReplyParse, RunRow } from './types';

export interface Deps {
  store: Store;
  gateway: EmailGateway;
  parser: ReplyParser;
  now: () => Date;
  /** Live app only: never email reserved test domains (example.com, *.test, ...); record the email as not sent. */
  skipTestAddresses?: boolean;
}

/** An outbound row that needs no more attempts: sent, or deliberately not sent to a test address. */
const done = (status?: string) => status === 'sent' || status === 'skipped_test_address';

/** Domains that can never receive mail (RFC 2606 / 6761). */
export const isTestAddress = (email: string) =>
  /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|example|test|invalid|localhost)$/i.test(email.trim());

const MAX_ATTEMPTS = CONFIG.MAX_SEND_ATTEMPTS;
const LOCK_MS = 55_000;
const BUDGET_MS = 40_000;
const CHUNK = 5;

export const BOUNCE_NOTE = 'bounce: this address could not receive mail';
/** Delivery-failure notices from mail servers (not guest replies). */
export const isBounce = (m: { from: string; subject: string }) =>
  /mailer-daemon|postmaster|mail delivery (sub)?system/i.test(m.from) ||
  /(delivery status notification \(failure\)|undeliverable|undelivered mail|returned mail|delivery (has )?failed|address not found|mail delivery failed)/i.test(m.subject);

/** The recipient(s) a delivery-failure notice says could not be reached (Gmail and standard DSN wording). */
export function failedRecipients(text: string): string[] {
  const out = new Set<string>();
  const res = [
    /x-failed-recipients:\s*([^\s,;]+@[^\s,;>]+)/gi,
    /final-recipient:\s*rfc822;\s*<?([^\s,;>]+@[^\s,;>]+)/gi,
    /original-recipient:\s*rfc822;\s*<?([^\s,;>]+@[^\s,;>]+)/gi,
    /(?:wasn'?t|was not|could not be|couldn'?t be) delivered to\s+<?([^\s<>]+@[^\s<>]+)/gi,
  ];
  for (const re of res) for (const m of text.matchAll(re)) out.add(m[1].toLowerCase().replace(/[>.,;:)]+$/, ''));
  return [...out];
}

const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const emailOf = (header: string) => (/<([^>]+)>/.exec(header)?.[1] ?? header).trim().toLowerCase();

export async function startRun(deps: Deps, event: ParsedEvent, guests: ParsedGuest[]): Promise<RunRow> {
  const now = deps.now();
  const runId = crypto.randomUUID();
  const run: RunRow = {
    runId,
    eventId: event.eventId,
    name: event.name,
    capacity: event.capacity,
    hostEmail: event.hostEmail,
    reminderGapMin: event.reminderGapMin,
    windowMin: event.windowMin,
    status: 'RUNNING',
    // The RSVP window starts when the upload is accepted (invitations go out in the same request).
    firstEmailAt: now,
    closesAt: addMin(now, event.windowMin),
    finalSentAt: null,
    lockUntil: null,
    createdAt: now,
  };
  const rows: GuestRow[] = guests.map((g, i) => ({
    runId,
    guestId: g.guestId,
    name: g.name,
    email: g.email,
    vip: g.vip,
    order: i,
    answer: 'NONE',
    plusOnes: 0,
    dietary: [],
    decidedAt: null,
    remindersSent: 0,
    clarifySent: false,
    invited: false,
    lastEmailedAt: null,
    finalStatus: null,
    seats: 0,
  }));
  await deps.store.createRun(run, rows);
  await deps.store.audit(runId, 'run_started', { eventId: event.eventId, guests: rows.length, closesAt: run.closesAt!.toISOString() }, now);
  await processRun(deps, runId);
  return (await deps.store.getRun(runId))!;
}

/** Sends one email at most once. Retries a failed send up to MAX_ATTEMPTS. Only guests and the event host may be emailed. */
async function sendOne(
  deps: Deps,
  run: RunRow,
  allowed: Set<string>,
  o: { key: string; kind: OutKind; guestId: string | null; to: string; subject: string; text: string; replyTo?: string; threadWith?: string; guest?: GuestRow },
): Promise<'sent' | 'skipped' | 'failed'> {
  if (!allowed.has(o.to.toLowerCase())) throw new Error(`blocked: ${o.to} is not a guest or the host of this event`);
  if (!o.subject.startsWith(`[${run.eventId}]`)) throw new Error('every subject must start with the event ID');
  const existing = await deps.store.getOutbound(run.runId, o.key);
  if (existing && (done(existing.status) || existing.attempts >= MAX_ATTEMPTS)) return 'skipped';
  const base = {
    runId: run.runId, key: o.key, kind: o.kind, guestId: o.guestId, to: o.to, subject: o.subject, body: o.text,
    attempts: (existing?.attempts ?? 0) + 1, providerId: null as string | null, error: null as string | null,
  };
  if (deps.skipTestAddresses && isTestAddress(o.to)) {
    // Recorded (so the flow carries on and the status page shows it) but never handed to Gmail.
    await deps.store.saveOutbound({ ...base, status: 'skipped_test_address', error: 'reserved test domain: cannot receive mail' });
    return 'sent';
  }
  await deps.store.saveOutbound({ ...base, status: 'queued' });
  try {
    let html: string | undefined;
    try { html = renderEmailHtml({ kind: o.kind, run, guest: o.guest, subject: o.subject, text: o.text, replyTo: o.replyTo }); } catch { html = undefined; /* plain text still goes out */ }
    const r = await deps.gateway.send({ to: o.to, subject: o.subject, text: o.text, html, replyTo: o.replyTo, threadWith: o.threadWith });
    await deps.store.saveOutbound({ ...base, status: 'sent', providerId: r.providerId });
    return 'sent';
  } catch (e) {
    await deps.store.saveOutbound({ ...base, status: 'failed', error: e instanceof Error ? e.message : String(e) });
    return 'failed';
  }
}

async function mailGuest(deps: Deps, run: RunRow, allowed: Set<string>, g: GuestRow, key: string, kind: OutKind, tpl: { subject: string; text: string }, threadWith?: string) {
  if (g.bounced && kind !== 'INVITE') return 'skipped' as const; // the address bounced: stop emailing it
  const res = await sendOne(deps, run, allowed, {
    key, kind, guestId: g.guestId, to: g.email, subject: tpl.subject, text: tpl.text,
    replyTo: T.tagAddress(deps.gateway.address(), run.eventId, g.guestId), threadWith, guest: g,
  });
  if (res === 'sent') {
    const at = deps.now();
    g.lastEmailedAt = at;
    await deps.store.updateGuest(run.runId, g.guestId, { lastEmailedAt: at });
  }
  return res;
}

export async function processRun(deps: Deps, runId: string): Promise<void> {
  const { store } = deps;
  const first = await store.getRun(runId);
  if (!first || first.status !== 'RUNNING') return;
  const t0 = deps.now();
  if (!(await store.tryLock(runId, t0, new Date(t0.getTime() + LOCK_MS)))) return;
  const started = Date.now();
  try {
    let run = (await store.getRun(runId))!;
    const guests = await store.listGuests(runId);
    const bounced = new Set((await store.listInbound(runId)).filter((i) => i.note === BOUNCE_NOTE).map((i) => i.guestId));
    for (const g of guests) if (bounced.has(g.guestId)) g.bounced = true;
    const byId = new Map(guests.map((g) => [g.guestId, g]));
    const allowed = new Set<string>([run.hostEmail.toLowerCase(), ...guests.map((g) => g.email.toLowerCase())]);

    // 1. Invites (idempotent: a guest already invited is skipped)
    const toInvite = guests.filter((g) => !g.invited);
    for (let i = 0; i < toInvite.length; i += CHUNK) {
      if (Date.now() - started > BUDGET_MS) break;
      await Promise.all(
        toInvite.slice(i, i + CHUNK).map(async (g) => {
          const res = await mailGuest(deps, run, allowed, g, `${g.guestId}:INVITE`, 'INVITE', T.invite(run, g));
          if (res === 'sent' || (res === 'skipped' && done((await store.getOutbound(runId, `${g.guestId}:INVITE`))?.status))) {
            g.invited = true;
            await store.updateGuest(runId, g.guestId, { invited: true });
          }
        }),
      );
    }
    if (!run.firstEmailAt && guests.some((g) => g.invited)) {
      const at = deps.now();
      await store.updateRun(runId, { firstEmailAt: at, closesAt: addMin(at, run.windowMin) });
      await store.audit(runId, 'window_started', { closesAt: addMin(at, run.windowMin).toISOString() }, at);
      run = (await store.getRun(runId))!;
    }
    if (!guests.some((g) => g.invited)) {
      // No invitation could be delivered to anyone and every retry is used up: stop the event.
      const invites = await Promise.all(guests.map((g) => store.getOutbound(runId, `${g.guestId}:INVITE`)));
      if (guests.length && invites.every((o) => o && o.status === 'failed' && o.attempts >= MAX_ATTEMPTS)) {
        const at = deps.now();
        await store.updateRun(runId, { status: 'CLOSED' });
        await store.audit(runId, 'run_stopped', { reason: `no invitation could be sent: ${invites[0]?.error ?? 'unknown error'}` }, at);
      }
      return;
    }
    if (!run.closesAt) return;

    // 2. Replies
    for (const m of await store.listUnprocessedInbound(runId)) {
      if (Date.now() - started > BUDGET_MS) break;
      const at = deps.now();
      if (m.receivedAt.getTime() > run.closesAt.getTime()) {
        await store.updateInbound(m.id, { processed: true, note: 'arrived after the window closed: not counted' });
        continue;
      }
      const g = m.guestId ? byId.get(m.guestId) : undefined;
      if (!g) { await store.updateInbound(m.id, { processed: true, note: 'no matching guest' }); continue; }
      const text = stripQuoted(m.body);
      const optOut = looksLikeOptOut(text);
      // Answers from the RSVP page arrive already structured; emails are read by the parser.
      const parsed = optOut ? null : ((m.parsed as ReplyParse | null) ?? (await deps.parser(text)));
      if (!parsed && !optOut) {
        if (at.getTime() >= run.closesAt.getTime()) await store.updateInbound(m.id, { processed: true, note: 'could not be read before close: not counted' });
        continue; // otherwise retried on the next tick
      }
      const outcome = applyReply(g, parsed, text, m.receivedAt);
      Object.assign(g, outcome.patch);
      if (Object.keys(outcome.patch).length) await store.updateGuest(runId, g.guestId, outcome.patch);
      // Every reply gets one threaded answer (keyed by the reply). A clear "no" gets one short
      // acknowledgement and no further emails; an opt-out ("stop emailing me") gets nothing at all.
      // Answers from the RSVP page are threaded under the invitation.
      const thread = m.providerId.startsWith('form-') ? (await store.getOutbound(runId, `${g.guestId}:INVITE`))?.providerId ?? undefined : m.providerId;
      if (outcome.sendClarify) await mailGuest(deps, run, allowed, g, `${g.guestId}:CLARIFY`, 'CLARIFY', T.clarify(run, g), thread);
      else if (g.answer === 'YES') await mailGuest(deps, run, allowed, g, `${g.guestId}:CONFIRM:${m.id}`, 'CONFIRM', T.confirm(run, g), thread);
      else if (g.answer === 'NO' && outcome.reason === 'declined') await mailGuest(deps, run, allowed, g, `${g.guestId}:DECLINE_ACK:${m.id}`, 'DECLINE_ACK', T.declineAck(run, g), thread);
      else if (g.answer === 'UNCLEAR_FINAL') await mailGuest(deps, run, allowed, g, `${g.guestId}:NOTE:${m.id}`, 'NOTE', T.notCounted(run, g), thread);
      await store.updateInbound(m.id, { processed: true, note: outcome.reason, parsed });
      await store.audit(runId, 'reply', { guestId: g.guestId, outcome: outcome.reason }, at);
    }

    // 3. Reminders (only before the window closes; at most two; only for guests who have not replied)
    const t = deps.now();
    if (t.getTime() < run.closesAt.getTime()) {
      const gapMs = run.reminderGapMin * 60_000;
      for (const g of guests) {
        if (!g.invited || g.answer !== 'NONE' || g.remindersSent >= CONFIG.MAX_REMINDERS || !g.lastEmailedAt) continue;
        if (t.getTime() < g.lastEmailedAt.getTime() + gapMs) continue;
        const n = (g.remindersSent + 1) as 1 | 2;
        const inviteId = (await store.getOutbound(runId, `${g.guestId}:INVITE`))?.providerId ?? undefined;
        const res = await mailGuest(deps, run, allowed, g, `${g.guestId}:REMINDER_${n}`, n === 1 ? 'REMINDER_1' : 'REMINDER_2', T.reminder(run, g, n), inviteId);
        if (res === 'sent') {
          g.remindersSent = n;
          await store.updateGuest(runId, g.guestId, { remindersSent: n });
          await store.audit(runId, 'reminder', { guestId: g.guestId, n }, deps.now());
        }
      }
    }

    // 4. Close
    if (deps.now().getTime() >= run.closesAt.getTime()) await closeRun(deps, run, guests, allowed);
  } finally {
    await store.unlock(runId);
  }
}

async function closeRun(deps: Deps, run: RunRow, guests: GuestRow[], allowed: Set<string>) {
  const { store } = deps;
  // A guest asked to clarify who never answered gave no usable reply: NO_REPLY (allocate), escalated if VIP.
  const alloc = allocate(guests, run.capacity);
  for (const g of guests) {
    const s = alloc.statuses.get(g.guestId)!;
    g.finalStatus = s.status;
    g.seats = s.seats;
    await store.updateGuest(run.runId, g.guestId, { answer: g.answer, finalStatus: s.status, seats: s.seats });
  }

  // VIPs who never replied: the host hears about each one separately
  for (const g of guests.filter((x) => x.vip && (x.answer === 'NONE' || x.answer === 'CLARIFYING'))) {
    const tpl = T.escalation(run, g);
    await sendOne(deps, run, allowed, { key: `${g.guestId}:ESCALATION`, kind: 'ESCALATION', guestId: g.guestId, to: run.hostEmail, subject: tpl.subject, text: tpl.text, guest: g });
  }
  const fin = T.finalHeadcount(run, guests, alloc);
  await sendOne(deps, run, allowed, { key: 'FINAL', kind: 'FINAL', guestId: null, to: run.hostEmail, subject: fin.subject, text: fin.text });
  // Then tell every seated guest they're confirmed and every waitlisted guest they're on the waitlist.
  for (const g of guests.filter((x) => x.finalStatus === 'ATTENDING' && x.answer !== 'OPT_OUT')) {
    await mailGuest(deps, run, allowed, g, `${g.guestId}:SEATED`, 'SEATED', T.seated(run, g));
  }
  for (const g of guests.filter((x) => x.finalStatus === 'WAITLISTED' && x.answer !== 'OPT_OUT')) {
    await mailGuest(deps, run, allowed, g, `${g.guestId}:WAITLIST`, 'WAITLIST', T.waitlist(run, g));
  }
  const finalRow = await store.getOutbound(run.runId, 'FINAL');
  if (done(finalRow?.status)) {
    const at = deps.now();
    await store.updateRun(run.runId, { status: 'CLOSED', finalSentAt: at });
    await store.audit(run.runId, 'run_closed', { totalHeadcount: alloc.totalHeadcount }, at);
  }
}

/** Store an incoming email and tie it to a guest. Returns the run it belongs to, if any. */
/**
 * Adds one guest to a live event (from the dashboard) and invites them straight away.
 * Same rules as the file: valid unique email; the guest gets the next free ID (G005, …).
 */
export async function addGuestToRun(
  deps: Deps, runId: string, input: { name?: string; email: string; vip?: boolean },
): Promise<{ ok: true; guest: GuestRow; invited: boolean } | { ok: false; status: number; error: string }> {
  const { store } = deps;
  const run = await store.getRun(runId);
  if (!run) return { ok: false, status: 404, error: 'No such event.' };
  if (run.status !== 'RUNNING') return { ok: false, status: 409, error: 'This event is no longer collecting RSVPs, so guests cannot be added.' };
  if (run.closesAt && deps.now().getTime() >= run.closesAt.getTime()) return { ok: false, status: 409, error: 'The RSVP window has closed.' };
  const email = (input.email ?? '').trim();
  if (!/^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/.test(email)) return { ok: false, status: 400, error: `"${email}" is not a valid email address.` };
  const guests = await store.listGuests(runId);
  if (guests.some((g) => g.email.toLowerCase() === email.toLowerCase())) return { ok: false, status: 409, error: `${email} is already on this guest list.` };
  if (guests.length >= CONFIG.MAX_GUESTS) return { ok: false, status: 409, error: `The guest list is full (${CONFIG.MAX_GUESTS}).` };
  const nums = guests.map((g) => Number(/^G(\d+)$/i.exec(g.guestId)?.[1] ?? 0));
  const next = Math.max(0, ...nums) + 1;
  let guestId = `G${String(next).padStart(3, '0')}`;
  while (guests.some((g) => g.guestId === guestId)) guestId = `G${String(Number(guestId.slice(1)) + 1).padStart(3, '0')}`;
  const guest: GuestRow = {
    runId, guestId, name: (input.name ?? '').trim(), email, vip: !!input.vip, order: Math.max(-1, ...guests.map((g) => g.order)) + 1,
    answer: 'NONE', plusOnes: 0, dietary: [], decidedAt: null, remindersSent: 0, clarifySent: false, invited: false,
    lastEmailedAt: null, finalStatus: null, seats: 0,
  };
  await store.addGuest(guest);
  await store.audit(runId, 'guest_added', { guestId, email, vip: guest.vip }, deps.now());
  await processRun(deps, runId); // sends the invitation now (locked + once-only, like any tick)
  const after = (await store.listGuests(runId)).find((g) => g.guestId === guestId) ?? guest;
  return { ok: true, guest: after, invited: after.invited };
}

export async function receiveEmail(deps: Deps, m: IncomingEmail, runs?: RunRow[]): Promise<{ runId: string | null }> {
  const { store } = deps;
  if (await store.hasInbound(m.providerId)) return { runId: null };
  const sender = emailOf(m.from);
  // Mail from the desk's own address is normally the desk's own email. The one exception: a guest on the
  // list whose email IS the desk's address, replying to their tagged reply address (desk+EV-01.G001@…).
  let ownGuestReply = false;
  if (sender === deps.gateway.address().toLowerCase()) {
    const tag = T.parseTag(m.to);
    if (tag) {
      for (const r of await store.listRunning()) {
        if (r.eventId !== tag.eventId) continue;
        const g = (await store.listGuests(r.runId)).find((x) => x.guestId === tag.guestId);
        if (g && g.email.toLowerCase() === sender) ownGuestReply = true;
      }
    }
  }
  if (sender === deps.gateway.address().toLowerCase() && !ownGuestReply) {
    // Remember it so it is not downloaded again.
    await store.addInbound({ id: crypto.randomUUID(), runId: null, guestId: null, providerId: m.providerId, from: m.from, to: m.to, subject: m.subject, body: '', receivedAt: m.receivedAt, processed: true, note: "from the desk's own address: ignored", parsed: null });
    return { runId: null };
  }
  const running = runs ?? (await store.listRunning());
  const newest = (rs: RunRow[]) => rs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

  // Bounce notice: tie it to the guest whose address failed, log it, and never treat it as an RSVP.
  if (isBounce(m)) {
    const text = `${m.subject}\n${m.body}`.toLowerCase();
    const failed = failedRecipients(text);
    const desk = deps.gateway.address().toLowerCase();
    for (const r of [...running].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
      const guests = await store.listGuests(r.runId);
      // The address the notice says failed wins. Otherwise any guest address quoted in the notice, but never the
      // desk's own address: a bounce quotes the original email, whose sender is the desk.
      const g = failed.length
        ? guests.find((x) => failed.includes(x.email.toLowerCase()))
        : guests.find((x) => x.email.toLowerCase() !== desk && text.includes(x.email.toLowerCase()));
      if (g) {
        await store.addInbound({ id: crypto.randomUUID(), runId: r.runId, guestId: g.guestId, providerId: m.providerId, from: m.from, to: m.to, subject: m.subject, body: m.body.slice(0, 4000), receivedAt: m.receivedAt, processed: true, note: BOUNCE_NOTE, parsed: null });
        await store.audit(r.runId, 'bounce', { guestId: g.guestId, email: g.email }, deps.now());
        return { runId: r.runId };
      }
    }
    await store.addInbound({ id: crypto.randomUUID(), runId: null, guestId: null, providerId: m.providerId, from: m.from, to: m.to, subject: m.subject, body: m.body.slice(0, 4000), receivedAt: m.receivedAt, processed: true, note: 'bounce for an address not in any live event: ignored', parsed: null });
    return { runId: null };
  }

  let run: RunRow | undefined;
  let guest: GuestRow | undefined;
  let note: string | null = null;

  const tag = T.parseTag(m.to);
  if (tag) {
    run = newest(running.filter((r) => r.eventId === tag.eventId));
    if (run) guest = (await store.listGuests(run.runId)).find((g) => g.guestId === tag.guestId);
  }
  if (!guest) {
    const subjId = /\[([A-Za-z0-9_-]+)\]/.exec(m.subject)?.[1];
    const cands = subjId ? running.filter((r) => r.eventId === subjId) : [];
    run = newest(cands);
    if (run) guest = (await store.listGuests(run.runId)).find((g) => g.email.toLowerCase() === sender);
  }
  if (!guest) {
    const hits: { r: RunRow; g: GuestRow }[] = [];
    for (const r of running) for (const g of await store.listGuests(r.runId)) if (g.email.toLowerCase() === sender) hits.push({ r, g });
    if (hits.length === 1) { run = hits[0].r; guest = hits[0].g; }
  }
  if (guest && guest.email.toLowerCase() !== sender) note = `matched by reply address; sent from ${sender}`;
  await store.addInbound({
    id: crypto.randomUUID(), runId: guest ? run!.runId : null, guestId: guest ? guest.guestId : null,
    providerId: m.providerId, from: m.from, to: m.to, subject: m.subject, body: m.body, receivedAt: m.receivedAt,
    processed: !guest, note: guest ? note : 'sender matches no guest: ignored', parsed: null,
  });
  return { runId: guest ? run!.runId : null };
}

export async function ingest(deps: Deps): Promise<number> {
  const runs = await deps.store.listRunning();
  if (!runs.length) return 0;
  const since = new Date(Math.min(...runs.map((r) => r.createdAt.getTime())) - 5 * 60_000);
  let stored = 0;
  const started = Date.now();
  for (const id of await deps.gateway.listInboundIds(since)) {
    if (Date.now() - started > 20_000) break; // leave the rest for the next tick
    if (await deps.store.hasInbound(id)) continue;
    const m = await deps.gateway.getInbound(id);
    if (!m) continue;
    const res = await receiveEmail(deps, m, runs);
    if (res.runId) stored++;
  }
  return stored;
}

export async function tick(deps: Deps): Promise<{ runs: number; replies: number }> {
  const replies = await ingest(deps);
  const runs = await deps.store.listRunning();
  for (const r of runs) await processRun(deps, r.runId);
  return { runs: runs.length, replies };
}
