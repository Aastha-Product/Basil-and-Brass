import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ONE-TIME: removes the developer's own test runs (fixed list). Deleted again in the next commit. */
const TEST_RUNS = ['744bfeb0-9dd9-4e0a-988f-5fa2d84f3268', '2409db55-4b8c-488b-952b-20bfd26f8ac8', 'beec199d-249b-4989-a030-bd61e8fc9e83', '6140bec5-d53f-422e-a177-9c601ac0bc2d', '4f9cf74d-4e3c-4480-b22b-0060c140c72f', 'c3cede02-f054-478e-80ec-4e8b4b0e118a', 'fb165e7b-289a-4218-966d-d8ff38fb229f', '9446b613-169d-4da9-b37f-55a4367d4c0a'];

export async function POST() {
  const sql = neon(process.env.DATABASE_URL!, { fetchOptions: { cache: 'no-store' } });
  const r = await sql.query(`delete from runs where run_id = any($1::uuid[]) returning event_id`, [TEST_RUNS]);
  await sql.query(`delete from inbound where run_id is null`);
  return NextResponse.json({ deleted: r.map((x: any) => x.event_id) });
}
