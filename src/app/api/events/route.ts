import { NextResponse } from 'next/server';
import { rejection } from '@/lib/emails';
import { isTestAddress, startRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { isEmail, validateWorkbook } from '@/lib/validate';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BYTES = 2 * 1024 * 1024; // a 120-guest roster is a few KB; 2 MB is generous
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' };
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: CORS });
const tooBig = () => json({ ok: false, problems: ['File is larger than 2 MB. Upload the guest-list template only.'], guestsEmailed: 0 }, 413);

/**
 * Reads the workbook from whatever shape an automated client sends:
 * multipart/form-data (any field name), or the raw file bytes as the request body.
 */
async function readUpload(req: Request): Promise<Buffer | { problem: string }> {
  const type = req.headers.get('content-type') ?? '';
  if (type.includes('multipart/form-data') || type.includes('application/x-www-form-urlencoded')) {
    let form: FormData;
    try { form = await req.formData(); } catch { return { problem: 'The upload could not be read. Send the .xlsx file as multipart/form-data (field "file") or as the raw request body.' }; }
    const f = (form.get('file') ?? [...form.values()].find((v) => typeof v !== 'string')) as File | null | undefined;
    if (!f || typeof f === 'string') return { problem: 'No file was attached. Send the .xlsx file in a form field named "file".' };
    if (f.size > MAX_BYTES) return { problem: 'TOO_BIG' };
    return Buffer.from(await f.arrayBuffer());
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length) return { problem: 'The request was empty. Send the .xlsx file as multipart/form-data (field "file") or as the raw request body.' };
  if (buf.length > MAX_BYTES) return { problem: 'TOO_BIG' };
  return buf;
}

/** Same event, same guests and settings: a repeated upload of an identical file. */
const fingerprint = (e: object, guests: object[]) => JSON.stringify([e, guests]);

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  return json({
    ok: true,
    usage: 'POST the guest-list .xlsx (sheets "Guests" and "Event") to this URL, as multipart/form-data in a field named "file" or as the raw request body.',
    responses: { 202: 'accepted: invitations are going out', 200: 'same file already running: nothing re-sent', 422: 'invalid file: problems listed, no guest emailed', 413: 'file too large', 400: 'nothing uploaded' },
  }, 200);
}

export async function POST(req: Request) {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return tooBig();
  const up = await readUpload(req);
  if (!Buffer.isBuffer(up)) return up.problem === 'TOO_BIG' ? tooBig() : json({ ok: false, problems: [up.problem], guestsEmailed: 0 }, 400);

  const d = deps();
  const v = await validateWorkbook(up);
  if (!v.ok) {
    let hostNotified = false;
    if (v.hostEmail && isEmail(v.hostEmail) && !isTestAddress(v.hostEmail)) {
      const tpl = rejection(v.eventId, v.problems);
      try {
        await d.gateway.send({ to: v.hostEmail, subject: tpl.subject, text: tpl.text });
        hostNotified = true;
      } catch { /* reported below */ }
    }
    return json({ ok: false, eventId: v.eventId, problems: v.problems, hostNotified, guestsEmailed: 0 }, 422);
  }

  // Same event ID already running?
  const existing = await d.store.findRunningByEventId(v.event.eventId);
  if (existing) {
    const guests = await d.store.listGuests(existing.runId);
    const same = fingerprint(
      { n: existing.name, c: existing.capacity, h: existing.hostEmail, g: existing.reminderGapMin, w: existing.windowMin },
      guests.sort((a, b) => a.order - b.order).map((g) => [g.guestId, g.name, g.email.toLowerCase(), g.vip]),
    ) === fingerprint(
      { n: v.event.name, c: v.event.capacity, h: v.event.hostEmail, g: v.event.reminderGapMin, w: v.event.windowMin },
      v.guests.map((g) => [g.guestId, g.name, g.email.toLowerCase(), g.vip]),
    );
    if (same) {
      // Identical file uploaded again: keep the running event, email nobody twice.
      return json({ ok: true, eventId: existing.eventId, runId: existing.runId, guests: guests.length, alreadyRunning: true, statusUrl: `/events/${encodeURIComponent(existing.eventId)}` }, 200);
    }
    // A changed file for the same event: it replaces the earlier run.
    await d.store.updateRun(existing.runId, { status: 'CLOSED' });
    await d.store.audit(existing.runId, 'run_stopped', { reason: 'replaced by a newer upload of the same event ID' }, d.now());
  }
  const run = await startRun(d, v.event, v.guests);
  return json({ ok: true, eventId: run.eventId, runId: run.runId, guests: v.guests.length, statusUrl: `/events/${encodeURIComponent(run.eventId)}` }, 202);
}
