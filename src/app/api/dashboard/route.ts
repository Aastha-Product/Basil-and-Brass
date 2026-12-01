import { NextResponse } from 'next/server';
import { deps } from '@/lib/services';
import { dashboard } from '@/lib/summary';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(await dashboard(deps().store));
}
