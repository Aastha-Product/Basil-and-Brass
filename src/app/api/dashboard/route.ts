import { NextResponse } from 'next/server';
import { ingest, processRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { dashboard } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  const d = deps();
  // Opening the dashboard also reads new replies and moves live events forward (locked, idempotent).
  try {
    await ingest(d);
    for (const r of await d.store.listRunning()) await processRun(d, r.runId);
  } catch { /* the dashboard still shows what is stored */ }
  return NextResponse.json(await dashboard(d.store));
}
