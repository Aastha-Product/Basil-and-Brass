import type { GuestRow, ReplyParse } from './types';

export interface ReplyOutcome {
  patch: Partial<GuestRow>;
  sendClarify: boolean;
  reason: string;
}

export const MIN_CONFIDENCE = 0.6;
export const MAX_PLUS_ONES = 10;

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
      dietary: normaliseDietary(parsed.dietary),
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

export function normaliseDietary(list: string[] | undefined): string[] {
  const out: string[] = [];
  for (const raw of list ?? []) {
    const t = String(raw).trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
    if (t && !['none', 'no', 'n/a', 'nil', 'nothing'].includes(t) && !out.includes(t)) out.push(t);
  }
  return out.slice(0, 8);
}
