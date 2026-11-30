import { NextResponse } from 'next/server';
import { tick } from '@/lib/engine';
import { authorised, deps } from '@/lib/services';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

async function handle(req: Request) {
  if (!authorised(req, 'CRON_SECRET')) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  return NextResponse.json(await tick(deps()));
}
export const GET = handle;
export const POST = handle;
