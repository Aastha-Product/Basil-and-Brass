'use client';
import { useRef, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Msg = { ok: boolean; title: string; lines: string[]; warnings?: string[]; link?: string };

const NAME_PRESETS = ['Annual Client Dinner', 'Client Dinner', 'Corporate Offsite', 'Team Lunch', 'Product Launch', 'Networking Evening', 'Board Dinner'];

const SAMPLES = [
  { f: 'BasilBrass_Sample_5_guests.xlsx', t: '5 guests', s: '1 VIP · capacity 4 · quick demo' },
  { f: 'BasilBrass_Sample_Assignment_20_guests.xlsx', t: 'Assignment demo', s: '20 guests · 3 VIPs · capacity 14' },
  { f: 'BasilBrass_Sample_50_guests.xlsx', t: '50 guests', s: '5 VIPs · capacity 40' },
  { f: 'BasilBrass_Sample_Invalid.xlsx', t: 'Broken file', s: 'shows how problems are listed' },
];

export default function NewEvent() {
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [nameChoice, setNameChoice] = useState('');
  const [customName, setCustomName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [gap, setGap] = useState('15');
  const [win, setWin] = useState('45');
  const input = useRef<HTMLInputElement>(null);
  const step = msg?.ok ? 3 : preview ? 2 : 1;
  const fileName: string = preview?.event?.name ?? '';
  const chosenName = (nameChoice === '__custom' ? customName : nameChoice || fileName).trim();
  const capNum = Number(capacity);
  const capOk = capacity === '' || (Number.isInteger(capNum) && capNum >= 1 && capNum <= 10000);
  const minsOk = (v: string) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 10080;
  const timeOk = minsOk(gap) && minsOk(win);

  const post = (f: File, check: boolean, overrides = false) => {
    const fd = new FormData();
    fd.append('file', f);
    if (overrides) {
      if (chosenName && chosenName !== fileName) fd.append('event_name', chosenName);
      if (capacity && capNum !== preview?.event?.capacity) fd.append('venue_capacity', String(capNum));
      // Always sent: the page sets 15 / 45 by default, whatever the file says.
      fd.append('reminder_gap_minutes', String(Number(gap)));
      fd.append('rsvp_window_minutes', String(Number(win)));
    }
    return fetch(`/api/events${check ? '?check=1' : ''}`, { method: 'POST', body: fd }).then((res) => res.json().catch(() => ({ ok: false, problems: [`The server answered ${res.status}.`] })));
  };

  // Step 1 -> 2: check the file only. Nothing is sent until the host presses "Send invitations".
  async function check(f: File | undefined) {
    if (!f || busy) return;
    setBusy(true); setMsg(null); setPreview(null); setFile(f);
    try {
      const j: any = await post(f, true);
      if (j.ok) { setPreview(j); setNameChoice(''); setCustomName(''); setCapacity(String(j.event.capacity)); setGap('15'); setWin('45'); }
      else {
        // Invalid: submit for real so the host is told (no guest is ever emailed for an invalid file).
        const r: any = await post(f, false);
        setMsg({ ok: false, title: 'Paused before anything went out. Fix these and upload again:', lines: [...(r.problems ?? j.problems ?? ['The file was not accepted.']), r.hostNotified ? 'The host has been emailed this list. No guest was contacted.' : 'No guest was contacted.'] });
        setFile(null);
      }
    } catch {
      setMsg({ ok: false, title: 'Upload failed.', lines: ['Nothing was sent to guests. Check your connection and try again.'] });
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  // Step 2 -> 3: the host has reviewed the list; start the event and send invitations.
  async function activate() {
    if (!file || busy) return;
    setBusy(true);
    try {
      const j: any = await post(file, false, true);
      if (j.ok) {
        setPreview(null);
        setMsg({ ok: true, title: `${j.eventId} started: invitations are going out to ${j.guests} guest${j.guests === 1 ? '' : 's'}.`, lines: [`RSVPs close at ${new Date(j.closesAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })} IST.`, ...(j.superseded?.length ? ['This replaces the earlier upload of the same event ID, which has stopped emailing.'] : [])], warnings: j.warnings, link: j.statusUrl });
        setTimeout(() => { window.location.href = j.statusUrl; }, 1500);
      } else {
        setMsg({ ok: false, title: 'Could not start the event:', lines: j.problems ?? ['The file was not accepted.'] });
      }
    } catch {
      setMsg({ ok: false, title: 'Could not reach the server.', lines: ['Nothing was sent. Try again.'] });
    }
    setBusy(false);
  }

  const reset = () => { setPreview(null); setFile(null); setMsg(null); };
  const ev = preview ? { ...preview.event, name: chosenName || preview.event.name, capacity: capOk && capacity ? capNum : preview.event.capacity, reminderGapMin: minsOk(gap) ? Number(gap) : 15, windowMin: minsOk(win) ? Number(win) : 45 } : null;
  const vipN = preview ? preview.guests.filter((g: any) => g.vip).length : 0;
  const testN = preview ? preview.guests.filter((g: any) => g.testAddress).length : 0;
  const realN = preview ? preview.guests.length - testN : 0;

  return (
    <main className="fade">
      <p><a href="/">← Dashboard</a></p>
      <h1>New event</h1>
      <p className="lead">Upload the guest list, check it, then send. Nothing goes to any guest until you press <b>Send invitations</b>.</p>

      <div className="wizard">
        {['Upload workbook', 'Check the list', 'Send invitations'].map((t, i) => (
          <div key={t} className={`wstep ${step > i + 1 ? 'done' : step === i + 1 ? 'now' : ''}`}><span>{step > i + 1 ? '✓' : i + 1}</span>{t}</div>
        ))}
      </div>

      {!preview && !msg?.ok && (
        <div
          className="drop"
          style={over ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); check(e.dataTransfer.files?.[0]); }}
        >
          <p style={{ fontWeight: 700, margin: '0 0 6px', fontSize: 17 }}>{busy ? 'Checking the file…' : 'Drop the guest list here'}</p>
          <p className="muted" style={{ margin: '0 0 12px' }}>or choose an .xlsx file · one file per event · up to 1,000 guests · checked before anything is sent</p>
          <input ref={input} type="file" name="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={(e) => check(e.target.files?.[0])} />
        </div>
      )}

      {preview && (
        <div className="card glow" style={{ marginTop: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div className="kicker" style={{ color: 'var(--green)' }}>✓ File is valid · nothing sent yet</div>
              <h2 style={{ margin: '6px 0 2px' }}><span className="pill id">{ev.eventId}</span> {ev.name}</h2>
              <div className="muted" style={{ fontSize: 14 }}>{file?.name}</div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn ghost" onClick={reset} disabled={busy}>Choose a different file</button>
              <button className="btn" onClick={activate} disabled={busy || !capOk || !chosenName || !timeOk}>{busy ? 'Sending…' : realN ? `Send invitations to ${realN} guest${realN === 1 ? '' : 's'}` : 'Start event (test addresses only)'}</button>
            </div>
          </div>
          <div className="evedit">
            <label>Event name
              <select value={nameChoice} onChange={(e) => setNameChoice(e.target.value)}>
                <option value="">{fileName} (from the file)</option>
                {NAME_PRESETS.filter((n) => n !== fileName).map((n) => <option key={n} value={n}>{n}</option>)}
                <option value="__custom">Custom name…</option>
              </select>
            </label>
            {nameChoice === '__custom' && <label>Your event name<input value={customName} onChange={(e) => setCustomName(e.target.value)} maxLength={120} placeholder="e.g. Diwali Client Evening" autoFocus /></label>}
            <label>Venue capacity (seats)
              <div className="capbox">
                <button type="button" onClick={() => setCapacity(String(Math.max(1, (capNum || 1) - 1)))} aria-label="Fewer seats">−</button>
                <input type="number" min={1} max={10000} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
                <button type="button" onClick={() => setCapacity(String(Math.min(10000, (capNum || 0) + 1)))} aria-label="More seats">+</button>
              </div>
            </label>
            <label>Reminder gap (minutes)
              <div className="capbox">
                <button type="button" onClick={() => setGap(String(Math.max(1, (Number(gap) || 2) - 1)))} aria-label="Shorter gap">−</button>
                <input type="number" min={1} max={10080} value={gap} onChange={(e) => setGap(e.target.value)} />
                <button type="button" onClick={() => setGap(String((Number(gap) || 0) + 1))} aria-label="Longer gap">+</button>
              </div>
            </label>
            <label>RSVP window (minutes)
              <div className="capbox">
                <button type="button" onClick={() => setWin(String(Math.max(1, (Number(win) || 2) - 1)))} aria-label="Shorter window">−</button>
                <input type="number" min={1} max={10080} value={win} onChange={(e) => setWin(e.target.value)} />
                <button type="button" onClick={() => setWin(String((Number(win) || 0) + 1))} aria-label="Longer window">+</button>
              </div>
            </label>
            <div className="muted" style={{ fontSize: 12.5, gridColumn: '1 / -1' }}>
              Set to <b>15</b> and <b>45</b> by default. The file says {preview.event.reminderGapMin} and {preview.event.windowMin}{preview.event.reminderGapMin === 15 && preview.event.windowMin === 45 ? ' too' : ''}.{' '}
              {(gap !== '15' || win !== '45') && <button type="button" className="chip" style={{ padding: '2px 10px', fontSize: 12.5 }} onClick={() => { setGap('15'); setWin('45'); }}>Reset to 15 / 45</button>}
              {!timeOk && <span style={{ color: 'var(--coral)' }}> Reminder gap and window must be whole minutes from 1 to 10,080.</span>}
            </div>
            <div className="muted" style={{ fontSize: 12.5, alignSelf: 'end' }}>
              {!capOk ? <span style={{ color: 'var(--coral)' }}>Capacity must be a whole number from 1 to 10,000.</span> : !chosenName ? <span style={{ color: 'var(--coral)' }}>Type an event name.</span>
                : chosenName !== fileName || (capacity && capNum !== preview.event.capacity) ? 'Changed from the file: these values are used for invitations, seating and the report.' : 'Taken from the Event sheet. Change them here if needed.'}
            </div>
          </div>
          {capOk && capacity && capNum < preview.guests.length && <div className="msg" style={{ marginTop: 10 }}><span className="pill warn">Note</span> {preview.guests.length} guests for {capNum} seats: anyone who doesn't fit goes on the waitlist (VIPs first, then by reply time).</div>}
          <div className="next-stats" style={{ marginTop: 14 }}>
            <div className="mini"><b>{preview.guests.length}</b><span>guests</span></div>
            <div className="mini"><b>{vipN}</b><span>VIPs</span></div>
            <div className="mini"><b>{ev.capacity}</b><span>seats</span></div>
            <div className="mini"><b>{ev.reminderGapMin}m</b><span>reminder gap</span></div>
            <div className="mini"><b>{ev.windowMin}m</b><span>RSVP window</span></div>
          </div>
          <p className="muted" style={{ fontSize: 14, margin: '12px 0 0' }}>
            RSVPs close {ev.windowMin} min after you press send. Reminders at +{ev.reminderGapMin} and +{ev.reminderGapMin * 2} min{ev.reminderGapMin * 2 >= ev.windowMin ? ' (only those before the close are sent)' : ''}. The final headcount goes to <b style={{ color: 'var(--ink)' }}>{ev.hostEmail}</b>{preview.hostTestAddress ? ' (a test address: recorded, not emailed)' : ''}.
          </p>
          {ev.reminderGapMin < 10 && <div className="msg bad" style={{ marginTop: 12 }}><b>Check the timing:</b> reminders every <b>{ev.reminderGapMin} minute{ev.reminderGapMin === 1 ? '' : 's'}</b> and RSVPs close after <b>{ev.windowMin} minutes</b>. Press “Reset to 15 / 45” above if you meant the usual timing.</div>}
          {preview.replaces &&<div className="msg bad" style={{ marginTop: 12 }}>This replaces the live upload of {ev.eventId} (“{preview.replaces.name}”). That run stops emailing when you send.</div>}
          {testN > 0 && <div className="msg" style={{ marginTop: 12 }}><span className="pill warn">Note</span> {testN} address{testN > 1 ? 'es are' : ' is'} on a test domain (example.com etc.): recorded but never emailed.</div>}
          {preview.warnings?.map((w: string, i: number) => <p key={i} style={{ margin: '8px 0 0' }}><span className="pill warn">Warning</span> {w}</p>)}
          <div className="scroll" style={{ marginTop: 14, maxHeight: 340 }}>
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>VIP</th></tr></thead>
              <tbody>
                {preview.guests.map((g: any) => (
                  <tr key={g.guestId}><td className="mono">{g.guestId}</td><td>{g.name || <span className="muted">—</span>}</td><td>{g.email}{g.testAddress && <span className="pill grey" style={{ marginLeft: 6 }}>test, not emailed</span>}</td><td>{g.vip ? <span className="pill warn">♛ VIP</span> : ''}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {msg && (
        <div className={`msg ${msg.ok ? 'ok' : 'bad'}`}>
          <p style={{ margin: '0 0 6px', fontWeight: 700 }}>{msg.title}</p>
          {msg.lines.map((l, i) => <p key={i} style={{ margin: '4px 0' }}>{msg.ok ? '' : '• '}{l}</p>)}
          {msg.warnings?.map((w, i) => <p key={`w${i}`} style={{ margin: '4px 0' }}><span className="pill warn">Warning</span> {w}</p>)}
          {msg.link && <p style={{ margin: '8px 0 0' }}><a href={msg.link}>Open the live event page →</a></p>}
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0 }}>No workbook handy? Try a sample</h2>
          <a href="/BasilBrass_Input_Template.xlsx" download className="chip">⬇ Blank template</a>
        </div>
        <p className="muted" style={{ fontSize: 13.5, margin: '6px 0 12px' }}>Synthetic guests on example.com: they are recorded but never emailed. Put your own address in <b>host_email</b> on the Event sheet to receive the final headcount.</p>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          {SAMPLES.map((x) => <a key={x.f} href={`/samples/${x.f}`} download className="card sample"><b>⬇ {x.t}</b><span className="muted">{x.s}</span></a>)}
        </div>
      </div>

      <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>What the file needs</h2>
          <ul>
            <li>Sheet <b>Guests</b>: guest_id, name, email, vip (Yes/No; blank means No)</li>
            <li>Sheet <b>Event</b> (one row): event_id, event_name, venue_capacity, host_email, reminder_gap_minutes, rsvp_window_minutes</li>
            <li>Every guest has a unique ID and their own email address</li>
            <li>Capacity, gap and window are whole numbers above 0</li>
          </ul>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>What happens next</h2>
          <ul>
            <li>Every guest gets one invitation asking: coming? bringing anyone? dietary needs?</li>
            <li>Non-repliers get up to two reminders. Decliners and opt-outs are never emailed again.</li>
            <li>Every reply gets an answer; an unclear one gets one clarifying question.</li>
            <li>When the window closes: VIPs first, then by reply time, never over capacity. Seated guests are confirmed; waitlisted guests are told.</li>
            <li>The host gets the final headcount and any VIP escalations. The caterer is never contacted.</li>
            <li>Uploading the same event ID again replaces the earlier run (you are warned before sending).</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
