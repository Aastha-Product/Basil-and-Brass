import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Per-guest RSVP links. The token names one run and one guest and is signed with a server secret,
 * so a guest can only ever answer for themselves, and nobody can guess another guest's link.
 */
const secret = () => process.env.RSVP_SECRET || process.env.INBOUND_SECRET || process.env.GMAIL_CLIENT_SECRET || 'dev-only-rsvp-secret';
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const sign = (payload: string) => b64(createHmac('sha256', secret()).update(payload).digest().subarray(0, 18));

export function rsvpToken(runId: string, guestId: string): string {
  const payload = b64(`${runId}.${guestId}`);
  return `${payload}.${sign(payload)}`;
}

export function readRsvpToken(token: string): { runId: string; guestId: string } | null {
  const [payload, sig] = String(token ?? '').split('.');
  if (!payload || !sig) return null;
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const raw = Buffer.from(payload, 'base64url').toString('utf8');
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  return { runId: raw.slice(0, dot), guestId: raw.slice(dot + 1) };
}

export const appUrl = () =>
  (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://basil-and-brass.vercel.app')).replace(/\/$/, '');

export const rsvpUrl = (runId: string, guestId: string, answer?: 'yes' | 'no') =>
  `${appUrl()}/rsvp/${rsvpToken(runId, guestId)}${answer ? `?a=${answer}` : ''}`;
