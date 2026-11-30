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
  it('rejects garbage bytes', async () => {
    const r = await validateWorkbook(Buffer.from('not an excel file'));
    expect(r.ok).toBe(false);
  });
  it('rejects a missing Guests sheet', async () => {
    const r = await validateWorkbook(await makeXlsx({ omitGuests: true }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/Missing sheet: "Guests"/);
  });
  it('rejects a missing Event sheet', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: ok, omitEvent: true }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/Missing sheet: "Event"/);
  });
  it('rejects an empty guest list', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toMatch(/guest list is empty/);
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
      expect(p).toMatch(/already used/);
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
  it('rejects bad numbers and a bad vip value', async () => {
    const r = await validateWorkbook(await makeXlsx({ guests: [['G1', 'A', 'a@b.com', 'maybe']], event: ['EV-01', 'D', 0, 'h@b.com', 'x', -5] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const p = r.problems.join(' | ');
      expect(p).toMatch(/venue_capacity/);
      expect(p).toMatch(/reminder_gap_minutes/);
      expect(p).toMatch(/rsvp_window_minutes/);
      expect(p).toMatch(/vip must be Yes or No/);
      expect(r.hostEmail).toBe('h@b.com'); // host can still be told
    }
  });
  it('rejects a missing column and a second event row', async () => {
    const r1 = await validateWorkbook(await makeXlsx({ guests: ok, guestHeader: ['guest_id', 'name', 'email'] }));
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
