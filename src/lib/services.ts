import { GmailGateway } from './email/gmail';
import type { Deps } from './engine';
import { geminiParser } from './gemini';
import { withFallback } from './ruleParser';
import { PgStore } from './pgStore';

let cached: Deps | null = null;
export function deps(): Deps {
  if (!cached) cached = { store: PgStore.fromEnv(), gateway: new GmailGateway(), parser: withFallback(geminiParser()), now: () => new Date(), skipTestAddresses: true };
  return cached;
}

/** Shared-secret check for the tick and inbound endpoints. */
export function authorised(req: Request, envName: 'CRON_SECRET' | 'INBOUND_SECRET'): boolean {
  const secret = process.env[envName];
  if (!secret) return false;
  const h = req.headers.get('authorization') ?? '';
  const q = new URL(req.url).searchParams.get('secret');
  return h === `Bearer ${secret}` || q === secret;
}
