'use client';
import { useEffect, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = { course: string; dish: string; type: string; servings: number | ''; notes: string };

/** Suggested starting menu from the real counts; the host edits it before sending. */
function suggested(total: number, diet: [string, number][]): Row[] {
  const special = diet.reduce((n, [, v]) => n + v, 0);
  const rows: Row[] = [
    { course: 'Welcome drink', dish: 'Mocktail and fresh lime soda', type: 'All', servings: total, notes: '' },
    { course: 'Starter', dish: 'Chef’s starter platter', type: 'Standard', servings: Math.max(0, total - special), notes: '' },
    { course: 'Main', dish: 'Chef’s main course', type: 'Standard', servings: Math.max(0, total - special), notes: '' },
  ];
  for (const [k, v] of diet) rows.push({ course: 'Main', dish: `${k} main course`, type: k, servings: v, notes: k === 'Nut allergy' ? 'Keep nut-free, separate prep' : '' });
  rows.push({ course: 'Dessert', dish: 'Dessert of the day', type: 'All', servings: total, notes: '' });
  return rows;
}

export default function CatererCard({ run, total, diet }: { run: any; total: number; diet: [string, number][] }) {
  const key = `bb-caterer-${run.runId}`;
  const [rows, setRows] = useState<Row[]>(() => suggested(total, diet));
  const [notes, setNotes] = useState('');
  const [caterer, setCaterer] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Remember edits in this browser so the host can come back to them.
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(key) ?? 'null'); if (saved) { setRows(saved.rows ?? rows); setNotes(saved.notes ?? ''); setCaterer(saved.caterer ?? ''); } } catch { /* storage unavailable */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify({ rows, notes, caterer })); } catch { /* ignore */ } }, [key, rows, notes, caterer]);

  const set = (i: number, k: keyof Row, v: any) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: k === 'servings' ? (v === '' ? '' : Number(v)) : v } : x)));
  const dietLine = diet.length ? diet.map(([k, v]) => `${k}: ${v}`).join(', ') : 'None';

  async function download() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/events/${run.runId}/caterer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ menu: rows, notes, caterer }) });
      if (!r.ok) { setMsg((await r.json().catch(() => ({}))).error ?? 'Could not build the file.'); setBusy(false); return; }
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${run.eventId}-caterer-plan.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
      setMsg('Downloaded. Attach it to your email to the caterer.');
    } catch { setMsg('Could not reach the server.'); }
    setBusy(false);
  }

  const subject = `${run.name} (${run.eventId}): final headcount ${total}`;
  const body = [
    'Hello,',
    '',
    `Here is the final plan for ${run.name}.`,
    '',
    `Final headcount: ${total} people`,
    `Dietary requirements: ${dietLine}`,
    '',
    'Menu:',
    ...rows.filter((r) => r.dish).map((r) => `- ${r.course}: ${r.dish}${r.type && r.type !== 'All' ? ` (${r.type})` : ''}${r.servings !== '' ? ` × ${r.servings}` : ''}${r.notes ? ` · ${r.notes}` : ''}`),
    ...(notes.trim() ? ['', `Notes: ${notes.trim()}`] : []),
    '',
    `The full plan is attached (${run.eventId}-caterer-plan.xlsx).`,
    '',
    'Thank you,',
    'Basil & Brass Events',
  ].join('\n');
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(caterer)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const mailto = `mailto:${encodeURIComponent(caterer)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="card caterer">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Send the plan to your caterer</h2>
        <span className="pill warn">you send it, not the desk</span>
      </div>
      <p className="muted" style={{ fontSize: 14, margin: '6px 0 14px' }}>
        Check the numbers, edit the menu, download the Excel and send it from your own email. The desk itself never contacts the caterer: the final check stays with you.
      </p>

      <div className="cat-facts">
        <div><span className="kicker">Headcount</span><b>{total}</b></div>
        <div><span className="kicker">Capacity</span><b>{run.capacity}</b></div>
        <div style={{ flex: 2 }}><span className="kicker">Dietary</span><b style={{ fontSize: 16 }}>{dietLine}</b></div>
      </div>

      <div className="scroll" style={{ marginTop: 12 }}>
        <table className="menu">
          <thead><tr><th>Course</th><th>Dish</th><th>Type</th><th>Servings</th><th>Notes</th><th /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td><input value={r.course} onChange={(e) => set(i, 'course', e.target.value)} placeholder="Course" /></td>
                <td><input value={r.dish} onChange={(e) => set(i, 'dish', e.target.value)} placeholder="Dish" /></td>
                <td><input value={r.type} onChange={(e) => set(i, 'type', e.target.value)} placeholder="Vegetarian, Jain…" /></td>
                <td style={{ width: 90 }}><input type="number" min={0} value={r.servings} onChange={(e) => set(i, 'servings', e.target.value)} /></td>
                <td><input value={r.notes} onChange={(e) => set(i, 'notes', e.target.value)} placeholder="Optional" /></td>
                <td><button className="icon-btn" title="Remove row" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <button className="chip" onClick={() => setRows((x) => [...x, { course: '', dish: '', type: '', servings: '', notes: '' }])}>+ Add dish</button>
        <button className="chip" onClick={() => setRows(suggested(total, diet))}>Reset to suggested menu</button>
      </div>

      <div className="cat-grid">
        <label>Caterer email (used only in your own email)<input type="email" value={caterer} onChange={(e) => setCaterer(e.target.value)} placeholder="caterer@example.com" /></label>
        <label>Notes for the caterer<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Serving time, setup, allergies to watch…" /></label>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
        <button className="btn" onClick={download} disabled={busy}>{busy ? 'Building…' : '⬇ Download caterer Excel'}</button>
        <a className="btn ghost" href={gmail} target="_blank" rel="noreferrer">✉ Email caterer (Gmail)</a>
        <a className="btn ghost" href={mailto}>Other mail app</a>
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>Step 1: download the Excel. Step 2: open the email (filled in for you) and attach the file. Your edits are saved in this browser.</p>
      {msg && <div className="msg ok" style={{ marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
