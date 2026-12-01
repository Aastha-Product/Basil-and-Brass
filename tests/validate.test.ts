import { describe, expect, it } from 'vitest';
import { validateWorkbook } from '@/lib/validate';
import { makeXlsx } from './helpers';

const ok = [['G001', 'Neha Joshi', 'neha.joshi@example.com', 'Yes']];

describe('validateWorkbook', () => {
  it('accepts the template shape', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: ok }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.event).toMatchObject({ eventId: 'EV-01', capacity: 60, reminderGapMin: 15, windowMin: 45 });
      expect(r.guests[0]).toMatchObject({ guestId: 'G001', vip: true });
    }
  });
  it('rejects garbage bytes and an empty file', async () => {
    expect((await validateWorkbook(Buffer.from('not an excel file'))).ok).toBe(false);
    const e = await validateWorkbook(Buffer.alloc(0));
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.problems[0]).toMatch(/0 bytes/);
  });
  it('rejects a missing Guests sheet', async () => {
    const r = await validateWorkbook(await makeXlsx({ omitGuests: true }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/Sheet 'Guests' is missing/);
  });
  it('rejects a missing Event sheet', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: ok, omitEvent: true }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/Sheet 'Event' is missing/);
  });
  it('rejects an empty guest list', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/Guest list is empty/);
  });
  it('rejects a guest with no email, naming the guest', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [...ok, ['G002', 'No Mail', null, 'No']] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/G002.*email is missing/);
  });
  it('rejects an invalid email and duplicate emails/ids', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [['G1', 'A', 'bad', 'No'], ['G2', 'B', 'x@y.com', 'No'], ['G3', 'C', 'X@y.com', 'No'], ['G2', 'D', 'd@y.com', 'No']] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const p = r.problems.join(' | ');
      expect(p).toMatch(/not a valid email/);
      expect(p).toMatch(/also used by/);
      expect(p).toMatch(/G2 is also used in row/);
      expect(r.errors.every((e) => e.sheet === 'Guests' && typeof e.row === 'number')).toBe(true);
    }
  });
  it('rejects an event with no host email and says so', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: ok, event: ['EV-01', 'Dinner', 60, null, 15, 45] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.problems.join(' ')).toMatch(/host_email is missing/);
      expect(r.hostEmail).toBeNull();
    }
  });
  it('rejects bad numbers, naming each field, and lists every problem at once', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [['G1', 'A', 'a@b.com', 'No']], event: ['EV-01', 'D', 0, 'h@b.com', 'x', -5] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const p = r.problems.join(' | ');
      expect(p).toMatch(/venue_capacity/);
      expect(p).toMatch(/reminder_gap_minutes/);
      expect(p).toMatch(/rsvp_window_minutes/);
      expect(r.errors.map((e) => e.field)).toEqual(['venue_capacity', 'reminder_gap_minutes', 'rsvp_window_minutes']);
      expect(r.hostEmail).toBe('h@b.com'); // host can still be told
    }
  });
  it('accepts a missing vip column or odd vip values with a warning (VIP defaults to No)', async () => {
    const r1 = await validateWorkbook(await makeXlsx({ guests: [['G001', 'Neha', 'n@b.com']], guestHeader: ['guest_id', 'name', 'email'] }));
    expect(r1.ok).toBe(true);
    if (r1.ok) { expect(r1.guests[0].vip).toBe(false); expect(r1.warnings.join(' ')).toMatch(/no "vip" column/); }
    const r3 = await validateWorkbook(await makeXlsx({ guests: [['G1', 'A', 'a@b.com', 'maybe']] }));
    expect(r3.ok).toBe(true);
    if (r3.ok) { expect(r3.guests[0].vip).toBe(false); expect(r3.warnings.join(' ')).toMatch(/Unrecognised vip value/); }
  });
  it('accepts gap >= window with a warning', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: ok, event: ['EV-01', 'D', 10, 'h@b.com', 30, 20] }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings.join(' ')).toMatch(/no reminders will be sent/);
  });
  it('rejects a second event row and a missing required column', async () => {
    const r1 = await validateWorkbook(await makeXlsx({ guests: ok, guestHeader: ['guest_id', 'name', 'vip'] }));
    expect(r1.ok).toBe(false);
    const r2 = await validateWorkbook(await makeXlsx({ guests: ok, event: null }));
    expect(r2.ok).toBe(false);
  });
  it('treats blank vip as No and is case-insensitive', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [['G1', 'A', 'a@b.com', ''], ['G2', 'B', 'b@b.com', 'YES']] }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.guests.map((g) => g.vip)).toEqual([false, true]);
  });
});
