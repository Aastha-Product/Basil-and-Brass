import { NextResponse } from 'next/server';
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
    new GmailGateway().check(),
    // Only checks the key is set: calling Gemini here would use up the free quota. Its last error, if any, is shown.
    Promise.resolve(G.geminiKey() ? (G.lastGeminiError ? `key set; last error: ${G.lastGeminiError}` : 'ok (key set)') : 'Gemini key is not set'),
  ]);
  const gmailSettings = gmail === 'ok' ? undefined : new GmailGateway().fingerprint();
  const ok = database === 'ok' && gmail === 'ok' && gemini.startsWith('ok');
  return NextResponse.json({ ok, database, gmail, gmailSettings, gemini, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' }, { status: ok ? 200 : 503 });
}
