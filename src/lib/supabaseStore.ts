import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Store } from './store';
import type { GuestRow, InboundRow, OutboundRow, RunRow } from './types';

const d = (v: string | null | undefined) => (v ? new Date(v) : null);
const iso = (v: Date | null | undefined) => (v ? v.toISOString() : null);

/* eslint-disable @typescript-eslint/no-explicit-any */
const runFrom = (r: any): RunRow => ({
  runId: r.run_id, eventId: r.event_id, name: r.name, capacity: r.capacity, hostEmail: r.host_email,
  reminderGapMin: r.reminder_gap_min, windowMin: r.window_min, status: r.status,
  firstEmailAt: d(r.first_email_at), closesAt: d(r.closes_at), finalSentAt: d(r.final_sent_at),
  lockUntil: d(r.lock_until), createdAt: new Date(r.created_at),
});
const runTo = (p: Partial<RunRow>) => {
  const o: Record<string, unknown> = {};
  if (p.runId !== undefined) o.run_id = p.runId;
  if (p.eventId !== undefined) o.event_id = p.eventId;
  if (p.name !== undefined) o.name = p.name;
  if (p.capacity !== undefined) o.capacity = p.capacity;
  if (p.hostEmail !== undefined) o.host_email = p.hostEmail;
  if (p.reminderGapMin !== undefined) o.reminder_gap_min = p.reminderGapMin;
  if (p.windowMin !== undefined) o.window_min = p.windowMin;
  if (p.status !== undefined) o.status = p.status;
  if (p.firstEmailAt !== undefined) o.first_email_at = iso(p.firstEmailAt);
  if (p.closesAt !== undefined) o.closes_at = iso(p.closesAt);
  if (p.finalSentAt !== undefined) o.final_sent_at = iso(p.finalSentAt);
  if (p.lockUntil !== undefined) o.lock_until = iso(p.lockUntil);
  if (p.createdAt !== undefined) o.created_at = iso(p.createdAt);
  return o;
};
const guestFrom = (g: any): GuestRow => ({
  runId: g.run_id, guestId: g.guest_id, name: g.name, email: g.email, vip: g.vip, order: g.sheet_order, answer: g.answer,
  plusOnes: g.plus_ones, dietary: g.dietary ?? [], decidedAt: d(g.decided_at), remindersSent: g.reminders_sent,
  clarifySent: g.clarify_sent, invited: g.invited, lastEmailedAt: d(g.last_emailed_at), finalStatus: g.final_status, seats: g.seats,
});
const guestTo = (p: Partial<GuestRow>) => {
  const o: Record<string, unknown> = {};
  if (p.runId !== undefined) o.run_id = p.runId;
  if (p.guestId !== undefined) o.guest_id = p.guestId;
  if (p.name !== undefined) o.name = p.name;
  if (p.email !== undefined) o.email = p.email;
  if (p.vip !== undefined) o.vip = p.vip;
  if (p.order !== undefined) o.sheet_order = p.order;
  if (p.answer !== undefined) o.answer = p.answer;
  if (p.plusOnes !== undefined) o.plus_ones = p.plusOnes;
  if (p.dietary !== undefined) o.dietary = p.dietary;
  if (p.decidedAt !== undefined) o.decided_at = iso(p.decidedAt);
  if (p.remindersSent !== undefined) o.reminders_sent = p.remindersSent;
  if (p.clarifySent !== undefined) o.clarify_sent = p.clarifySent;
  if (p.invited !== undefined) o.invited = p.invited;
  if (p.lastEmailedAt !== undefined) o.last_emailed_at = iso(p.lastEmailedAt);
  if (p.finalStatus !== undefined) o.final_status = p.finalStatus;
  if (p.seats !== undefined) o.seats = p.seats;
  return o;
};
const outFrom = (o: any): OutboundRow => ({
  runId: o.run_id, key: o.key, kind: o.kind, guestId: o.guest_id, to: o.to_email, subject: o.subject, body: o.body,
  status: o.status, attempts: o.attempts, providerId: o.provider_id, error: o.error,
});
const inFrom = (i: any): InboundRow => ({
  id: i.id, runId: i.run_id, guestId: i.guest_id, providerId: i.provider_id, from: i.from_email, to: i.to_email, subject: i.subject,
  body: i.body, receivedAt: new Date(i.received_at), processed: i.processed, note: i.note, parsed: i.parsed,
});

