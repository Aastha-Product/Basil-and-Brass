import { NextResponse } from 'next/server';
import { rejection } from '@/lib/emails';
import { startRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { isEmail, validateWorkbook } from '@/lib/validate';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const maxDuration = 60;

const MAX_BYTES = 2 * 1024 * 1024; // a 120-guest roster is a few KB; 2 MB is generous
const tooBig = () => NextResponse.json({ ok: false, problems: ['File is larger than 2 MB. Upload the guest-list template only.'], guestsEmailed: 0 }, { status: 413 });

export async function POST(req: Request) {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return tooBig();
  let buf: Buffer;
  try {
    const form = await req.formData();
    const f = form.get('file');
    if (!(f instanceof File)) return NextResponse.json({ ok: false, problems: ['No file uploaded (field name must be "file").'] }, { status: 400 });
    if (f.size > MAX_BYTES) return tooBig();
    buf = Buffer.from(await f.arrayBuffer());
  } catch {
    return NextResponse.json({ ok: false, problems: ['Upload must be multipart/form-data with a "file" field.'] }, { status: 400 });
  }

  const d = deps();
  const v = await validateWorkbook(buf);
  if (!v.ok) {
    let hostNotified = false;
    if (v.hostEmail && isEmail(v.hostEmail)) {
      const tpl = rejection(v.eventId, v.problems);
      try {
        await d.gateway.send({ to: v.hostEmail, subject: tpl.subject, text: tpl.text });
        hostNotified = true;
      } catch { /* reported below */ }
    }
    return NextResponse.json({ ok: false, problems: v.problems, hostNotified, guestsEmailed: 0 }, { status: 422 });
  }

  const existing = await d.store.findRunningByEventId(v.event.eventId);
  if (existing) {
    return NextResponse.json({ ok: false, problems: [`Event ${v.event.eventId} already has a running RSVP. Nothing was sent.`], guestsEmailed: 0, statusUrl: `/events/${existing.eventId}` }, { status: 409 });
  }
  const run = await startRun(d, v.event, v.guests);
  return NextResponse.json({ ok: true, eventId: run.eventId, runId: run.runId, guests: v.guests.length, statusUrl: `/events/${run.eventId}` }, { status: 202 });
}
