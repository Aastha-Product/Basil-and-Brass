import { CONFIG } from './config';
import type { FinalStatus, GuestRow } from './types';

export interface Allocation {
  statuses: Map<string, { status: FinalStatus; seats: number }>;
  totalHeadcount: number;
  dietary: Map<string, number>;
}

/**
 * Pure and deterministic. Runs once when the RSVP window closes.
 * - YES guests are ordered VIPs first, then by the time of the reply that made them YES, then sheet order.
 * - A party (guest + plus-ones) is seated whole or waitlisted whole; capacity is shared by guests and plus-ones.
 * - A later, smaller party may still take leftover seats (see README, open question 2).
 * - Silent guests are NO_REPLY; NO / OPT_OUT / unclear-after-clarification / unanswered clarification are DECLINED.
 */
/** Clear-yes guests in seating order: VIPs first, then time of the clear yes, then sheet order. */
export function seatingQueue(guests: GuestRow[]): GuestRow[] {
  return guests
    .filter((g) => g.answer === 'YES')
    .sort((a, b) => {
      if (a.vip !== b.vip) return a.vip ? -1 : 1;
      const ta = a.decidedAt ? a.decidedAt.getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.decidedAt ? b.decidedAt.getTime() : Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return a.order - b.order;
    });
}

export function allocate(guests: GuestRow[], capacity: number): Allocation {
  const statuses = new Map<string, { status: FinalStatus; seats: number }>();
  const yes = seatingQueue(guests);

  let left = capacity;
  let stopped = false; // strict (non-greedy) seating stops at the first party that does not fit
  const dietary = new Map<string, number>();
  let total = 0;
  for (const g of yes) {
    const need = 1 + Math.max(0, g.plusOnes);
    if (need <= left && !stopped) {
      left -= need;
      total += need;
      statuses.set(g.guestId, { status: 'ATTENDING', seats: need });
      for (const d of g.dietary) dietary.set(d, (dietary.get(d) ?? 0) + 1);
    } else {
      statuses.set(g.guestId, { status: 'WAITLISTED', seats: 0 });
      if (!CONFIG.GREEDY_SEATING) stopped = true;
    }
  }
  for (const g of guests) {
    if (statuses.has(g.guestId)) continue;
    if (g.answer === 'NONE') statuses.set(g.guestId, { status: 'NO_REPLY', seats: 0 });
    else if (g.answer === 'CLARIFYING') statuses.set(g.guestId, { status: CONFIG.CLARIFY_UNANSWERED_STATUS, seats: 0 });
    else if (g.answer === 'UNCLEAR_FINAL') statuses.set(g.guestId, { status: CONFIG.UNCLEAR_AFTER_CLARIFY_STATUS, seats: 0 });
    else statuses.set(g.guestId, { status: 'DECLINED', seats: 0 });
  }
  return { statuses, totalHeadcount: total, dietary };
}
