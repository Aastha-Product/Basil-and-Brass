import { stripQuoted } from './gemini';
import type { Store } from './store';
import type { GuestRow, RunRow } from './types';

/**
 * The complete record of one event: every email the desk sent (or tried to send) and every message
 * it received, in time order. Used by the event page, the CSV downloads and the Gmail check.
 */

const KIND: Record<string, string> = {
  INVITE: 'Invitation', REMINDER_1: 'Reminder 1', REMINDER_2: 'Reminder 2', CLARIFY: 'Clarifying question', CONFIRM: 'Acknowledgement',
  DECLINE_ACK: 'Decline noted', NOTE: 'Not-counted note', SEATED: "You're confirmed", WAITLIST: 'Waitlist notice', FINAL: 'Final headcount', ESCALATION: 'VIP escalation',
};

export interface LogRow {
  at: string | null;
  direction: 'sent' | 'received';
  kind: string;
  guestId: string | null;
  name: string;
  address: string;
  subject: string;
  status: string;
  via: string;
  text: string;
  providerId: string | null;
}

export async function emailLog(store: Store, run: RunRow): Promise<LogRow[]> {
  const [guests, outbound, inbound] = await Promise.all([store.listGuests(run.runId), store.listOutbound(run.runId), store.listInbound(run.runId)]);
  const name = (id: string | null) => (id ? guests.find((g) => g.guestId === id)?.name ?? id : 'Host');
  const rows: LogRow[] = [
    ...outbound.map((o): LogRow => ({
      at: o.at ? o.at.toISOString() : null, direction: 'sent', kind: KIND[o.kind] ?? o.kind, guestId: o.guestId,
      name: o.kind === 'FINAL' || o.kind === 'ESCALATION' ? 'Host' : name(o.guestId), address: o.to, subject: o.subject,
      status: o.status === 'sent' ? 'sent' : o.status === 'skipped_test_address' ? 'not sent (test address)' : o.status === 'failed' ? `failed after ${o.attempts} attempt(s)` : o.status,
      via: 'Gmail', text: o.body, providerId: o.providerId,
    })),
    ...inbound.map((m): LogRow => {
      const bounce = String(m.note ?? '').startsWith('bounce');
      const form = m.providerId.startsWith('form-');
      return {
        at: m.receivedAt.toISOString(), direction: 'received', kind: bounce ? 'Bounce notice' : 'Guest reply', guestId: m.guestId, name: name(m.guestId),
        address: m.from, subject: m.subject, status: m.processed ? `read: ${m.note ?? 'done'}` : 'waiting to be read', via: form ? 'RSVP page' : 'Gmail',
        text: bounce ? 'Delivery failure: address not found' : stripQuoted(m.body), providerId: form ? null : m.providerId,
      };
    }),
  ];
  return rows.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
}

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: unknown[][]) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

/** The final headcount as a spreadsheet: one row per guest, then the total and the dietary counts. */
export function headcountCsv(run: RunRow, guests: GuestRow[], replies: Map<string, string>) {
  const sorted = guests.slice().sort((a, b) => a.order - b.order);
  const attending = sorted.filter((g) => g.finalStatus === 'ATTENDING');
  const total = attending.reduce((n, g) => n + g.seats, 0);
  const diet = new Map<string, number>();
  for (const g of attending) for (const x of g.dietary) diet.set(x, (diet.get(x) ?? 0) + 1);
  return toCsv([
    ['Event ID', run.eventId], ['Event', run.name], ['Venue capacity', run.capacity], ['RSVPs closed (UTC)', run.finalSentAt?.toISOString() ?? ''], [],
    ['guest_id', 'name', 'email', 'vip', 'status', 'seats', 'plus_ones', 'dietary', 'reminders_sent', 'their_reply'],
    ...sorted.map((g) => [g.guestId, g.name, g.email, g.vip ? 'Yes' : 'No', g.finalStatus ?? '', g.seats, g.finalStatus === 'ATTENDING' ? g.plusOnes : 0, g.dietary.join('; '), g.remindersSent, replies.get(g.guestId) ?? '']),
    [], ['Total headcount', total], [], ['Dietary requirement', 'People'],
    ...(diet.size ? [...diet.entries()].sort((a, b) => b[1] - a[1]) : [['None', 0]]),
  ]);
}

export const logCsv = (rows: LogRow[]) =>
  toCsv([['time_utc', 'direction', 'type', 'guest_id', 'name', 'address', 'subject', 'status', 'via', 'gmail_message_id', 'text'],
    ...rows.map((r) => [r.at ?? '', r.direction, r.kind, r.guestId ?? '', r.name, r.address, r.subject, r.status, r.via, r.providerId ?? '', r.text])]);
