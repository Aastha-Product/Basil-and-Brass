import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ONE-TIME: removes the add-a-guest test run. Deleted again in the next commit. */
export async function POST() {
  const sql = neon(process.env.DATABASE_URL!, { fetchOptions: { cache: 'no-store' } });
  const r = await sql.query(`delete from runs where run_id = $1::uuid returning event_id`, ['263a112c-0f59-4c06-a706-93d99e15223e']);
  return NextResponse.json({ deleted: r.map((x: any) => x.event_id) });
}
