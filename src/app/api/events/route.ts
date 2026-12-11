import { NextResponse } from 'next/server';
import { apiStatus, CORS } from '@/lib/api';
import { CONFIG } from '@/lib/config';
import { rejection } from '@/lib/emails';
import { renderEmailHtml } from '@/lib/emailHtml';
import { isTestAddress, startRun } from '@/lib/engine';
import { deps } from '@/lib/services';
import { counts } from '@/lib/summary';
import { isEmail, validateWorkbook, type FileError } from '@/lib/validate';

export const runtime = 'nodejs';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BYTES = CONFIG.MAX_FILE_BYTES;
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: CORS });
const rejected = (errors: FileError[], extra: Record<string, unknown> = {}) =>
  json({ ok: false, status: 'rejected', errors, problems: errors.map((e) => e.message), guestsEmailed: 0, ...extra }, 400);
const tooBig = () => rejected([{ sheet: null, row: null, field: null, message: 'The file is larger than 5 MB. Upload the guest-list template only.' }]);

/** Reads the workbook from multipart/form-data (field "file", or any file field) or from a raw request body. */
type Upload = { buf: Buffer; fields: Record<string, string> };
async function readUpload(req: Request): Promise<Upload | { problem: string }> {
  const type = req.headers.get('content-type') ?? '';
  if (type.includes('multipart/form-data') || type.includes('application/x-www-form-urlencoded')) {
    let form: FormData;
    try { form = await req.formData(); } catch { return { problem: 'The upload could not be read. Send the .xlsx file as multipart/form-data (field "file") or as the raw request body.' }; }
    const f = (form.get('file') ?? [...form.values()].find((v) => typeof v !== 'string')) as File | null | undefined;
    if (!f || typeof f === 'string') return { problem: 'No file was attached. Send the .xlsx file in a form field named "file".' };
    if (f.size > MAX_BYTES) return { problem: 'TOO_BIG' };
    const fields: Record<string, string> = {};
    for (const [k, v] of form.entries()) if (typeof v === 'string') fields[k] = v;
    return { buf: Buffer.from(await f.arrayBuffer()), fields };
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > MAX_BYTES) return { problem: 'TOO_BIG' };
  return { buf, fields: {} }; // an empty body is reported by the validator as a 0-byte file
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

/** GET /api/events: every run, newest first. */
export async function GET() {
  try {
    const { store } = deps();
    const runs = await store.listRecentRuns(200);
    const out = [];
    for (const r of runs) {
      const c = counts(r, await store.listGuests(r.runId));
      out.push({ runId: r.runId, eventId: r.eventId, eventName: r.name, status: apiStatus(r), startedAt: r.firstEmailAt ?? r.createdAt, closesAt: r.closesAt, capacity: r.capacity, guests: c.total, attending: c.attending, seats: c.seats });
    }
    return json({ runs: out }, 200);
  } catch (e) {
    return json({ error: 'Could not list events.', detail: e instanceof Error ? e.message : String(e) }, 500);
  }
}

/** POST /api/events: upload one event's guest list; a valid file starts at once. */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return tooBig();
    const up = await readUpload(req);
    if ('problem' in up) return up.problem === 'TOO_BIG' ? tooBig() : rejected([{ sheet: null, row: null, field: 'file', message: up.problem }]);

    const d = deps();
    const v = await validateWorkbook(up.buf);
    // Optional form fields chosen on the New event page override the Event sheet's name and capacity.
    if (v.ok) {
      const name = (up.fields.event_name ?? '').trim();
      const capRaw = (up.fields.venue_capacity ?? '').trim();
      if (name) {
        if (name.length > 120) return rejected([{ sheet: 'Event', row: null, field: 'event_name', message: 'The event name is longer than 120 characters.' }]);
        v.event = { ...v.event, name };
      }
      if (capRaw) {
        const cap = Number(capRaw);
        if (!Number.isInteger(cap) || cap < 1 || cap > 10000) return rejected([{ sheet: 'Event', row: null, field: 'venue_capacity', message: `Capacity must be a whole number from 1 to 10,000 (got "${capRaw}").` }]);
        v.event = { ...v.event, capacity: cap };
      }
      // Reminder gap and RSVP window chosen on the New event page (it sets 15 and 45 by default).
      const mins = (k: 'reminder_gap_minutes' | 'rsvp_window_minutes', label: string) => {
        const raw = (up.fields[k] ?? '').trim();
        if (!raw) return null;
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 1 || n > 10080) return { error: `${label} must be a whole number of minutes from 1 to 10,080 (got "${raw}").` };
        return { n };
      };
      const gap = mins('reminder_gap_minutes', 'Reminder gap');
      const win = mins('rsvp_window_minutes', 'RSVP window');
      for (const [x, field] of [[gap, 'reminder_gap_minutes'], [win, 'rsvp_window_minutes']] as const) {
        if (x && 'error' in x) return rejected([{ sheet: 'Event', row: null, field, message: x.error! }]);
      }
      if (gap && 'n' in gap) v.event = { ...v.event, reminderGapMin: gap.n! };
      if (win && 'n' in win) v.event = { ...v.event, windowMin: win.n! };
    }
    // ?check=1: validate and preview only. Nothing is stored and nobody (guest or host) is emailed.
    if (new URL(req.url).searchParams.get('check') === '1') {
      if (!v.ok) return rejected(v.errors, { eventId: v.eventId, checkOnly: true });
      const replaces = await d.store.findRunningByEventId(v.event.eventId);
      return json({
        ok: true, checkOnly: true, event: v.event, warnings: v.warnings, replaces: replaces ? { runId: replaces.runId, name: replaces.name } : null,
        guests: v.guests.map((g) => ({ ...g, testAddress: isTestAddress(g.email) })),
        hostTestAddress: isTestAddress(v.event.hostEmail),
      }, 200);
    }
    if (!v.ok) {
      let hostNotified = false;
      if (v.hostEmail && isEmail(v.hostEmail) && !isTestAddress(v.hostEmail)) {
        const tpl = rejection(v.eventId, v.problems);
        try { await d.gateway.send({ to: v.hostEmail, subject: tpl.subject, text: tpl.text, html: renderEmailHtml({ kind: 'REJECTION', subject: tpl.subject, text: tpl.text, problems: v.problems }) }); hostNotified = true; } catch { /* reported below */ }
      }
      return rejected(v.errors, { eventId: v.eventId, hostNotified });
    }

    // Same event ID uploaded again: the new upload replaces any active run of that event.
    const superseded: string[] = [];
    for (let old = await d.store.findRunningByEventId(v.event.eventId); old; old = await d.store.findRunningByEventId(v.event.eventId)) {
      await d.store.updateRun(old.runId, { status: 'SUPERSEDED' });
      await d.store.audit(old.runId, 'run_stopped', { reason: 'superseded by a newer upload of the same event ID' }, d.now());
      superseded.push(old.runId);
    }

    const run = await startRun(d, v.event, v.guests);
    return json({
      ok: true, runId: run.runId, eventId: run.eventId, eventName: run.name, status: apiStatus(run),
      startedAt: run.firstEmailAt, closesAt: run.closesAt, guests: v.guests.length, warnings: v.warnings,
      superseded, statusUrl: `/events/${run.runId}`, reportUrl: `/api/events/${run.runId}/report`,
    }, 201);
  } catch (e) {
    return json({ ok: false, status: 'error', errors: [{ sheet: null, row: null, field: null, message: 'Something went wrong while starting the event. Nothing was sent to guests.' }], detail: e instanceof Error ? e.message : String(e) }, 500);
  }
}
