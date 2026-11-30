'use client';
import { useState } from 'react';

export default function Home() {
  const [msg, setMsg] = useState<{ ok: boolean; lines: string[]; link?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/events', { method: 'POST', body: new FormData(e.currentTarget) });
      const j = await res.json();
      if (j.ok) setMsg({ ok: true, lines: [`Started ${j.eventId} with ${j.guests} guests. Invites are going out.`], link: j.statusUrl });
      else setMsg({ ok: false, lines: [...j.problems, j.hostNotified ? 'The host was emailed. No guest was contacted.' : 'No guest was contacted.'] });
    } catch {
      setMsg({ ok: false, lines: ['Upload failed. Nothing was sent to guests.'] });
    }
    setBusy(false);
  }

  return (
    <main>
      <h1>Basil &amp; Brass RSVP</h1>
      <p>Upload the guest workbook (sheets: Guests and Event). Guests are emailed, replies are read automatically, and the host gets the final headcount when the window closes.</p>
      <form onSubmit={submit}>
        <input type="file" name="file" accept=".xlsx" required />{' '}
        <button disabled={busy}>{busy ? 'Checking…' : 'Start RSVP'}</button>
      </form>
      {msg && (
        <div style={{ marginTop: 16, padding: 12, border: `1px solid ${msg.ok ? 'green' : 'crimson'}` }}>
          {msg.lines.map((l, i) => <p key={i} style={{ margin: '4px 0' }}>{l}</p>)}
          {msg.link && <a href={msg.link}>Open status page</a>}
        </div>
      )}
    </main>
  );
}
