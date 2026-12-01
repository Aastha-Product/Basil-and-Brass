import { NextResponse } from 'next/server';
import { CORS, findRun } from '@/lib/api';
import { buildCatererWorkbook, type MenuRow } from '@/lib/catererSheet';
import { deps } from '@/lib/services';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';

/**
 * POST /api/events/:id/caterer  {menu, notes, caterer}  →  the caterer plan as .xlsx.
 * It only builds a file for the host. Nothing is emailed: the desk never contacts the caterer.
 */
export async function POST(req: Request, { params }: { params: { eventId: string } }) {
  try {
    const { store } = deps();
    const run = await findRun(store, params.eventId);
    if (!run) return NextResponse.json({ error: 'No such event.' }, { status: 404, headers: CORS });
    if (!run.finalSentAt) return NextResponse.json({ error: 'The caterer plan is available once RSVPs have closed and the final headcount is ready.' }, { status: 409, headers: CORS });
    const body = (await req.json().catch(() => ({}))) as { menu?: Partial<MenuRow>[]; notes?: string; caterer?: string };
    const menu: MenuRow[] = (Array.isArray(body.menu) ? body.menu : []).slice(0, 60).map((r) => ({
      course: String(r.course ?? '').slice(0, 60), dish: String(r.dish ?? '').slice(0, 120), type: String(r.type ?? '').slice(0, 40),
      servings: (r.servings === '' || r.servings === undefined || r.servings === null || Number.isNaN(Number(r.servings)) ? '' : Math.max(0, Math.round(Number(r.servings)))) as number | '',
      notes: String(r.notes ?? '').slice(0, 200),
    })).filter((r) => r.course || r.dish);
    const out = await buildCatererWorkbook(run, await store.listGuests(run.runId), { menu, notes: String(body.notes ?? '').slice(0, 2000), caterer: body.caterer ? String(body.caterer).slice(0, 120) : undefined });
    return new NextResponse(out.buffer, {
      status: 200,
      headers: { ...CORS, 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="${run.eventId}-caterer-plan.xlsx"` },
    });
  } catch (e) {
    return NextResponse.json({ error: 'Could not build the caterer plan.', detail: e instanceof Error ? e.message : String(e) }, { status: 500, headers: CORS });
  }
}
