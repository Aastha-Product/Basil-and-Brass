import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildCatererWorkbook } from '../src/lib/catererSheet';
import type { GuestRow, RunRow } from '../src/lib/types';

const run: RunRow = { runId: 'r', eventId: 'EV-01', name: 'Dinner', capacity: 10, hostEmail: 'h@x.com', reminderGapMin: 15, windowMin: 45, status: 'CLOSED', firstEmailAt: null, closesAt: null, finalSentAt: new Date('2026-12-01T16:00:00Z'), lockUntil: null, createdAt: new Date() };
const g = (id: string, status: 'ATTENDING' | 'DECLINED', seats: number, dietary: string[]): GuestRow => ({ runId: 'r', guestId: id, name: id, email: `${id}@x.com`, vip: false, order: Number(id.slice(1)), answer: 'YES', plusOnes: seats - 1, dietary, decidedAt: null, remindersSent: 0, clarifySent: false, invited: true, lastEmailedAt: null, finalStatus: status, seats });

describe('caterer plan workbook', () => {
  it('has the headcount, dietary counts, the edited menu, and no guest emails', async () => {
    const out = await buildCatererWorkbook(run, [g('G1', 'ATTENDING', 2, ['Vegetarian', 'Vegetarian']), g('G2', 'ATTENDING', 1, ['Jain']), g('G3', 'DECLINED', 0, [])], {
      menu: [{ course: 'Main', dish: 'Paneer tikka', type: 'Vegetarian', servings: 2, notes: '' }], notes: 'Serve at 8 pm',
    });
    expect(out.total).toBe(3);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(out.buffer as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Summary', 'Menu', 'Attending']);
    const summary = JSON.stringify(wb.getWorksheet('Summary')!.getSheetValues());
    expect(summary).toContain('Final headcount (people)');
    expect(summary).toContain('"Vegetarian",2');
    expect(summary).toContain('Serve at 8 pm');
    expect(JSON.stringify(wb.getWorksheet('Menu')!.getSheetValues())).toContain('Paneer tikka');
    const all = JSON.stringify(wb.worksheets.map((w) => w.getSheetValues()));
    expect(all).not.toContain('@x.com');
    expect(wb.getWorksheet('Attending')!.rowCount).toBe(3); // header + 2 attending parties
  });
});
