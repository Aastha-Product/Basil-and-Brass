'use client';
import { useRef, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Msg = { ok: boolean; title: string; lines: string[]; warnings?: string[]; link?: string };

export default function NewEvent() {
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // A file starts processing as soon as it is chosen or dropped: no extra click.
  async function upload(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/events', { method: 'POST', body: fd });
      const j: any = await res.json().catch(() => ({ ok: false, problems: [`The server answered ${res.status}.`] }));
      if (j.ok) {
        setMsg({ ok: true, title: `${j.eventId} started: invitations are going out to ${j.guests} guest${j.guests === 1 ? '' : 's'}.`, lines: [`RSVPs close at ${new Date(j.closesAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })} IST.`, ...(j.superseded?.length ? ['This replaces the earlier upload of the same event ID, which has stopped emailing.'] : [])], warnings: j.warnings, link: j.statusUrl });
        if (!j.warnings?.length) setTimeout(() => { window.location.href = j.statusUrl; }, 1200);
      } else {
        setMsg({ ok: false, title: 'Paused before anything went out. Fix these and upload again:', lines: [...(j.problems ?? ['The file was not accepted.']), j.hostNotified ? 'The host has been emailed this list. No guest was contacted.' : 'No guest was contacted.'] });
      }
    } catch {
      setMsg({ ok: false, title: 'Upload failed.', lines: ['Nothing was sent to guests. Check your connection and try again.'] });
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <main>
      <p><a href="/">← Dashboard</a></p>
      <h1>New event</h1>
      <p className="lead">Drop in the guest list. The desk checks the whole file first. If it's valid, invitations go out straight away; if not, nothing is sent and you see exactly what to fix.</p>

      <div
        className="drop"
        style={over ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : undefined}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files?.[0]); }}
      >
        <p style={{ fontWeight: 700, margin: '0 0 6px', fontSize: 17 }}>{busy ? 'Checking the file and sending invitations…' : 'Drop the guest list here'}</p>
        <p className="muted" style={{ margin: '0 0 12px' }}>or choose an .xlsx file · one file per event · up to 1,000 guests · starts automatically</p>
        <input ref={input} type="file" name="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
      </div>

      {msg && (
        <div className={`msg ${msg.ok ? 'ok' : 'bad'}`}>
          <p style={{ margin: '0 0 6px', fontWeight: 700 }}>{msg.title}</p>
          {msg.lines.map((l, i) => <p key={i} style={{ margin: '4px 0' }}>{msg.ok ? '' : '• '}{l}</p>)}
          {msg.warnings?.map((w, i) => <p key={`w${i}`} style={{ margin: '4px 0' }}><span className="pill warn">Warning</span> {w}</p>)}
          {msg.link && <p style={{ margin: '8px 0 0' }}><a href={msg.link}>Open the live event page →</a></p>}
        </div>
      )}

      <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>What the file needs</h2>
          <ul>
            <li>Sheet <b>Guests</b>: guest_id, name, email, vip (Yes/No; blank means No)</li>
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
            <li>Every reply gets an answer; an unclear one gets one clarifying question.</li>
            <li>When the window closes: VIPs first, then by reply time, never over capacity. Seated guests are confirmed; waitlisted guests are told.</li>
            <li>The host gets the final headcount and any VIP escalations. The caterer is never contacted.</li>
            <li>Uploading the same event ID again replaces the earlier run.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
