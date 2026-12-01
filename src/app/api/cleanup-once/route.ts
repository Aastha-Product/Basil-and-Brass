import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ONE-TIME: removes the developer's own test events (fixed list). Deleted again in the next commit. */
const TEST_RUNS = ['00f37dc7-ea03-4712-8d70-675a1d0b79a8', '5ab7b019-455b-427e-b479-5be01936432b', '62714e25-d7b0-4c22-8eab-1dfdc4c2c3ea'];

export async function POST() {
  const sql = neon(process.env.DATABASE_URL!, { fetchOptions: { cache: 'no-store' } });
  const r = await sql.query(`delete from runs where run_id = any($1::uuid[]) returning event_id`, [TEST_RUNS]);
  return NextResponse.json({ deleted: r.map((x: any) => x.event_id) });
}
