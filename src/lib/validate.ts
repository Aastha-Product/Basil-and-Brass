import ExcelJS from 'exceljs';
import type { ParsedEvent, ParsedGuest } from './types';

/** One problem in the file, located as precisely as possible. */
export interface FileError { sheet: string | null; row: number | null; field: string | null; message: string }

export type ValidationResult =
  | { ok: true; event: ParsedEvent; guests: ParsedGuest[]; warnings: string[] }
  | { ok: false; errors: FileError[]; problems: string[]; hostEmail: string | null; eventId: string | null };

import { CONFIG } from './config';

export const MAX_GUESTS = CONFIG.MAX_GUESTS;
const EMAIL_RE = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/;
export const isEmail = (s: string) => EMAIL_RE.test(s);
const ID_RE = /^[A-Za-z0-9_.-]+$/;

function cellText(cell: ExcelJS.Cell | undefined): string {
  if (!cell) return '';
  const v = cell.value as unknown;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (o instanceof Date) return o.toISOString();
    if (typeof o.text === 'string') return o.text.replace(/^mailto:/i, '').trim();
    if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((r) => r.text).join('').trim();
    if (o.result !== undefined && o.result !== null) return String(o.result).trim();
    if (typeof o.hyperlink === 'string') return o.hyperlink.replace(/^mailto:/i, '').trim();
    return '';
  }
  return String(v).trim();
}

function findSheet(wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet | undefined {
  return wb.worksheets.find((w) => w.name.trim().toLowerCase() === name);
}

/** Header row = first row with any text (tolerates a title row above it). Headers are matched case-insensitively. */
function readTable(ws: ExcelJS.Worksheet, expect: string[]) {
  let headerRowNo = 1;
  for (let r = 1; r <= Math.min(ws.rowCount, 5); r++) {
    const texts: string[] = [];
    ws.getRow(r).eachCell({ includeEmpty: false }, (c) => { texts.push(cellText(c).toLowerCase().replace(/\s+/g, '_')); });
    if (texts.some((t) => expect.includes(t))) { headerRowNo = r; break; }
  }
  const headers: string[] = [];
  ws.getRow(headerRowNo).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = cellText(cell).toLowerCase().replace(/\s+/g, '_');
  });
  const rows: { rowNumber: number; get: (h: string) => string }[] = [];
  for (let r = headerRowNo + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    let any = false;
    const map: Record<string, string> = {};
    headers.forEach((h, col) => {
      if (!h) return;
      const t = cellText(row.getCell(col));
      if (t) any = true;
      map[h] = t;
    });
    if (any) rows.push({ rowNumber: r, get: (h) => map[h] ?? '' });
  }
  return { headers, rows };
}