function check<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as NonNullable<T>;
}

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  static fromEnv() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
    return new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  }

  async createRun(run: RunRow, guests: GuestRow[]) {
    check(await this.db.from('runs').insert(runTo(run)), 'create run');
    check(await this.db.from('guests').insert(guests.map(guestTo)), 'create guests');
  }
  async findRunningByEventId(eventId: string) {
    const rows = check(await this.db.from('runs').select('*').eq('event_id', eventId).eq('status', 'RUNNING').limit(1), 'find running');
    return rows.length ? runFrom(rows[0]) : null;
  }
  async findLatestByEventId(eventId: string) {
    const rows = check(await this.db.from('runs').select('*').eq('event_id', eventId).order('created_at', { ascending: false }).limit(1), 'find latest');
    return rows.length ? runFrom(rows[0]) : null;
  }
  async listRunning() {
    return check(await this.db.from('runs').select('*').eq('status', 'RUNNING'), 'list running').map(runFrom);
  }
  async getRun(runId: string) {
    const rows = check(await this.db.from('runs').select('*').eq('run_id', runId).limit(1), 'get run');
    return rows.length ? runFrom(rows[0]) : null;
  }
  async updateRun(runId: string, patch: Partial<RunRow>) {
    check(await this.db.from('runs').update(runTo(patch)).eq('run_id', runId), 'update run');
  }
  async listGuests(runId: string) {
    return check(await this.db.from('guests').select('*').eq('run_id', runId).order('sheet_order'), 'list guests').map(guestFrom);
  }
  async updateGuest(runId: string, guestId: string, patch: Partial<GuestRow>) {
    check(await this.db.from('guests').update(guestTo(patch)).eq('run_id', runId).eq('guest_id', guestId), 'update guest');
  }
  async getOutbound(runId: string, key: string) {
    const rows = check(await this.db.from('outbound').select('*').eq('run_id', runId).eq('key', key).limit(1), 'get outbound');
    return rows.length ? outFrom(rows[0]) : null;
  }
  async listOutbound(runId: string) {
    return check(await this.db.from('outbound').select('*').eq('run_id', runId).order('updated_at'), 'list outbound').map(outFrom);
  }
  async saveOutbound(r: OutboundRow) {
    check(
      await this.db.from('outbound').upsert({
        run_id: r.runId, key: r.key, kind: r.kind, guest_id: r.guestId, to_email: r.to, subject: r.subject, body: r.body,
        status: r.status, attempts: r.attempts, provider_id: r.providerId, error: r.error, updated_at: new Date().toISOString(),
      }),
      'save outbound',
    );
  }
  async hasInbound(providerId: string) {
    const rows = check(await this.db.from('inbound').select('id').eq('provider_id', providerId).limit(1), 'has inbound');
    return rows.length > 0;
  }
  async addInbound(r: InboundRow) {
    const res = await this.db.from('inbound').insert({
      id: r.id, run_id: r.runId, guest_id: r.guestId, provider_id: r.providerId, from_email: r.from, to_email: r.to,
      subject: r.subject, body: r.body, received_at: r.receivedAt.toISOString(), processed: r.processed, note: r.note, parsed: r.parsed,
    });
    if (res.error) {
      if (res.error.code === '23505') return false; // duplicate provider id
      throw new Error(`add inbound: ${res.error.message}`);
    }
    return true;
  }
  async listInbound(runId: string) {
    return check(await this.db.from('inbound').select('*').eq('run_id', runId).order('received_at'), 'list inbound').map(inFrom);
  }
  async listUnprocessedInbound(runId: string) {
    return check(await this.db.from('inbound').select('*').eq('run_id', runId).eq('processed', false).order('received_at'), 'list unprocessed').map(inFrom);
  }
  async updateInbound(id: string, patch: Partial<InboundRow>) {
    const o: Record<string, unknown> = {};
    if (patch.processed !== undefined) o.processed = patch.processed;
    if (patch.note !== undefined) o.note = patch.note;
    if (patch.parsed !== undefined) o.parsed = patch.parsed;
    check(await this.db.from('inbound').update(o).eq('id', id), 'update inbound');
  }
  async tryLock(runId: string, now: Date, until: Date) {
    const res = await this.db.rpc('try_lock_run', { p_run: runId, p_now: now.toISOString(), p_until: until.toISOString() });
    if (res.error) throw new Error(`lock: ${res.error.message}`);
    return res.data === true;
  }
  async unlock(runId: string) {
    check(await this.db.from('runs').update({ lock_until: null }).eq('run_id', runId), 'unlock');
  }
  async audit(runId: string, kind: string, detail: Record<string, unknown>, at: Date) {
    await this.db.from('audit_log').insert({ run_id: runId, kind, detail, at: at.toISOString() });
  }
}
