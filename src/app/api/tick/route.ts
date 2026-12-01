import { NextResponse } from 'next/server';
import { tick } from '@/lib/engine';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

async function handle(req: Request) {
  // Public on purpose: a tick only does work that is already due, runs under a per-event lock,
  // and every email has a once-only key, so an extra call can never send anything twice.
  return NextResponse.json(await tick(deps()));
}
export const GET = handle;
export const POST = handle;