function positiveInt(raw: string): number | null {
  if (!/^\s*\d+(\.0+)?\s*$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const VIP_YES = ['yes', 'y', 'true', '1', 'vip'];
const VIP_NO = ['', 'no', 'n', 'false', '0', '-'];

export async function validateWorkbook(buf: Buffer | ArrayBuffer | Uint8Array): Promise<ValidationResult> {
  const errors: FileError[] = [];
  const warnings: string[] = [];
  const err = (sheet: string | null, row: number | null, field: string | null, message: string) => errors.push({ sheet, row, field, message });
  const fail = (hostEmail: string | null, eventId: string | null): ValidationResult => ({
    ok: false, errors, problems: errors.map((e) => e.message), hostEmail, eventId,
  });

  const size = (buf as { byteLength?: number }).byteLength ?? 0;
  if (!size) { err(null, null, null, 'The file is empty (0 bytes). Upload the guest-list .xlsx made from the template.'); return fail(null, null); }

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as ArrayBuffer);
  } catch {
    err(null, null, null, 'The file could not be read as an Excel workbook. Upload an .xlsx file made from the template.');
    return fail(null, null);
  }

  const guestWs = findSheet(wb, 'guests');
  const eventWs = findSheet(wb, 'event');
  if (!guestWs) err('Guests', null, null, "Sheet 'Guests' is missing. Add a sheet named Guests with columns guest_id, name, email, vip.");
  if (!eventWs) err('Event', null, null, "Sheet 'Event' is missing. Add a sheet named Event with one row of event details.");

  let event: ParsedEvent | null = null;
  let hostEmailForReport: string | null = null;
  let eventIdForReport: string | null = null;

  if (eventWs) {
    const need = ['event_id', 'event_name', 'venue_capacity', 'host_email', 'reminder_gap_minutes', 'rsvp_window_minutes'];
    const { headers, rows } = readTable(eventWs, need);
    const missingCols = need.filter((h) => h !== 'event_name' && !headers.includes(h));
    for (const c of missingCols) err('Event', 1, c, `Event sheet is missing the column "${c}".`);
    if (rows.length === 0) err('Event', 2, null, 'Event sheet has no event row. Fill in one row under the headers.');
    else if (rows.length > 1) err('Event', rows[1].rowNumber, null, `Event sheet must have exactly one event row; found ${rows.length}.`);
    if (!missingCols.length && rows.length >= 1) {
      const r = rows[0];
      const row = r.rowNumber;
      const eventId = r.get('event_id');
      const hostEmail = r.get('host_email');
      eventIdForReport = eventId || null;
      if (hostEmail && isEmail(hostEmail)) hostEmailForReport = hostEmail;
      if (!eventId) err('Event', row, 'event_id', 'event_id is missing.');
      else if (!ID_RE.test(eventId)) err('Event', row, 'event_id', `event_id "${eventId}" may only contain letters, digits, ".", "-" and "_".`);
      if (!hostEmail) err('Event', row, 'host_email', 'host_email is missing, so the host cannot be told about problems or the headcount.');
      else if (!isEmail(hostEmail)) err('Event', row, 'host_email', `host_email "${hostEmail}" is not a valid email address.`);
      const capacity = positiveInt(r.get('venue_capacity'));
      if (capacity === null) err('Event', row, 'venue_capacity', `venue_capacity must be a whole number above 0 (found "${r.get('venue_capacity')}").`);
      const gap = positiveInt(r.get('reminder_gap_minutes'));
      if (gap === null) err('Event', row, 'reminder_gap_minutes', `reminder_gap_minutes must be a whole number above 0 (found "${r.get('reminder_gap_minutes')}").`);
      const win = positiveInt(r.get('rsvp_window_minutes'));
      if (win === null) err('Event', row, 'rsvp_window_minutes', `rsvp_window_minutes must be a whole number above 0 (found "${r.get('rsvp_window_minutes')}").`);
      if (gap !== null && win !== null && gap >= win) warnings.push(`reminder_gap_minutes (${gap}) is not shorter than rsvp_window_minutes (${win}), so no reminders will be sent.`);
      if (eventId && ID_RE.test(eventId) && hostEmail && isEmail(hostEmail) && capacity !== null && gap !== null && win !== null) {
        event = { eventId, name: r.get('event_name') || eventId, capacity, hostEmail, reminderGapMin: gap, windowMin: win };
      }
    }
  }

  const guests: ParsedGuest[] = [];
  if (guestWs) {
    const { headers, rows } = readTable(guestWs, ['guest_id', 'name', 'email', 'vip']);
    const missingCols = ['guest_id', 'email'].filter((h) => !headers.includes(h));
    for (const c of missingCols) err('Guests', 1, c, `Guests sheet is missing the column "${c}".`);
    const hasVip = headers.includes('vip');
    if (!missingCols.length && !hasVip) warnings.push('The Guests sheet has no "vip" column, so every guest is treated as non-VIP.');
    if (!missingCols.length && rows.length === 0) err('Guests', 2, null, 'Guest list is empty. Add at least one guest under the headers.');
    else if (rows.length > MAX_GUESTS) err('Guests', null, null, `Guest list has ${rows.length} guests; the limit is ${MAX_GUESTS} per event.`);
    else if (!missingCols.length) {
      const seenIds = new Map<string, number>();
      const seenEmails = new Map<string, { row: number; id: string }>();
      const oddVip: string[] = [];
      for (const r of rows) {
        const row = r.rowNumber;
        const id = r.get('guest_id');
        const name = r.get('name');
        const email = r.get('email').trim();
        const label = id ? `Guest ${id} (row ${row})` : `Row ${row}`;
        let rowOk = true;
        if (!id) { err('Guests', row, 'guest_id', `${label}: guest_id is missing.`); rowOk = false; }
        else if (!ID_RE.test(id)) { err('Guests', row, 'guest_id', `${label}: guest_id may only contain letters, digits, ".", "-" and "_".`); rowOk = false; }
        else if (seenIds.has(id)) { err('Guests', row, 'guest_id', `${label}: guest_id ${id} is also used in row ${seenIds.get(id)}.`); rowOk = false; }
        else seenIds.set(id, row);
        if (!email) { err('Guests', row, 'email', `${label}: email is missing.`); rowOk = false; }
        else if (!isEmail(email)) { err('Guests', row, 'email', `${label}: "${email}" is not a valid email address.`); rowOk = false; }
        else {
          const key = email.toLowerCase();
          const prev = seenEmails.get(key);
          if (prev) { err('Guests', row, 'email', `${label}: email ${email} is also used by ${prev.id || 'a guest'} in row ${prev.row}.`); rowOk = false; }
          else seenEmails.set(key, { row, id });
        }
        const vipRaw = hasVip ? r.get('vip').trim().toLowerCase() : '';
        let vip = false;
        if (VIP_YES.includes(vipRaw)) vip = true;
        else if (!VIP_NO.includes(vipRaw)) oddVip.push(`${id || 'row ' + row} ("${r.get('vip')}")`);
        if (rowOk) guests.push({ guestId: id, name, email, vip });
      }
      if (oddVip.length) warnings.push(`Unrecognised vip value for ${oddVip.join(', ')}; treated as not VIP. Use Yes or No.`);
    }
  }

  if (errors.length || !event) {
    if (!errors.length) err(null, null, null, 'The file is incomplete.');
    return fail(hostEmailForReport, eventIdForReport);
  }
  return { ok: true, event, guests, warnings };
}
