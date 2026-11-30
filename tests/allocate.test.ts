import { describe, expect, it } from 'vitest';
import { allocate } from '@/lib/allocate';
import type { GuestRow } from '@/lib/types';

const g = (id: string, over: Partial<GuestRow> = {}): GuestRow => ({
  runId: 'r', guestId: id, name: id, email: `${id}@x.com`, vip: false, order: Number(id.slice(1)), answer: 'YES', plusOnes: 0,
  dietary: [], decidedAt: new Date(`2026-11-30T10:0${id.slice(1)}:00Z`), remindersSent: 0, clarifySent: false, invited: true,
  lastEmailedAt: null, finalStatus: null, seats: 0, ...over,
});

describe('allocate', () => {
  it('counts plus-ones against capacity', () => {
    const a = allocate([g('G1', { plusOnes: 2 }), g('G2')], 3);
    expect(a.statuses.get('G1')).toEqual({ status: 'ATTENDING', seats: 3 });
    expect(a.statuses.get('G2')).toEqual({ status: 'WAITLISTED', seats: 0 });
    expect(a.totalHeadcount).toBe(3);
  });
  it('seats VIPs first even if they replied last', () => {
    const a = allocate([g('G1'), g('G2'), g('G3', { vip: true, decidedAt: new Date('2026-11-30T11:00:00Z') })], 2);
    expect(a.statuses.get('G3')!.status).toBe('ATTENDING');
    expect(a.statuses.get('G1')!.status).toBe('ATTENDING');
    expect(a.statuses.get('G2')!.status).toBe('WAITLISTED');
  });
  it('orders non-VIPs by reply time, not sheet order', () => {
    const a = allocate([g('G1', { decidedAt: new Date('2026-11-30T10:30:00Z') }), g('G2', { decidedAt: new Date('2026-11-30T10:05:00Z') })], 1);
    expect(a.statuses.get('G2')!.status).toBe('ATTENDING');
    expect(a.statuses.get('G1')!.status).toBe('WAITLISTED');
  });
  it('never splits a party and never exceeds capacity', () => {
    const a = allocate([g('G1', { plusOnes: 5 }), g('G2', { plusOnes: 5 })], 8);
    expect(a.totalHeadcount).toBe(6);
    expect(a.statuses.get('G2')!.status).toBe('WAITLISTED');
  });
  it('a party larger than the venue is always waitlisted', () => {
    const a = allocate([g('G1', { plusOnes: 9 })], 5);
    expect(a.statuses.get('G1')!.status).toBe('WAITLISTED');
    expect(a.totalHeadcount).toBe(0);
  });
  it('maps other answers to final statuses', () => {
    const a = allocate([g('G1', { answer: 'NO' }), g('G2', { answer: 'NONE' }), g('G3', { answer: 'OPT_OUT' }), g('G4', { answer: 'UNCLEAR_FINAL' })], 10);
    expect([...a.statuses.values()].map((s) => s.status)).toEqual(['DECLINED', 'NO_REPLY', 'DECLINED', 'DECLINED']);
  });
  it('counts dietary needs only for seated guests', () => {
    const a = allocate([g('G1', { dietary: ['vegetarian'] }), g('G2', { dietary: ['vegetarian', 'jain'] })], 1);
    expect([...a.dietary.entries()]).toEqual([['vegetarian', 1]]);
  });
});
