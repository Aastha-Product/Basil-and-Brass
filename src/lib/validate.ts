import ExcelJS from 'exceljs';
import type { ParsedEvent, ParsedGuest } from './types';

export type ValidationResult =
  | { ok: true; event: ParsedEvent; guests: ParsedGuest[] }
  | { ok: false; problems: string[]; hostEmail: string | null; eventId: string | null };

const EMAIL_RE = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/;
export const isEmail = (s: string) => EMAIL_RE.test(s);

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

function readTable(ws: ExcelJS.Worksheet) {
  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = cellText(cell).toLowerCase();
  });
  const rows: { rowNumber: number; get: (h: string) => string }[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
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
  if (!/^\d+(\.0+)?$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function validateWorkbook(buf: Buffer | ArrayBuffer | Uint8Array): Promise<ValidationResult> {
  const problems: string[] = [];
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as ArrayBuffer);
  } catch {
    return { ok: false, problems: ['The file could not be read. Upload an .xlsx file made from the template.'], hostEmail: null, eventId: null };
  }

  const guestWs = findSheet(wb, 'guests');
  const eventWs = findSheet(wb, 'event');
  if (!guestWs) problems.push('Missing sheet: "Guests".');
  if (!eventWs) problems.push('Missing sheet: "Event".');

  let event: ParsedEvent | null = null;
  let hostEmailForReport: string | null = null;
  let eventIdForReport: string | null = null;

  if (eventWs) {
    const { headers, rows } = readTable(eventWs);
    const need = ['event_id', 'event_name', 'venue_capacity', 'host_email', 'reminder_gap_minutes', 'rsvp_window_minutes'];
    const missingCols = need.filter((h) => !headers.includes(h));
    if (missingCols.length) problems.push(`Event sheet is missing column(s): ${missingCols.join(', ')}.`);
    if (rows.length === 0) problems.push('Event sheet has no event row.');
    else if (rows.length > 1) problems.push('Event sheet must have exactly one event row; found ' + rows.length + '.');
    if (!missingCols.length && rows.length === 1) {
      const r = rows[0];
      const eventId = r.get('event_id');
      const name = r.get('event_name');
      const hostEmail = r.get('host_email');
      eventIdForReport = eventId || null;
      if (hostEmail && isEmail(hostEmail)) hostEmailForReport = hostEmail;
      if (!eventId) problems.push('Event row: event_id is missing.');
      else if (!/^[A-Za-z0-9_-]+$/.test(eventId)) problems.push('Event row: event_id may only contain letters, digits, "-" and "_".');
      if (!name) problems.push('Event row: event_name is missing.');
      if (!hostEmail) problems.push('Event row: host_email is missing, so the host cannot be told about problems or the headcount.');
      else if (!isEmail(hostEmail)) problems.push(`Event row: host_email "${hostEmail}" is not a valid email address.`);
      const capacity = positiveInt(r.get('venue_capacity'));
      if (capacity === null) problems.push('Event row: venue_capacity must be a positive whole number.');
      const gap = positiveInt(r.get('reminder_gap_minutes'));
      if (gap === null) problems.push('Event row: reminder_gap_minutes must be a positive whole number.');
      const win = positiveInt(r.get('rsvp_window_minutes'));
      if (win === null) problems.push('Event row: rsvp_window_minutes must be a positive whole number.');
      if (eventId && name && hostEmail && isEmail(hostEmail) && capacity !== null && gap !== null && win !== null && /^[A-Za-z0-9_-]+$/.test(eventId)) {
        event = { eventId, name, capacity, hostEmail, reminderGapMin: gap, windowMin: win };
      }
    }
  }

  const guests: ParsedGuest[] = [];
  if (guestWs) {
    const { headers, rows } = readTable(guestWs);
    const need = ['guest_id', 'name', 'email', 'vip'];
    const missingCols = need.filter((h) => !headers.includes(h));
    if (missingCols.length) problems.push(`Guests sheet is missing column(s): ${missingCols.join(', ')}.`);
    else if (rows.length === 0) problems.push('The guest list is empty.');
    else {
      const seenIds = new Map<string, number>();
      const seenEmails = new Map<string, string>();
      for (const r of rows) {
        const id = r.get('guest_id');
        const name = r.get('name');
        const email = r.get('email');
        const vipRaw = r.get('vip').toLowerCase();
        const label = id ? `guest ${id} (row ${r.rowNumber})` : `row ${r.rowNumber}`;
        let rowOk = true;
        if (!id) { problems.push(`Guests ${label}: guest_id is missing.`); rowOk = false; }
        else if (!/^[A-Za-z0-9_-]+$/.test(id)) { problems.push(`Guests ${label}: guest_id may only contain letters, digits, "-" and "_".`); rowOk = false; }
        else if (seenIds.has(id)) { problems.push(`Guests ${label}: guest_id ${id} is already used in row ${seenIds.get(id)}.`); rowOk = false; }
        else seenIds.set(id, r.rowNumber);
        if (!name) { problems.push(`Guests ${label}: name is missing.`); rowOk = false; }
        if (!email) { problems.push(`Guests ${label}: email is missing.`); rowOk = false; }
        else if (!isEmail(email)) { problems.push(`Guests ${label}: "${email}" is not a valid email address.`); rowOk = false; }
        else {
          const key = email.toLowerCase();
          if (seenEmails.has(key)) { problems.push(`Guests ${label}: email ${email} is also used by ${seenEmails.get(key)}.`); rowOk = false; }
          else seenEmails.set(key, id || `row ${r.rowNumber}`);
        }
        let vip = false;
        if (['yes', 'y', 'true', '1'].includes(vipRaw)) vip = true;
        else if (['', 'no', 'n', 'false', '0'].includes(vipRaw)) vip = false;
        else { problems.push(`Guests ${label}: vip must be Yes or No, found "${r.get('vip')}".`); rowOk = false; }
        if (rowOk) guests.push({ guestId: id, name, email, vip });
      }
    }
  }

  if (problems.length || !event) {
    return { ok: false, problems: problems.length ? problems : ['The file is incomplete.'], hostEmail: hostEmailForReport, eventId: eventIdForReport };
  }
  return { ok: true, event, guests };
}
