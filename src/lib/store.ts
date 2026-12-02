import type { GuestRow, InboundRow, OutboundRow, RunRow } from './types';

export interface Store {
  createRun(run: RunRow, guests: GuestRow[]): Promise<void>;
  findRunningByEventId(eventId: string): Promise<RunRow | null>;
  findLatestByEventId(eventId: string): Promise<RunRow | null>;
  listRunning(): Promise<RunRow[]>;
  getRun(runId: string): Promise<RunRow | null>;
  updateRun(runId: string, patch: Partial<RunRow>): Promise<void>;
  listGuests(runId: string): Promise<GuestRow[]>;
  updateGuest(runId: string, guestId: string, patch: Partial<GuestRow>): Promise<void>;
  getOutbound(runId: string, key: string): Promise<OutboundRow | null>;
  listOutbound(runId: string): Promise<OutboundRow[]>;
  saveOutbound(row: OutboundRow): Promise<void>;
  hasInbound(providerId: string): Promise<boolean>;
  addInbound(row: InboundRow): Promise<boolean>; // false if providerId already stored
  listInbound(runId: string): Promise<InboundRow[]>;
  listUnprocessedInbound(runId: string): Promise<InboundRow[]>;
  updateInbound(id: string, patch: Partial<InboundRow>): Promise<void>;
  tryLock(runId: string, now: Date, until: Date): Promise<boolean>;
  unlock(runId: string): Promise<void>;
  audit(runId: string, kind: string, detail: Record<string, unknown>, at: Date): Promise<void>;
  listRecentRuns(limit: number): Promise<RunRow[]>;
  addGuest(guest: GuestRow): Promise<void>;
  listAudit(runId: string): Promise<AuditRow[]>;
}

export interface AuditRow { kind: string; detail: Record<string, unknown>; at: Date }

export class MemoryStore implements Store {
  runs = new Map<string, RunRow>();
  guests = new Map<string, GuestRow[]>();
  outbound = new Map<string, OutboundRow>();
  inbound: InboundRow[] = [];
  auditLog: { runId: string; kind: string; detail: Record<string, unknown>; at: Date }[] = [];

  async createRun(run: RunRow, guests: GuestRow[]) {
    this.runs.set(run.runId, { ...run });
    this.guests.set(run.runId, guests.map((g) => ({ ...g })));
  }
  async findRunningByEventId(eventId: string) {
    return [...this.runs.values()].find((r) => r.eventId === eventId && r.status === 'RUNNING') ?? null;
  }
  async findLatestByEventId(eventId: string) {
    const all = [...this.runs.values()].filter((r) => r.eventId === eventId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return all[0] ?? null;
  }
  async listRunning() {
    return [...this.runs.values()].filter((r) => r.status === 'RUNNING');
  }
  async getRun(runId: string) {
    return this.runs.get(runId) ?? null;
  }
  async updateRun(runId: string, patch: Partial<RunRow>) {
    const r = this.runs.get(runId);
    if (r) Object.assign(r, patch);
  }
  async listGuests(runId: string) {
    return (this.guests.get(runId) ?? []).map((g) => ({ ...g, dietary: [...g.dietary] }));
  }
  async updateGuest(runId: string, guestId: string, patch: Partial<GuestRow>) {
    const g = (this.guests.get(runId) ?? []).find((x) => x.guestId === guestId);
    if (g) Object.assign(g, patch);
  }
  async getOutbound(runId: string, key: string) {
    return this.outbound.get(`${runId}|${key}`) ?? null;
  }
  async listOutbound(runId: string) {
    return [...this.outbound.values()].filter((o) => o.runId === runId);
  }
  async saveOutbound(row: OutboundRow) {
    this.outbound.set(`${row.runId}|${row.key}`, { ...row, at: row.at ?? new Date() });
  }
  async hasInbound(providerId: string) {
    return this.inbound.some((i) => i.providerId === providerId);
  }
  async addInbound(row: InboundRow) {
    if (this.inbound.some((i) => i.providerId === row.providerId)) return false;
    this.inbound.push({ ...row });
    return true;
  }
  async listInbound(runId: string) {
    return this.inbound.filter((i) => i.runId === runId);
  }
  async listUnprocessedInbound(runId: string) {
    return this.inbound.filter((i) => i.runId === runId && !i.processed).sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime());
  }
  async updateInbound(id: string, patch: Partial<InboundRow>) {
    const i = this.inbound.find((x) => x.id === id);
    if (i) Object.assign(i, patch);
  }
  async tryLock(runId: string, now: Date, until: Date) {
    const r = this.runs.get(runId);
    if (!r) return false;
    if (r.lockUntil && r.lockUntil.getTime() > now.getTime()) return false;
    r.lockUntil = until;
    return true;
  }
  async unlock(runId: string) {
    const r = this.runs.get(runId);
    if (r) r.lockUntil = null;
  }
  async audit(runId: string, kind: string, detail: Record<string, unknown>, at: Date) {
    this.auditLog.push({ runId, kind, detail, at });
  }
  async addGuest(guest: GuestRow) {
    const list = this.guests.get(guest.runId) ?? [];
    list.push({ ...guest });
    this.guests.set(guest.runId, list);
  }
  async listRecentRuns(limit: number) {
    return [...this.runs.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }
  async listAudit(runId: string) {
    return this.auditLog.filter((a) => a.runId === runId).map(({ kind, detail, at }) => ({ kind, detail, at }));
  }
}
