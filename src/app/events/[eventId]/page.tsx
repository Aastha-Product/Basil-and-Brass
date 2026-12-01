'use client';
import { useEffect, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
const pillFor = (s: string) => (s.startsWith('ATTENDING') ? '' : s === 'WAITLISTED' || s === 'CLARIFYING' || s === 'AWAITING' ? 'warn' : s === 'NO_REPLY' ? 'bad' : 'grey');

function activityText(a: any): string {
  const d = a.detail ?? {};
  switch (a.kind) {
    case 'window_started': return `First invitation sent. RSVPs close at ${fmt(d.closesAt)}.`;
    case 'reply': return `Reply from ${d.guestId}: ${d.outcome}.`;
    case 'run_stopped': return `Event stopped: ${d.reason}. Upload the file again to restart.`;
    case 'run_started': return `File checked: ${d.guests} guests. Invitations going out; RSVPs close at ${fmt(d.closesAt)}.`;
    case 'bounce': return `Email to ${d.guestId} (${d.email}) bounced: that address cannot receive mail, so the desk stopped emailing it.`;
    case 'run_closed': return `RSVPs closed. Final headcount ${d.totalHeadcount} sent to the host.`;
    default: return `${a.kind} ${JSON.stringify(d)}`;
  }
}

export default function EventPage({ params }: { params: { eventId: string } }) {
  const [d, setD] = useState<any>(null);
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const load = () => fetch(`/api/events/${params.eventId}`).then((r) => r.json()).then(setD).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [params.eventId]);
  if (!d) return <p className="muted">Loading…</p>;
  if (d.error) return <main><p><a href="/">← Dashboard</a></p><p>No event with ID {decodeURIComponent(params.eventId)}.</p></main>;

  const { run, counts: c } = d;
  const left = run.closesAt ? new Date(run.closesAt).getTime() - now : null;
  const closing = left === null ? 'after the first invitation' : left <= 0 ? (run.status === 'CLOSED' ? 'closed' : 'closing now') : `${Math.floor(left / 60000)}m ${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}s`;
  const steps = ['Upload', 'Check', 'Invite', 'Collect & reply', 'Seat', 'Report'];
  const at = run.status === 'CLOSED' ? 6 : c.invited ? 3 : 2;

  return (
    <main>
      <p><a href="/">← Dashboard</a></p>
      <div><span className="pill">{run.eventId}</span> <span className={`pill ${run.status === 'CLOSED' ? 'grey' : ''}`}>{run.status === 'CLOSED' ? (run.finalSentAt ? 'Closed · headcount sent' : 'Stopped · nothing sent') : run.status === 'SUPERSEDED' ? 'Replaced by a newer upload' : 'Collecting RSVPs'}</span></div>
      <h1>{run.name}</h1>
      <p className="muted">{c.total} guests · {run.capacity} seats · reports to {run.hostEmail} · started {fmt(run.createdAt)} · reminders every {run.reminderGapMin} min · window {run.windowMin} min</p>

      {run.finalSentAt && (() => {
        const final = d.hostEmails.find((h: any) => h.kind === 'Final headcount');
        const diet = final ? final.body.split('Dietary requirements:')[1]?.trim().split('\n').join(', ') : '';
        const caterer = `Basil & Brass: ${run.name} (${run.eventId})\nFinal headcount: ${c.seats} people (venue capacity ${run.capacity})\nDietary: ${diet || 'None'}\nChecked by the host before sending.`;
        const csv = ['guest_id,name,status,seats,dietary', ...d.guests.map((g: any) => [g.guestId, `"${String(g.name).replace(/"/g, '""')}"`, g.finalStatus ?? '', g.seats, `"${g.finalStatus === 'ATTENDING' ? g.dietary.join('; ') : ''}"`].join(','))].join('\n');
        return (
          <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
              <div style={{ font: "600 26px 'Fraunces', Georgia, serif" }}>Headcount ready: {c.seats} of {run.capacity} seats</div>
              <div className="muted">Emailed to {run.hostEmail}. Check it, then pass it to the caterer yourself: the desk never contacts the caterer.</div>
            </div>
            <button className="btn" onClick={() => { navigator.clipboard?.writeText(caterer); alert('Copied. Paste it into your message to the caterer.'); }}>Copy for caterer</button>
            <a className="btn" style={{ background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' }} href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`${run.eventId}-headcount.csv`}>Download CSV</a>
          </div>
        );
      })()}

      <div className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {steps.map((s, i) => <span key={s} className={`pill ${i < at ? '' : 'grey'}`}>{i < at ? '✓' : i + 1} {s}</span>)}
        <span style={{ marginLeft: 'auto' }}>Window: <b>{closing}</b>{run.closesAt ? ` (at ${fmt(run.closesAt)})` : ''}</span>
      </div>

      <div className="grid" style={{ marginTop: 12 }}>
        <div className="card stat"><div className="n">{c.total ? Math.round((100 * c.replied) / c.total) : 0}%</div><div className="l">Replied ({c.replied} of {c.total})</div></div>
        <div className="card stat"><div className="n">{c.attending}</div><div className="l">Attending · {c.seats} of {run.capacity} seats</div></div>
        <div className="card stat warn"><div className="n">{c.awaiting}</div><div className="l">Awaiting</div></div>
        <div className="card stat"><div className="n">{c.clarifying}</div><div className="l">Clarifying</div></div>
        <div className="card stat"><div className="n">{c.out}</div><div className="l">Declined / out</div></div>
        {run.status === 'CLOSED' && <div className="card stat"><div className="n">{c.waitlisted}</div><div className="l">Waitlisted</div></div>}
      </div>

      {c.vipSilent.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <b>Watch list</b>
          {c.vipSilent.map((v: any) => <div key={v.guestId}><span className="vip">♛ {v.name}</span> · {v.guestId} · VIP, no reply {run.status === 'CLOSED' ? '— not counted; escalation sent to the host' : 'yet — the host gets an escalation email if they stay silent'}</div>)}
        </div>
      )}

      <h2>Guests</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Guest</th><th>Status</th><th>Seats</th><th>Dietary</th><th>In their words</th><th>Our reply</th></tr></thead>
          <tbody>
            {d.guests.map((g: any) => (
              <tr key={g.guestId}>
                <td><b>{g.name}</b> {g.vip && <span className="vip">♛ VIP</span>}<div className="muted" style={{ fontSize: 12 }}>{g.guestId} · {g.email}</div></td>
                <td><span className={`pill ${pillFor(g.state)}`}>{g.state}</span>{g.remindersSent > 0 && <div className="muted" style={{ fontSize: 12 }}>{g.remindersSent} reminder{g.remindersSent > 1 ? 's' : ''}</div>}</td>
                <td>{g.finalStatus ? g.seats : g.answer === 'YES' ? 1 + g.plusOnes : 0}</td>
                <td>{g.dietary.length ? g.dietary.join(', ') : '—'}</td>
                <td style={{ maxWidth: 260 }}>{g.theirWords ? <><span className="quote">“{g.theirWords}”</span><div className="muted" style={{ fontSize: 12 }}>{fmt(g.repliedAt)}</div></> : <span className="muted">No reply yet</span>}</td>
                <td style={{ maxWidth: 240 }}>
                  {g.ourReply ? (
                    <>
                      <a href="#" onClick={(e) => { e.preventDefault(); setOpen(open === g.guestId ? null : g.guestId); }}>{g.ourReply.kind}</a>
                      <div className="muted" style={{ fontSize: 12 }}>{g.ourReply.status}</div>
                      {open === g.guestId && <pre>{g.ourReply.subject}{'\n\n'}{g.ourReply.body}</pre>}
                    </>
                  ) : <span className="muted">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="two">
        <div>
          <h2>Emails to the host</h2>
          <div className="card">
            {d.hostEmails.length === 0 && <span className="muted">The final headcount (and any VIP escalations) will appear here when RSVPs close.</span>}
            {d.hostEmails.map((h: any, i: number) => (
              <details key={i} open={h.kind === 'Final headcount'}>
                <summary><b>{h.subject}</b> <span className="muted">· {h.status}</span></summary>
                <pre>{h.body}</pre>
              </details>
            ))}
          </div>
        </div>
        <div>
          <h2>Activity</h2>
          <div className="card list" style={{ fontSize: 14 }}>
            {d.activity.length === 0 && <div className="row muted">Nothing yet.</div>}
            {d.activity.map((a: any, i: number) => <div className="row" key={i}><span className="muted" style={{ fontSize: 12 }}>{fmt(a.at)}</span><div>{activityText(a)}</div></div>)}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>{d.emailsSent} emails sent{d.emailsFailed ? ` · ${d.emailsFailed} failed` : ''} · max 1 invite + 2 reminders per guest · build {String(d.commit).slice(0, 7)}</p>
        </div>
      </div>
    </main>
  );
}
