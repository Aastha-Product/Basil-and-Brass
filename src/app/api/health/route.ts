import { NextResponse } from 'next/server';
import { GmailGateway } from '@/lib/email/gmail';
import { geminiKey, geminiParser } from '@/lib/gemini';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VARS = ['DATABASE_URL', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_ADDRESS'] as const;

/** Shows which settings are present (yes/no only, never values) and whether each service answers. */
export async function GET() {
  const env = { ...Object.fromEntries(VARS.map((v) => [v, Boolean(process.env[v])])), GEMINI_KEY_ANY_NAME: Boolean(geminiKey()) };
  const [database, gmail, gemini] = await Promise.all([
    deps().store.listRunning().then(() => 'ok', (e) => `failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`),
    new GmailGateway().check(),
    geminiKey()
      ? geminiParser()('Yes, I will come.').then((p) => (p ? 'ok' : 'failed: no valid answer (check GEMINI_API_KEY and GEMINI_MODEL)'))
      : Promise.resolve('Gemini key is not set (GEMINI_API_KEY or Gemini_API)'),
  ]);
  const ok = database === 'ok' && gmail === 'ok' && gemini === 'ok';
  return NextResponse.json({ ok, database, gmail, gemini, env, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' }, { status: ok ? 200 : 503 });
}
