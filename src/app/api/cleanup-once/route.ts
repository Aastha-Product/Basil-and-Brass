import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ONE-TIME: removes the rubric-check test runs (fixed list). Deleted again in the next commit. */
const TEST_RUNS = ['a31da108-7f2f-4a07-a48d-a6b5074c8689', 'ec43dd93-e425-4cd9-b6b9-1cc69dcf8d2a', 'e4e4f64d-f617-4407-9a4b-40f353b2caab', 'e9e4d7ac-da9c-422a-a6f7-37c8cd008557', 'b529f64c-95dd-464f-81de-606342f2ed88', '3a4a3abc-fe75-4598-9f0f-1cf6a7d7e7e5'];

export async function POST() {
  const sql = neon(process.env.DATABASE_URL!, { fetchOptions: { cache: 'no-store' } });
  const r = await sql.query(`delete from runs where run_id = any($1::uuid[]) returning event_id`, [TEST_RUNS]);
  return NextResponse.json({ deleted: r.map((x: any) => x.event_id) });
}
