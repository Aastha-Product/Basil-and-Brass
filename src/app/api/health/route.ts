import { NextResponse } from 'next/server';
import { AppPasswordGateway } from '@/lib/email/appPassword';
import { GmailGateway } from '@/lib/email/gmail';
import * as G from '@/lib/gemini';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

/** Setup check: is each service reachable? Shows no secret values. */
export async function GET() {
  const [database, gmail, gemini] = await Promise.all([
    deps().store.listRunning().then(() => 'ok', (e) => `failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`),
    (AppPasswordGateway.configured() ? new AppPasswordGateway() : new GmailGateway()).check(),
    // Only checks the key is set: calling Gemini here would use up the free quota. Its last error, if any, is shown.
    Promise.resolve(G.geminiKey() ? (G.lastGeminiError ? `key set; last error: ${G.lastGeminiError}` : 'ok (key set)') : 'Gemini key is not set'),
  ]);
  const gw = AppPasswordGateway.configured() ? new AppPasswordGateway() : new GmailGateway();
  const gmailMode = AppPasswordGateway.configured() ? 'app password (SMTP + IMAP)' : 'OAuth (Gmail API)';
  const gmailSettings = gmail === 'ok' ? undefined : gw.fingerprint();
  const ok = database === 'ok' && gmail === 'ok' && gemini.startsWith('ok');
  return NextResponse.json({ ok, database, gmail, gmailMode, gmailSettings, gemini, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' }, { status: ok ? 200 : 503 });
}
