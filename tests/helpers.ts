import ExcelJS from 'exceljs';
import { MockGateway } from '@/lib/email/gateway';
import { MemoryStore } from '@/lib/store';
import type { Deps } from '@/lib/engine';
import type { ReplyParser } from '@/lib/gemini';
import type { ReplyParse } from '@/lib/types';

export async function makeXlsx(opts: {
  guests?: (string | null)[][] | null;
  event?: (string | number | null)[] | null;
  guestHeader?: string[];
  eventHeader?: string[];
  omitGuests?: boolean;
  omitEvent?: boolean;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  if (!opts.omitGuests) {
    const ws = wb.addWorksheet('Guests');
    ws.addRow(opts.guestHeader ?? ['guest_id', 'name', 'email', 'vip']);
    for (const r of opts.guests ?? []) ws.addRow(r);
  }
  if (!opts.omitEvent) {
    const ws = wb.addWorksheet('Event');
    ws.addRow(opts.eventHeader ?? ['event_id', 'event_name', 'venue_capacity', 'host_email', 'reminder_gap_minutes', 'rsvp_window_minutes']);
    if (opts.event !== null) ws.addRow(opts.event ?? ['EV-01', 'Annual Client Dinner', 60, 'host@example.com', 15, 45]);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** A fake reader for tests: keyword rules standing in for Gemini. */
export const fakeParser: ReplyParser = async (text: string): Promise<ReplyParse | null> => {
  const t = text.toLowerCase();
  if (t.includes('__parser_down__')) return null;
  const base = { plusOnes: 0, plusOnesVague: false, dietary: [] as string[], confidence: 0.95 };
  if (t.includes('maybe') || t.includes('let me check')) return { ...base, intent: 'unclear', confidence: 0.4 };
  if (t.includes("can't") || t.includes('cannot') || t.includes('sorry')) return { ...base, intent: 'declining' };
  if (t.includes('yes') || t.includes('count me in') || t.includes('coming')) {
    const plus = /bring (\d+)/.exec(t);
    const wife = t.includes('wife') ? 1 : 0;
    return {
      ...base, intent: 'attending',
      plusOnes: plus ? Number(plus[1]) : wife,
      plusOnesVague: t.includes('a few friends'),
      dietary: t.includes('vegetarian') ? ['Vegetarian'] : t.includes('jain') ? ['jain'] : [],
    };
  }
  return { ...base, intent: 'unclear', confidence: 0.5 };
};

export function setup(start = new Date('2026-11-30T10:00:00Z')) {
  const clock = { t: start };
  const store = new MemoryStore();
  const gateway = new MockGateway();
  const deps: Deps = { store, gateway, parser: fakeParser, now: () => clock.t };
  const advance = (min: number) => { clock.t = new Date(clock.t.getTime() + min * 60_000); };
  return { clock, store, gateway, deps, advance };
}

export const G = (id: string, name: string, email: string, vip = false) => ({ guestId: id, name, email, vip });
export const EV = (over: Record<string, unknown> = {}) => ({
  eventId: 'EV-01', name: 'Annual Client Dinner', capacity: 60, hostEmail: 'host@example.com', reminderGapMin: 15, windowMin: 45, ...over,
}) as import('@/lib/types').ParsedEvent;
