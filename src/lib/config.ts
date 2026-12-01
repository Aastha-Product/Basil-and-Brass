/**
 * Every rule default in one place. If the brief owner (Mihirr) clarifies a rule differently,
 * change one line here. Each value is documented in the README "Rules and assumptions" table.
 */
export const CONFIG = {
  /** Reminders to a guest who has not replied at all. The brief says never more than two. */
  MAX_REMINDERS: 2,
  /** Status for a guest still unclear after the one clarifying email. Brief: "counted as not attending". */
  UNCLEAR_AFTER_CLARIFY_STATUS: 'DECLINED' as 'DECLINED' | 'NO_REPLY',
  /** Status for a guest who was asked to clarify and never answered by close (VIPs are escalated). */
  CLARIFY_UNANSWERED_STATUS: 'NO_REPLY' as 'NO_REPLY' | 'DECLINED',
  /** Model confidence below this makes a reply "unclear" (one clarifying email). */
  MIN_CONFIDENCE: 0.6,
  /** Plus-ones above this (or negative) make a reply "unclear". */
  MAX_PLUS_ONES: 10,
  /** Later, smaller parties may fill seats a bigger party could not use (greedy seating). */
  GREEDY_SEATING: true,
  /** Send attempts per email before it is logged as failed. */
  MAX_SEND_ATTEMPTS: 3,
  /** Upload limits. */
  MAX_GUESTS: 1000,
  MAX_FILE_BYTES: 5 * 1024 * 1024,
} as const;
