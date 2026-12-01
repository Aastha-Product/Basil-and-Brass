import { NextResponse } from 'next/server';
import { GmailGateway } from '@/lib/email/gmail';
import { answerText, geminiKey, geminiModels, geminiParser, geminiRequest } from '@/lib/gemini';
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
  // On a Gemini failure, show Google's own error and the flash models this key can use (never the key).
  let geminiDetail: unknown;
  const key = geminiKey();
  if (gemini !== 'ok' && key) {
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const h = { 'x-goog-api-key': key };
    const m = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}`, { headers: h }).catch(() => null);
    const list = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: h }).catch(() => null);
    const lj = list?.ok ? ((await list.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] }) : null;
    const raw: Awaited<ReturnType<typeof geminiRequest>> = await geminiRequest(key, model, 'Yes, I will come.').catch((e) => ({ status: 0, data: { error: { message: String(e) } } }));
    geminiDetail = {
      modelsTriedInOrder: geminiModels(),
      model,
      call: { status: raw.status, error: raw.data.error?.message, finishReason: raw.data.candidates?.[0]?.finishReason, parts: raw.data.candidates?.[0]?.content?.parts?.map((p) => (p.thought ? 'thought' : 'text')), answer: answerText(raw.data)?.slice(0, 300) },
      modelLookup: m ? `${m.status} ${m.ok ? 'found' : ((await m.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? ''}` : 'no response',
      flashModelsForThisKey: lj?.models?.filter((x) => /flash/.test(x.name) && x.supportedGenerationMethods?.includes('generateContent')).map((x) => x.name.replace('models/', '')) ?? `list failed: ${list?.status ?? 'no response'}`,
    };
  }
  const ok = database === 'ok' && gmail === 'ok' && gemini === 'ok';
  return NextResponse.json({ ok, database, gmail, gemini, geminiDetail, env, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' }, { status: ok ? 200 : 503 });
}
