import { NextResponse } from 'next/server';
import { CASES, caseList, runCase } from '@/lib/evaluations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** GET: the scenario list. POST {id?}: run one scenario, or all when no id. Sandbox only: nothing is emailed or stored. */
export async function GET() {
  return NextResponse.json({ cases: caseList() });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const ids: string[] = body?.id ? [String(body.id)] : CASES.map((c) => c.id);
  if (ids.some((id) => !CASES.find((c) => c.id === id))) return NextResponse.json({ error: 'unknown case' }, { status: 404 });
  const results = [];
  for (const id of ids) results.push(await runCase(id));
  return NextResponse.json({ ranAt: new Date().toISOString(), commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local', results });
}
