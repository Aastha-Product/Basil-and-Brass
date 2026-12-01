import type { ReplyParse } from './types';
import type { ReplyParser } from './gemini';

/**
 * Backup reply reader, used only when Gemini fails (outage, quota, bad output).
 * Deterministic and cautious: it gives a firm answer only for clear replies.
 * Mixed or uncertain wording comes back as "unclear", which gets one clarifying email.
 */

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const toNum = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUM[w] ?? NaN);

const UNSURE = /\b(maybe|might|perhaps|possibly|probably|not sure|unsure|let me (check|see|confirm)|tentative(ly)?|try (to|my best)|hope to|will confirm|to be confirmed|tbc|depends|if i can|not certain|can'?t promise)\b/;
const NO = /\b(can'?t|cannot|can not|won'?t|will not|unable|not (be )?(able|coming|attending|joining|make it)|(have to|must|need to) decline|declin(e|ing)|regret|count me out|no,? thank|unfortunately|will miss|i'?ll miss|not available|out of (town|station)|sadly,? no|no,? (sorry|thanks|thank you|but)|nahi|nahin)\b|^\s*no\b/;
const YES = /\b(yes|yep|yeah|yup|sure|count (me|us) in|i'?ll (be there|come|attend|join)|will (be there|come|attend|join)|(i am|i'm|we are|we're) (coming|attending|in|joining)|attending|accept(ing)?|delighted|happy to (come|attend|join)|looking forward|see you there|absolutely|definitely|of course|haa?n( ji)?|ji haa?n|aaunga|aaungi|aayenge|(will|i'?ll|i am|i'm|we'?ll) bring(ing)?|bringing (my|our))\b/;
const ALONE = /\b(just me|only me|myself only|alone|by myself|no guests?|no plus ?ones?|no one else|nobody else|solo)\b/;
const VAGUE = /\b(some|a few|few|several|a couple of|couple of|family|friends|colleagues|kids|children|team|group|others|people)\b/;
const COMPANION = /\b(with|bring(ing)?|plus|and)\s+(my|our)\s+(wife|husband|partner|spouse|fianc[eé]e?|girlfriend|boyfriend|son|daughter|mother|mom|mum|father|dad|brother|sister|friend|colleague|boss|assistant|plus ?one|guest)\b/g;
const GROUPS = /\b(?:bring(?:ing)?|with|plus|and)\s+(?:(?:my|our)\s+)?(\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:more\s+)?(guests?|people|persons?|friends?|colleagues?|others?|kids|children|sons?|daughters?|family members?)\b/g;

const DIET: [RegExp, string][] = [
  [/\bvegan\b/, 'vegan'], [/\bjain\b/, 'jain'], [/\b(eggetarian|egg ?only)\b/, 'eggetarian'],
  [/\b(vegetarian|veg|veggie)\b/, 'vegetarian'], [/\bpescatarian\b/, 'pescatarian'], [/\bhalal\b/, 'halal'], [/\bkosher\b/, 'kosher'],
  [/\bgluten[ -]?free\b|\bc(o)?eliac\b|\bno gluten\b/, 'gluten-free'], [/\b(lactose|dairy)[ -]?(free|intoleran\w*)|\bno dairy\b/, 'dairy-free'],
  [/\b(nut|peanut|tree nut) allerg\w*|\ballergic to (pea)?nuts?\b/, 'nut allergy'], [/\bshellfish\b|\bseafood allerg\w*/, 'shellfish allergy'],
  [/\bdiabetic\b|\bno sugar\b|\bsugar[ -]?free\b/, 'diabetic'], [/\bno (onion|garlic)\b/, 'no onion/garlic'],
];

function plusOnes(t: string): { n: number; vague: boolean } {
  let m = /(?:^|\s)\+\s?(\d{1,2})\b/.exec(t);
  if (m) return { n: Number(m[1]), vague: false };
  m = /\bparty of (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/.exec(t) ?? /\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) of us\b/.exec(t);
  if (m) return { n: Math.max(0, toNum(m[1]) - 1), vague: false };
  let n = 0;
  for (const g of t.matchAll(GROUPS)) n += toNum(g[1]);
  if (/\b(plus one|a guest|one guest)\b/.test(t)) n = Math.max(n, 1);
  n += t.match(COMPANION)?.length ?? 0;
  if (n) return { n, vague: false };
  if (ALONE.test(t)) return { n: 0, vague: false };
  if (/\b(bring(ing)?|with|and)\b/.test(t) && VAGUE.test(t)) return { n: 0, vague: true };
  return { n: 0, vague: false };
}

export function ruleParse(text: string): ReplyParse {
  const t = ` ${text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()} `;
  const dietary = DIET.filter(([re]) => re.test(t)).map(([, v]) => v).filter((v, i, a) => a.indexOf(v) === i);
  const unclear: ReplyParse = { intent: 'unclear', plusOnes: 0, plusOnesVague: false, dietary, confidence: 0.3 };
  if (!t.trim()) return unclear;
  if (UNSURE.test(t)) return unclear;
  const no = NO.test(t.trim());
  const yes = YES.test(t.replace(/\bnot\s+(be\s+)?\w+/g, ' '));
  if (no && yes) return unclear; // "yes... actually no": ask once
  if (no) return { intent: 'declining', plusOnes: 0, plusOnesVague: false, dietary: [], confidence: 0.8 };
  if (yes) {
    const p = plusOnes(t);
    const everyone = /\b(both|all of us|we are all|we're all|everyone|all vegetarian|all vegan)\b/.test(t);
    const perPerson = everyone && Number.isFinite(p.n) ? dietary.flatMap((d) => Array(1 + p.n).fill(d)) : dietary;
    return { intent: 'attending', plusOnes: p.n, plusOnesVague: p.vague || !Number.isFinite(p.n), dietary: perPerson, confidence: 0.8 };
  }
  return unclear;
}

/** Gemini first; if it gives no valid answer, the rule-based reader decides. */
export function withFallback(primary: ReplyParser): ReplyParser {
  return async (text: string) => {
    const p = await primary(text).catch(() => null);
    return p ? { ...p, reader: p.reader ?? 'gemini' } : { ...ruleParse(text), reader: 'rules' };
  };
}
