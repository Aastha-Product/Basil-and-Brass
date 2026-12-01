import { NextResponse } from 'next/server';
import { GmailGateway } from '@/lib/email/gmail';
import { geminiKey, geminiParser } from '@/lib/gemini';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Setup check: is each service reachable? Shows no secret values. */
export async function GET() {
  const [database, gmail, gemini] = await Promise.all([
    deps().store.listRunning().then(() => 'ok', (e) => `failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`),
    new GmailGateway().check(),
    geminiKey()
      ? geminiParser()('Yes, I will come.').then((p) => (p ? 'ok' : 'failed: Gemini gave no valid answer (all models busy or key invalid)'))
      : Promise.resolve('Gemini key is not set'),
  ]);
  const ok = database === 'ok' && gmail === 'ok' && gemini === 'ok';
  return NextResponse.json({ ok, database, gmail, gemini, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' }, { status: ok ? 200 : 503 });
}
