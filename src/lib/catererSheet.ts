import ExcelJS from 'exceljs';
import type { GuestRow, RunRow } from './types';

export interface MenuRow { course: string; dish: string; type: string; servings: number | ''; notes: string }

/**
 * The caterer's plan as an Excel file, built for the HOST to send. The desk never emails a caterer:
 * the host downloads this, checks it, and sends it from their own mailbox.
 */
export async function buildCatererWorkbook(run: RunRow, guests: GuestRow[], input: { menu: MenuRow[]; notes: string; caterer?: string }) {
  const seated = guests.filter((g) => g.finalStatus === 'ATTENDING').sort((a, b) => a.order - b.order);
  const total = seated.reduce((n, g) => n + g.seats, 0);
  const diet = new Map<string, number>();
  for (const g of seated) for (const d of g.dietary) diet.set(d, (diet.get(d) ?? 0) + 1);
  const special = [...diet.values()].reduce((a, b) => a + b, 0);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Basil & Brass Headcount Desk';
  const brass = 'FFE0B867';
  const head = (ws: ExcelJS.Worksheet, row: number) => {
    ws.getRow(row).font = { bold: true, color: { argb: 'FF1B1408' } };
    ws.getRow(row).eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brass } }; });
  };

  // Summary
  const s = wb.addWorksheet('Summary');
  s.columns = [{ width: 28 }, { width: 46 }];
  s.addRow(['Basil & Brass: caterer plan']).font = { bold: true, size: 14 };
  s.addRow([]);
  const rows: [string, string | number][] = [
    ['Event', `${run.name} (${run.eventId})`],
    ['Final headcount (people)', total],
    ['Venue capacity', run.capacity],
    ['Guests attending (parties)', seated.length],
    ['People with no dietary requirement', Math.max(0, total - special)],
    ['RSVPs closed', run.finalSentAt ? run.finalSentAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '—'],
    ['Prepared by', 'Event host (checked before sending)'],
    ...(input.caterer ? [['Caterer', input.caterer] as [string, string]] : []),
  ];
  for (const r of rows) s.addRow(r).getCell(1).font = { bold: true };
  s.addRow([]);
  s.addRow(['Dietary requirement', 'People']);
  head(s, s.rowCount);
  const dietRows = [...diet.entries()].sort((a, b) => b[1] - a[1]);
  if (!dietRows.length) s.addRow(['None', 0]);
  for (const [k, v] of dietRows) s.addRow([k, v]);
  if (input.notes.trim()) { s.addRow([]); s.addRow(['Notes for the caterer']).font = { bold: true }; s.addRow([input.notes.trim()]); }

  // Menu (edited by the host before download)
  const m = wb.addWorksheet('Menu');
  m.columns = [{ header: 'Course', width: 16 }, { header: 'Dish', width: 34 }, { header: 'Type', width: 18 }, { header: 'Servings', width: 11 }, { header: 'Notes', width: 40 }];
  head(m, 1);
  for (const r of input.menu) m.addRow([r.course, r.dish, r.type, r.servings === '' ? '' : Number(r.servings), r.notes]);
  m.addRow([]);
  m.addRow(['', 'Total people', '', total, '']).font = { bold: true };

  // Attending parties (no email addresses: the caterer only needs counts and needs)
  const gws = wb.addWorksheet('Attending');
  gws.columns = [{ header: 'Guest ID', width: 11 }, { header: 'Name', width: 26 }, { header: 'Seats', width: 8 }, { header: 'Dietary', width: 34 }];
  head(gws, 1);
  for (const g of seated) gws.addRow([g.guestId, g.name, g.seats, g.dietary.join(', ')]);

  return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), total, diet: dietRows };
}
