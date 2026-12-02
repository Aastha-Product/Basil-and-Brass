export type Answer =
  | 'NONE' // no reply yet
  | 'YES'
  | 'NO'
  | 'CLARIFYING' // one clarifying email sent, waiting
  | 'UNCLEAR_FINAL' // still unclear after the clarifying email: counted as not attending
  | 'OPT_OUT'; // asked not to be contacted

export type FinalStatus = 'ATTENDING' | 'DECLINED' | 'WAITLISTED' | 'NO_REPLY';

export interface RunRow {
  runId: string;
  eventId: string; // label from the file, e.g. EV-01
  name: string;
  capacity: number;
  hostEmail: string;
  reminderGapMin: number;
  windowMin: number;
  status: 'RUNNING' | 'CLOSED' | 'SUPERSEDED';
  firstEmailAt: Date | null;
  closesAt: Date | null;
  finalSentAt: Date | null;
  lockUntil: Date | null;
  createdAt: Date;
}

export interface GuestRow {
  runId: string;
  guestId: string;
  name: string;
  email: string;
  vip: boolean;
  order: number; // position in the sheet
  answer: Answer;
  plusOnes: number;
  dietary: string[];
  decidedAt: Date | null; // time of the reply that made the answer YES
  remindersSent: number;
  clarifySent: boolean;
  invited: boolean;
  lastEmailedAt: Date | null;
  finalStatus: FinalStatus | null;
  seats: number;
  /** Derived from bounce notices (not stored as a column): never emailed again. */
  bounced?: boolean;
}

export type OutKind = 'INVITE' | 'REMINDER_1' | 'REMINDER_2' | 'CLARIFY' | 'CONFIRM' | 'NOTE' | 'SEATED' | 'WAITLIST' | 'FINAL' | 'ESCALATION' | 'REJECTION' | 'DECLINE_ACK';

export interface OutboundRow {
  runId: string;
  key: string; // unique per run, e.g. G001:INVITE
  kind: OutKind;
  guestId: string | null;
  to: string;
  subject: string;
  body: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped_test_address';
  attempts: number;
  providerId: string | null;
  error: string | null;
  /** When this record was last written (sent, retried or failed). */
  at?: Date | null;
}

export interface InboundRow {
  id: string;
  runId: string | null;
  guestId: string | null;
  providerId: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  receivedAt: Date;
  processed: boolean;
  note: string | null;
  parsed: unknown | null;
}

export interface ParsedGuest {
  guestId: string;
  name: string;
  email: string;
  vip: boolean;
}

export interface ParsedEvent {
  eventId: string;
  name: string;
  capacity: number;
  hostEmail: string;
  reminderGapMin: number;
  windowMin: number;
}

export interface ReplyParse {
  intent: 'attending' | 'declining' | 'unclear' | 'opt_out';
  plusOnes: number;
  plusOnesVague: boolean;
  dietary: string[];
  confidence: number;
  /** Which reader produced this: Gemini, or the rule-based fallback. */
  reader?: 'gemini' | 'rules' | 'form';
}
