import { neon } from '@neondatabase/serverless';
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
  status: o.status, attempts: o.attempts, providerId: o.provider_id, error: o.error, at: o.updated_at ? new Date(o.updated_at) : null,
});
const inFrom = (i: any): InboundRow => ({
  id: i.id, runId: i.run_id, guestId: i.guest_id, providerId: i.provider_id, from: i.from_email, to: i.to_email, subject: i.subject,
  body: i.body, receivedAt: new Date(i.received_at), processed: i.processed, note: i.note, parsed: i.parsed,
});


type Sql = (text: string, params?: unknown[]) => Promise<any[]>;

/** Builds "col=$1, col2=$2" for a patch of snake_case columns. */
function setClause(o: Record<string, unknown>, start = 1) {
  const keys = Object.keys(o);
  const vals = keys.map((k) => (k === 'parsed' && o[k] !== null && o[k] !== undefined ? JSON.stringify(o[k]) : o[k]));
  const text = keys.map((k, i) => `${k}=$${i + start}${k === 'parsed' ? '::jsonb' : ''}`).join(', ');
  return { keys, vals, text };
}

export class PgStore implements Store {
  constructor(private q: Sql) {}

  static fromEnv() {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL must be set');
    const sql = neon(url, { fetchOptions: { cache: 'no-store' } }); // never let Next.js cache DB reads
    return new PgStore((text, params) => sql.query(text, params ?? []) as Promise<any[]>);
  }

  private async insert(table: string, o: Record<string, unknown>) {
    const keys = Object.keys(o);
    await this.q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})`, keys.map((k) => o[k]));
  }
  private async update(table: string, o: Record<string, unknown>, where: string, whereVals: unknown[]) {
    const keys = Object.keys(o);
    if (!keys.length) return;
    const c = setClause(o, 1);
    const w = where.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + keys.length}`);
    await this.q(`update ${table} set ${c.text} where ${w}`, [...c.vals, ...whereVals]);
  }

  async createRun(run: RunRow, guests: GuestRow[]) {
    await this.insert('runs', runTo(run));
    for (const g of guests) await this.insert('guests', guestTo(g));
  }
  async findRunningByEventId(eventId: string) {
    const r = await this.q(`select * from runs where event_id=$1 and status='RUNNING' limit 1`, [eventId]);
    return r.length ? runFrom(r[0]) : null;
  }
  async findLatestByEventId(eventId: string) {
    const r = await this.q(`select * from runs where event_id=$1 order by created_at desc limit 1`, [eventId]);
    return r.length ? runFrom(r[0]) : null;
  }
  async listRunning() {
    return (await this.q(`select * from runs where status='RUNNING'`)).map(runFrom);
  }
  async getRun(runId: string) {
    const r = await this.q(`select * from runs where run_id=$1`, [runId]);
    return r.length ? runFrom(r[0]) : null;
  }
  async updateRun(runId: string, patch: Partial<RunRow>) {
    await this.update('runs', runTo(patch), 'run_id=$1', [runId]);
  }
  async listGuests(runId: string) {
    return (await this.q(`select * from guests where run_id=$1 order by sheet_order`, [runId])).map(guestFrom);
  }
  async updateGuest(runId: string, guestId: string, patch: Partial<GuestRow>) {
    await this.update('guests', guestTo(patch), 'run_id=$1 and guest_id=$2', [runId, guestId]);
  }
  async getOutbound(runId: string, key: string) {
    const r = await this.q(`select * from outbound where run_id=$1 and key=$2`, [runId, key]);
    return r.length ? outFrom(r[0]) : null;
  }
  async listOutbound(runId: string) {
    return (await this.q(`select * from outbound where run_id=$1 order by updated_at`, [runId])).map(outFrom);
  }
  async saveOutbound(r: OutboundRow) {
    await this.q(
      `insert into outbound (run_id,key,kind,guest_id,to_email,subject,body,status,attempts,provider_id,error,updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
       on conflict (run_id,key) do update set kind=$3,guest_id=$4,to_email=$5,subject=$6,body=$7,status=$8,attempts=$9,provider_id=$10,error=$11,updated_at=now()`,
      [r.runId, r.key, r.kind, r.guestId, r.to, r.subject, r.body, r.status, r.attempts, r.providerId, r.error],
    );
  }
  async hasInbound(providerId: string) {
    return (await this.q(`select 1 from inbound where provider_id=$1`, [providerId])).length > 0;
  }
  async addInbound(r: InboundRow) {
    const res = await this.q(
      `insert into inbound (id,run_id,guest_id,provider_id,from_email,to_email,subject,body,received_at,processed,note,parsed)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) on conflict (provider_id) do nothing returning id`,
      [r.id, r.runId, r.guestId, r.providerId, r.from, r.to, r.subject, r.body, r.receivedAt.toISOString(), r.processed, r.note, r.parsed == null ? null : JSON.stringify(r.parsed)],
    );
    return res.length === 1;
  }
  async listInbound(runId: string) {
    return (await this.q(`select * from inbound where run_id=$1 order by received_at`, [runId])).map(inFrom);
  }
  async listUnprocessedInbound(runId: string) {
    return (await this.q(`select * from inbound where run_id=$1 and processed=false order by received_at`, [runId])).map(inFrom);
  }
  async updateInbound(id: string, patch: Partial<InboundRow>) {
    const o: Record<string, unknown> = {};
    if (patch.processed !== undefined) o.processed = patch.processed;
    if (patch.note !== undefined) o.note = patch.note;
    if (patch.parsed !== undefined) o.parsed = patch.parsed;
    await this.update('inbound', o, 'id=$1', [id]);
  }
  async tryLock(runId: string, now: Date, until: Date) {
    const r = await this.q(
      `update runs set lock_until=$3 where run_id=$1 and (lock_until is null or lock_until <= $2) returning run_id`,
      [runId, now.toISOString(), until.toISOString()],
    );
    return r.length === 1;
  }
  async unlock(runId: string) {
    await this.q(`update runs set lock_until=null where run_id=$1`, [runId]);
  }
  async audit(runId: string, kind: string, detail: Record<string, unknown>, at: Date) {
    await this.q(`insert into audit_log (run_id,kind,detail,at) values ($1,$2,$3::jsonb,$4)`, [runId, kind, JSON.stringify(detail), at.toISOString()]);
  }
  async addGuest(guest: GuestRow) {
    await this.insert('guests', guestTo(guest));
  }
  async listRecentRuns(limit: number) {
    return (await this.q(`select * from runs order by created_at desc limit $1`, [limit])).map(runFrom);
  }
  async listAudit(runId: string) {
    const r = await this.q(`select kind, detail, at from audit_log where run_id=$1 order by at asc, id asc`, [runId]);
    return r.map((x: any) => ({ kind: x.kind as string, detail: (typeof x.detail === 'string' ? JSON.parse(x.detail) : x.detail) as Record<string, unknown>, at: new Date(x.at) }));
  }
}
