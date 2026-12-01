import { NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** TEMPORARY read-only diagnostics (no secrets). */
export async function GET(req: Request) {
  const ev = new URL(req.url).searchParams.get('event') ?? '';
  const sql = neon(process.env.DATABASE_URL!);
  const runs = await sql.query(`select run_id,event_id,length(event_id) as len,status,first_email_at,closes_at,lock_until,created_at from runs where event_id ilike $1 order by created_at`, [`%${ev}%`]);
  const out = await sql.query(`select run_id,key,status,attempts,left(error,140) as error,updated_at from outbound where run_id in (select run_id from runs where event_id ilike $1) order by updated_at`, [`%${ev}%`]);
  const guests = await sql.query(`select run_id,guest_id,invited,last_emailed_at from guests where run_id in (select run_id from runs where event_id ilike $1)`, [`%${ev}%`]);
  return NextResponse.json({ now: new Date().toISOString(), runs, out, guests });
}
