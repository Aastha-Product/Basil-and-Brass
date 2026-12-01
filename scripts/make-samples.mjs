// Builds the sample workbooks in public/samples. Every guest is on example.com, so the desk
// records them but never emails them. Run: node scripts/make-samples.mjs
import ExcelJS from 'exceljs';
import { mkdirSync } from 'node:fs';

const FIRST = ['Neha', 'Ravi', 'Asha', 'Kabir', 'Meera', 'Arjun', 'Priya', 'Vikram', 'Ananya', 'Rohan', 'Isha', 'Karan', 'Divya', 'Aditya', 'Pooja', 'Siddharth', 'Kavya', 'Nikhil', 'Sneha', 'Rahul', 'Tara', 'Manish', 'Riya', 'Varun', 'Nisha'];
const LAST = ['Sharma', 'Iyer', 'Kulkarni', 'Mehta', 'Rao', 'Desai', 'Nair', 'Joshi', 'Patil', 'Kapoor'];
const header = (ws) => { ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => { c.width = 22; }); };

async function build(file, { eventId, name, capacity, gap, window, guests, vips, invalid = false }) {
  const wb = new ExcelJS.Workbook();
  const g = wb.addWorksheet('Guests');
  g.addRow(['guest_id', 'name', 'email', 'vip']);
  for (let i = 0; i < guests; i++) {
    const n = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;
    const email = invalid && i === 2 ? '' : `${n.toLowerCase().replace(' ', '.')}${i >= FIRST.length ? i : ''}@example.com`;
    g.addRow([invalid && i === 4 ? 'G002' : `G${String(i + 1).padStart(3, '0')}`, n, email, i < vips ? 'Yes' : 'No']);
  }
  header(g);
  const e = wb.addWorksheet('Event');
  e.addRow(['event_id', 'event_name', 'venue_capacity', 'host_email', 'reminder_gap_minutes', 'rsvp_window_minutes']);
  e.addRow([eventId, name, invalid ? 'forty' : capacity, invalid ? '' : 'host@example.com', gap, window]);
  header(e);
  await wb.xlsx.writeFile(`public/samples/${file}`);
  console.log('wrote', file);
}

mkdirSync('public/samples', { recursive: true });
await build('BasilBrass_Sample_5_guests.xlsx', { eventId: 'SAMPLE-05', name: 'Client Dinner (sample)', capacity: 4, gap: 15, window: 45, guests: 5, vips: 1 });
await build('BasilBrass_Sample_Assignment_20_guests.xlsx', { eventId: 'EV-01', name: 'Annual Client Dinner', capacity: 14, gap: 15, window: 45, guests: 20, vips: 3 });
await build('BasilBrass_Sample_50_guests.xlsx', { eventId: 'SAMPLE-50', name: 'Corporate Offsite (sample)', capacity: 40, gap: 20, window: 60, guests: 50, vips: 5 });
await build('BasilBrass_Sample_Invalid.xlsx', { eventId: 'BROKEN-01', name: 'Broken file (sample)', capacity: 10, gap: 15, window: 45, guests: 6, vips: 1, invalid: true });
