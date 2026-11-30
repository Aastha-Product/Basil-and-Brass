import { NextResponse } from 'next/server';
import { rejection } from '@/lib/emails';
import { startRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { isEmail, validateWorkbook } from '@/lib/validate';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  let buf: Buffer;
  try {
    const form = await req.formData();
    const f = form.get('file');
    if (!(f instanceof File)) return NextResponse.json({ ok: false, problems: ['No file uploaded (field name must be "file").'] }, { status: 400 });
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
    return NextResponse.json({ ok: false, problems: [`Event ${v.event.eventId} already has a running RSVP. Nothing was sent.`], guestsEmailed: 0 }, { status: 409 });
  }
  const run = await startRun(d, v.event, v.guests);
  return NextResponse.json({ ok: true, eventId: run.eventId, runId: run.runId, guests: v.guests.length, statusUrl: `/events/${run.eventId}` }, { status: 202 });
}
