import type { GuestRow, ReplyParse } from './types';

export interface ReplyOutcome {
  patch: Partial<GuestRow>;
  sendClarify: boolean;
  reason: string;
}

import { CONFIG } from './config';

export const MIN_CONFIDENCE = CONFIG.MIN_CONFIDENCE;
export const MAX_PLUS_ONES = CONFIG.MAX_PLUS_ONES;

const OPT_OUT_RE = /\b(unsubscribe|stop\s+(emailing|messaging|contacting|sending)|leave me alone|do not (email|contact|message)|don'?t (email|contact|message) me|remove me from)\b/i;
export const looksLikeOptOut = (text: string) => OPT_OUT_RE.test(text);

/**
 * Fixed rules applied to what the model returned. Anything uncertain becomes "unclear",
 * and unclear is never counted as attending.
 */
export function applyReply(guest: GuestRow, parsed: ReplyParse | null, rawText: string, receivedAt: Date): ReplyOutcome {
  if (guest.answer === 'OPT_OUT') return { patch: {}, sendClarify: false, reason: 'already opted out' };
  if (looksLikeOptOut(rawText) || parsed?.intent === 'opt_out') {
    return { patch: { answer: 'OPT_OUT' }, sendClarify: false, reason: 'opt-out' };
  }

  let intent: 'attending' | 'declining' | 'unclear' = parsed ? (parsed.intent as 'attending' | 'declining' | 'unclear') : 'unclear';
  if (parsed) {
    if (parsed.confidence < MIN_CONFIDENCE) intent = 'unclear';
    if (intent === 'attending') {
      const po = parsed.plusOnes;
      if (parsed.plusOnesVague || !Number.isInteger(po) || po < 0 || po > MAX_PLUS_ONES) intent = 'unclear';
    }
  }

  if (intent === 'declining') {
    return { patch: { answer: 'NO', plusOnes: 0, dietary: [] }, sendClarify: false, reason: 'declined' };
  }
  if (intent === 'attending' && parsed) {
    const patch: Partial<GuestRow> = {
      answer: 'YES',
      plusOnes: parsed.plusOnes,
      dietary: normaliseDietary(parsed.dietary, 1 + parsed.plusOnes),
    };
    if (guest.answer !== 'YES') patch.decidedAt = receivedAt;
    return { patch, sendClarify: false, reason: 'attending' };
  }
  // unclear
  if (guest.answer === 'NONE' && !guest.clarifySent) {
    return { patch: { answer: 'CLARIFYING', clarifySent: true }, sendClarify: true, reason: 'unclear: asked once' };
  }
  if (guest.answer === 'YES' || guest.answer === 'NO') {
    // an earlier clear answer stands; an unclear follow-up does not overturn it
    return { patch: {}, sendClarify: false, reason: 'unclear follow-up ignored' };
  }
  return { patch: { answer: 'UNCLEAR_FINAL' }, sendClarify: false, reason: 'still unclear: counted as not attending' };
}

/** Report categories, in the order they are listed when counts tie. */
export const DIET_CATEGORIES = ['Vegetarian', 'Vegan', 'Jain', 'Gluten-free', 'Nut allergy', 'Dairy-free', 'Halal', 'Other'] as const;

/** Maps free text ("veg", "no gluten", "peanut allergy") to one report category, or null for "none". */
export function dietCategory(raw: string): string | null {
  const t = String(raw).trim().toLowerCase();
  if (!t || ['none', 'no', 'n/a', 'na', 'nil', 'nothing', 'no restrictions', 'no dietary requirements'].includes(t)) return null;
  if (/\bvegan\b/.test(t)) return 'Vegan';
  if (/\bjain\b/.test(t)) return 'Jain';
  if (/gluten|c(o)?eliac/.test(t)) return 'Gluten-free';
  if (/\bnut|peanut|almond|cashew/.test(t)) return 'Nut allergy';
  if (/dairy|lactose|milk/.test(t)) return 'Dairy-free';
  if (/\bhalal\b/.test(t)) return 'Halal';
  if (/\bveg(etarian|gie|g)?\b|\bvegetarian/.test(t)) return 'Vegetarian';
  return 'Other';
}

/**
 * One entry per person with a requirement (so "my wife and I are vegetarian" counts 2),
 * normalised to the report categories and capped at the party size.
 */
export function normaliseDietary(list: string[] | undefined, partySize = 11): string[] {
  const out: string[] = [];
  for (const raw of list ?? []) {
    const c = dietCategory(raw);
    if (c) out.push(c);
  }
  return out.slice(0, Math.max(1, partySize));
}
