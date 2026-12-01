'use client';
import { useState } from 'react';

export default function NewEvent() {
  const [msg, setMsg] = useState<{ ok: boolean; lines: string[]; link?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/events', { method: 'POST', body: new FormData(e.currentTarget) });
      const j = await res.json().catch(() => ({ ok: false, problems: [`The server answered ${res.status}.`] }));
      if (j.ok) setMsg({ ok: true, lines: [`Started ${j.eventId} with ${j.guests} guests. Invitations are going out now.`], link: j.statusUrl });
      else setMsg({ ok: false, lines: [...(j.problems ?? ['The file was not accepted.']), j.hostNotified ? 'The host was emailed this list. No guest was contacted.' : 'No guest was contacted.'], link: j.statusUrl });
    } catch {
      setMsg({ ok: false, lines: ['Upload failed. Nothing was sent to guests.'] });
    }
    setBusy(false);
  }

  return (
    <main>
      <p><a href="/">← Dashboard</a></p>
      <h1>New event</h1>
      <p className="muted">Upload the guest list. The desk checks the whole file first. If it's valid, invitations go out straight away; if not, nothing is sent and you see exactly what to fix.</p>

      <form onSubmit={submit} className="drop">
        <p style={{ fontWeight: 700, marginTop: 0 }}>Choose the guest list (.xlsx)</p>
        <input type="file" name="file" accept=".xlsx" required />{' '}
        <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Start RSVP'}</button>
      </form>

      {msg && (
        <div className={`msg ${msg.ok ? 'ok' : 'bad'}`}>
          {msg.lines.map((l, i) => <p key={i} style={{ margin: '4px 0' }}>{l}</p>)}
          {msg.link && <a href={msg.link}>Open the event page →</a>}
        </div>
      )}

      <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>What the file needs</h2>
          <ul>
            <li>Sheet <b>Guests</b>: guest_id, name, email, vip (Yes/No)</li>
            <li>Sheet <b>Event</b> (one row): event_id, event_name, venue_capacity, host_email, reminder_gap_minutes, rsvp_window_minutes</li>
            <li>Every guest has a unique ID and their own email address</li>
            <li>Capacity, gap and window are whole numbers above 0</li>
          </ul>
          <a href="/BasilBrass_Input_Template.xlsx" download>Download the template</a>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>What happens next</h2>
          <ul>
            <li>Every guest gets one invitation asking: coming? bringing anyone? dietary needs?</li>
            <li>Non-repliers get up to two reminders. Decliners and opt-outs are never emailed again.</li>
            <li>A clear yes gets a confirmation; an unclear reply gets one clarifying question.</li>
            <li>When the window closes: VIPs first, then by reply time, never over capacity. Waitlisted guests are told.</li>
            <li>The host gets the final headcount and any VIP escalations. The caterer is never contacted.</li>
            <li>Test addresses (example.com and similar) are recorded but never emailed.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
