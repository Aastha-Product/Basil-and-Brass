import { NextResponse } from 'next/server';
import { tick } from '@/lib/engine';
import { authorised, deps } from '@/lib/services';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

async function handle(req: Request) {
  // The tick only does work that is already due and every send is once-only, so when no
  // CRON_SECRET is configured it is open to any scheduler. If one is set, it is enforced.
  if (process.env.CRON_SECRET && !authorised(req, 'CRON_SECRET')) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  return NextResponse.json(await tick(deps()));
}
export const GET = handle;
export const POST = handle;
