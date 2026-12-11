'use client';
import { useEffect, useMemo, useState } from 'react';
import { AddGuest, Bar, Outcomes, Ring, SeatPlan, fmtIST, mmss, timeIST } from '../../ui';
import CatererCard from './CatererCard';
import EmailRecord from './EmailRecord';

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUS_PILL: Record<string, string> = { ATTENDING: '', 'ATTENDING (pending seating)': '', WAITLISTED: 'warn', CLARIFYING: 'blue', AWAITING: 'bad', NO_REPLY: 'bad', DECLINED: 'grey', 'OPTED OUT': 'grey', 'UNCLEAR (not attending)': 'grey' };
const NICE: Record<string, string> = { 'ATTENDING (pending seating)': 'Attending', ATTENDING: 'Attending', WAITLISTED: 'Waitlisted', CLARIFYING: 'Clarifying', AWAITING: 'Awaiting', NO_REPLY: 'No reply', DECLINED: 'Declined', 'OPTED OUT': 'Opted out', 'UNCLEAR (not attending)': 'Unclear' };
const FILTERS = [['all', 'All'], ['attending', 'Attending'], ['awaiting', 'Awaiting'], ['clarifying', 'Clarifying'], ['out', 'Out']] as const;
const bucket = (s: string) => (s.startsWith('ATTENDING') ? 'attending' : s === 'AWAITING' || s === 'NO_REPLY' ? 'awaiting' : s === 'CLARIFYING' ? 'clarifying' : 'out');

function activityText(a: any): string {
  const d = a.detail ?? {};
  switch (a.kind) {
    case 'run_started': return `File checked: ${d.guests} guests. Invitations went out; RSVPs close at ${timeIST(d.closesAt)}.`;
    case 'window_started': return `First invitation sent. RSVPs close at ${timeIST(d.closesAt)}.`;
    case 'reply': return `Reply from ${d.guestId}: ${d.outcome}.`;
    case 'reminder': return `Reminder ${d.n} sent to ${d.guestId}.`;
    case 'guest_added': return `Guest ${d.guestId} (${d.email}) added and invited.`;
    case 'bounce': return `Email to ${d.guestId} bounced; the desk stopped emailing that address.`;
    case 'run_stopped': return `Stopped: ${d.reason}.`;
    case 'run_closed': return `RSVPs closed. Final headcount ${d.totalHeadcount} sent to the host.`;
    default: return a.kind;
  }
}

export default function EventPage({ params }: { params: { eventId: string } }) {
  const [d, setD] = useState<any>(null);
  const [now, setNow] = useState(Date.now());
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const load = () => fetch(`/api/events/${params.eventId}`).then((r) => r.json()).then(setD).catch(() => {});
    load();
    // While this page is open it also runs the desk's scheduler step (reads new replies, sends what is due).
    const kick = () => fetch('/api/tick', { cache: 'no-store' }).then(load).catch(() => {});
    kick();
    const k = setInterval(kick, 30000);
    const t = setInterval(load, 8000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); clearInterval(k); };
  }, [params.eventId]);

  const view = useMemo(() => {
    if (!d || d.error) return null;
    const { run, counts: c, guests } = d;
    const closed = run.status === 'CLOSED' && !!run.finalSentAt;
    const seated = (g: any) => (closed ? g.finalStatus === 'ATTENDING' : g.answer === 'YES');
    const party = (g: any) => (closed ? g.seats : 1 + g.plusOnes);
    const vipSeats = guests.filter((g: any) => g.vip && seated(g)).reduce((n: number, g: any) => n + party(g), 0);
    const guestSeats = guests.filter((g: any) => !g.vip && seated(g)).length;
    const plusSeats = guests.filter((g: any) => !g.vip && seated(g)).reduce((n: number, g: any) => n + party(g) - 1, 0);
    const gapMs = run.reminderGapMin * 60_000;
    const closesAt = run.closesAt ? new Date(run.closesAt).getTime() : null;
    const due = guests
      .filter((g: any) => g.answer === 'NONE' && g.invited && g.remindersSent < 2 && g.lastEmailedAt)
      .map((g: any) => new Date(g.lastEmailedAt).getTime() + gapMs)
      .filter((t: number) => closesAt === null || t < closesAt);
    const nextReminder = due.length ? Math.min(...due) : null;
    const dueCount = nextReminder ? due.filter((t: number) => t - nextReminder < 60_000).length : 0;
    const diet = new Map<string, number>();
    for (const g of guests) if (seated(g)) for (const x of g.dietary) diet.set(x, (diet.get(x) ?? 0) + 1);
    const answered = guests.filter((g: any) => g.theirWords && g.ourReply && g.ourReply.kind !== 'Invitation' && !g.ourReply.kind.startsWith('Reminder')).length;
    const replied = guests.filter((g: any) => g.theirWords).length;
    return { run, c, guests, closed, vipSeats, guestSeats, plusSeats, nextReminder, dueCount, diet: [...diet.entries()].sort((a, b) => b[1] - a[1]), answered, replied, closesAt };
  }, [d]);

  if (!d) return <p className="muted" style={{ marginTop: 30 }}>Loading…</p>;
  if (d.error || !view) return <main><p><a href="/">← Home</a></p><h1>No event called {decodeURIComponent(params.eventId)}</h1><p className="muted">Check the event ID, or start one from <a href="/new">New event</a>.</p></main>;

  const { run, c, guests, closed, closesAt } = view;
  const left = closesAt ? closesAt - now : 0;
  const statusPill = closed ? <span className="pill grey">Closed {timeIST(run.finalSentAt)}</span> : run.status === 'SUPERSEDED' ? <span className="pill grey">Replaced by a newer upload</span> : run.status === 'CLOSED' ? <span className="pill bad">Stopped · nothing sent</span> : <span className="pill">● Collecting RSVPs</span>;
  const stepAt = closed ? 6 : c.replied > 0 ? 3 : 2; // index of the current step (0-based done count)
  const steps = ['Upload', 'Check', 'Invite', 'Collect & reply', 'Seat', 'Report'];
  const current = guests.find((g: any) => g.guestId === sel) ?? guests.find((g: any) => g.theirWords) ?? guests[0];
  const shown = guests.filter((g: any) => filter === 'all' || bucket(g.state) === filter);
  const final = d.hostEmails.find((h: any) => h.kind === 'Final headcount');
  const caterer = `Basil & Brass: ${run.name} (${run.eventId})\nFinal headcount: ${c.seats} people (venue capacity ${run.capacity})\nDietary: ${view.diet.length ? view.diet.map(([k, v]: any) => `${k} ${v}`).join(', ') : 'None'}\nChecked by the host before sending.`;
  const csv = ['guest_id,name,status,seats,dietary', ...guests.map((g: any) => [g.guestId, `"${String(g.name).replace(/"/g, '""')}"`, g.finalStatus ?? NICE[g.state] ?? g.state, closed ? g.seats : g.answer === 'YES' ? 1 + g.plusOnes : 0, `"${g.dietary.join('; ')}"`].join(','))].join('\n');

  return (
    <main>
      <p style={{ margin: '18px 0 0' }}><a href="/" style={{ color: 'var(--muted)', textDecoration: 'none' }}>← Home</a></p>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14 }}><span className="pill id">{run.eventId}</span>{statusPill}</div>
          <h1 style={{ marginTop: 8 }}>{run.name}</h1>
          <div className="muted">{c.total} guests · {run.capacity} seats · report to {run.hostEmail} · reminders every {run.reminderGapMin} min</div>
        </div>
        {!closed && run.status === 'RUNNING' && (
          <div style={{ textAlign: 'right' }}>
            <div className="kicker">Window closes in</div>
            <div className="countdown">{mmss(left)}</div>
            <div className="muted" style={{ fontSize: 13 }}>at {timeIST(run.closesAt)} IST</div>
          </div>
        )}
      </div>

      {/* Final banner */}
      {closed && (
        <div className="card glow" style={{ marginTop: 20, display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
          <Ring value={c.seats} max={run.capacity} size={170} stroke={16} color="var(--brass)">
            <div><div style={{ font: "500 44px/1 'Playfair Display',Georgia,serif" }}>{c.seats}</div><div className="muted">of {run.capacity} seats</div></div>
          </Ring>
          <div style={{ flex: '1 1 320px' }}>
            <h1 style={{ margin: '0 0 6px' }}>Headcount ready</h1>
            <p className="muted" style={{ margin: '0 0 16px' }}>{c.attending} guests + {Math.max(0, c.seats - c.attending)} plus-ones. Emailed to {run.hostEmail}. Check it, then pass it to the caterer yourself: the desk never contacts the caterer.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a className="btn" href="#caterer">Send plan to caterer</a>
              <a className="btn ghost" href={`/api/events/${run.runId}/report?format=csv`} download={`${run.eventId}-final-headcount.csv`}>⬇ Download report (CSV)</a>
              <button className="btn ghost" onClick={() => { navigator.clipboard?.writeText(caterer); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? 'Copied ✓' : 'Copy for caterer'}</button>
              <a className="btn ghost" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`${run.eventId}-headcount.csv`}>Download CSV</a>
              <a className="btn ghost" href={`/api/events/${run.runId}/report`} target="_blank" rel="noreferrer">Plain-text report</a>
            </div>
          </div>
        </div>
      )}

      {/* Stepper */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="steps">
          {steps.map((s, i) => <div key={s} className={`step ${i < stepAt ? 'done' : i === stepAt ? 'now' : ''}`}><div className="c">{i < stepAt ? '✓' : i + 1}</div>{s}</div>)}
        </div>
      </div>

      {/* Escalations */}
      {c.vipSilent.length > 0 && closed && c.vipSilent.map((v: any) => (
        <div key={v.guestId} className="watch" style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 22 }}>♛</span>
          <div><b>Your call: {v.name} (VIP, {v.guestId}) never replied</b><div className="muted" style={{ fontSize: 14 }}>Not in the {c.seats}. Escalation sent: <span className="mono" style={{ color: 'var(--brass)' }}>[{run.eventId}] ESCALATION [{v.guestId}]</span></div></div>
        </div>
      ))}

      {/* Three cards */}
      <div className="g3" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>Replies so far</h2>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
            <Ring value={c.replied} max={c.total} size={128} stroke={12}>
              <div><div style={{ font: "500 30px/1 'Playfair Display',Georgia,serif" }}>{c.total ? Math.round((100 * c.replied) / c.total) : 0}%</div><div className="muted" style={{ fontSize: 12 }}>{c.replied} of {c.total}</div></div>
            </Ring>
            <div style={{ flex: 1, fontSize: 14 }}>
              {[['Attending', c.attending, 'var(--green)'], ['Awaiting', c.awaiting, 'var(--coral)'], ['Clarifying', c.clarifying, 'var(--blue)'], ['Declined / out', c.out, 'var(--muted)']].map(([l, n, col]: any) => (
                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', margin: '6px 0' }}><span><i className="dot" style={{ background: col, marginRight: 8 }} />{l}</span><b>{n}</b></div>
              ))}
            </div>
          </div>
        </div>

        <div className="card glow">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>The desk is on it</h2><span className={`pill ${run.status === 'RUNNING' ? '' : 'grey'}`}>{run.status === 'RUNNING' ? 'running' : 'done'}</span></div>
          <div style={{ background: 'var(--card-2)', borderRadius: 14, padding: '12px 14px', marginBottom: 12 }}>
            {run.status === 'RUNNING' ? (view.nextReminder
              ? <><div className="muted" style={{ fontSize: 13 }}>Next reminder to {view.dueCount} guest{view.dueCount === 1 ? '' : 's'}</div><div style={{ font: "500 28px 'Playfair Display',Georgia,serif" }}>in {mmss(view.nextReminder - now)}</div></>
              : <><div className="muted" style={{ fontSize: 13 }}>Next step</div><div style={{ font: "500 22px 'Playfair Display',Georgia,serif" }}>Seat and report at {timeIST(run.closesAt)}</div></>)
              : <><div className="muted" style={{ fontSize: 13 }}>Finished</div><div style={{ font: "500 22px 'Playfair Display',Georgia,serif" }}>Report sent {timeIST(run.finalSentAt)}</div></>}
          </div>
          <div style={{ fontSize: 14, display: 'grid', gap: 8 }}>
            <div>✓ {view.answered} of {view.replied} replies answered</div>
            <div>✓ {guests.filter((g: any) => g.answer === 'CLARIFYING' || g.answer === 'UNCLEAR_FINAL').length} unclear replies asked to clarify</div>
            <div>✓ Declined and opted-out guests never emailed again</div>
          </div>
        </div>

        <div className="card">
          <h2>Watch list</h2>
          {c.vipSilent.length === 0 && <p className="muted" style={{ margin: 0 }}>No silent VIPs. Nothing needs you.</p>}
          {c.vipSilent.map((v: any) => {
            const g = guests.find((x: any) => x.guestId === v.guestId);
            return <div key={v.guestId} className="watch"><b>♛ {v.name} · {v.guestId}</b><div className="muted" style={{ fontSize: 13 }}>VIP · {closed ? 'never replied, escalated' : `silent${g?.remindersSent ? ` after reminder ${g.remindersSent}` : ''}`}</div></div>;
          })}
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>Silent VIPs aren't counted. The host gets an escalation email the moment the window closes.</p>
        </div>
      </div>

      {/* Conversation + seats */}
      <div className="g2" style={{ marginTop: 16 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><h2>Conversation · {current?.name || current?.guestId}</h2><span className="pill id">{current?.guestId}</span></div>
          {current && <>
            <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{current.email}{current.vip ? ' · VIP' : ''} · pick another guest in the table below</div>
            {current.theirWords
              ? <><div className="muted" style={{ fontSize: 12 }}>{current.name || current.guestId} · {timeIST(current.repliedAt)}</div><div className="bubble guest quote">“{current.theirWords}”</div></>
              : <p className="muted">No reply yet{current.remindersSent ? ` · ${current.remindersSent} reminder${current.remindersSent > 1 ? 's' : ''} sent` : ''}.</p>}
            {current.ourReply && <><div className="muted" style={{ fontSize: 12, textAlign: 'right' }}>The desk · {current.ourReply.kind} · {current.ourReply.status}</div><div className="bubble desk" style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{current.ourReply.body}</div></>}
          </>}
        </div>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>Seats · {c.seats} of {run.capacity} {closed ? 'seated' : 'committed'}</h2><span className={`pill ${c.seats <= run.capacity ? '' : 'bad'}`}>within capacity</span></div>
          <SeatPlan capacity={run.capacity} vipSeats={view.vipSeats} guestSeats={view.guestSeats} plusSeats={view.plusSeats} />
          {closed && <div style={{ marginTop: 14 }}><Outcomes parts={[{ label: 'attending', value: c.attending, color: 'var(--green)' }, { label: 'waitlisted', value: c.waitlisted, color: 'var(--brass)' }, { label: 'declined', value: c.out, color: '#5A6886' }, { label: 'no reply', value: guests.filter((g: any) => g.finalStatus === 'NO_REPLY').length, color: 'var(--coral)' }]} /></div>}
        </div>
      </div>

      {closed && <div style={{ marginTop: 16 }} id="caterer"><CatererCard run={run} total={c.seats} diet={view.diet as [string, number][]} /></div>}

      {/* Final details */}
      {closed && (
        <div className="g2" style={{ marginTop: 16 }}>
          <div className="card">
            <h2>Dietary · {c.seats} people</h2>
            {view.diet.length === 0 && <p className="muted">No dietary requirements among attending guests.</p>}
            {view.diet.map(([k, v]: any) => <Bar key={k} label={k} value={v} max={Math.max(...view.diet.map((x: any) => x[1]))} />)}
          </div>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>The email you received</h2>{final && <span className="pill">{final.status} {timeIST(run.finalSentAt)}</span>}</div>
            {final ? <><div className="muted" style={{ fontSize: 13 }}>Subject <span className="mono" style={{ color: 'var(--brass)' }}>{final.subject}</span></div><pre>{final.body}</pre></> : <p className="muted">Not sent.</p>}
          </div>
        </div>
      )}

      {run.status === 'RUNNING' && (
        <div className="card add-card events-add" style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><h2 style={{ margin: 0 }}>Add a guest to {run.eventId}</h2><span className="muted" style={{ fontSize: 13 }}>They get the invitation straight away</span></div>
          <div style={{ marginTop: 12 }}><AddGuest events={[{ eventId: run.eventId, runId: run.runId, name: run.name }]} onAdded={() => fetch(`/api/events/${params.eventId}`).then((r) => r.json()).then(setD)} /></div>
        </div>
      )}

      {/* Guests */}
      <div className="card" style={{ marginTop: 16, padding: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 20px 6px', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0 }}>Guests</h2>
          <div className="chips">
            {FILTERS.map(([k, l]) => <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l} {k === 'all' ? guests.length : guests.filter((g: any) => bucket(g.state) === k).length}</button>)}
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Guest</th><th>Status</th><th>Seats</th><th>Dietary</th><th>In their words</th><th>Our reply</th></tr></thead>
            <tbody>
              {shown.map((g: any) => (
                <tr key={g.guestId} className={g.vip ? 'vip-row' : ''} onClick={() => setSel(g.guestId)} style={{ cursor: 'pointer' }}>
                  <td><b>{g.name || '—'}</b> {g.vip && <span className="pill warn">♛ VIP</span>}<div className="mono" style={{ fontSize: 12, color: 'var(--brass)' }}>{g.guestId}</div></td>
                  <td><span className={`pill ${STATUS_PILL[g.state] ?? 'grey'}`}>{NICE[g.state] ?? g.state}</span></td>
                  <td style={{ font: "500 18px 'Playfair Display',Georgia,serif" }}>{closed ? g.seats : g.answer === 'YES' ? 1 + g.plusOnes : 0}</td>
                  <td>{g.dietary.length ? g.dietary.join(', ') : '—'}</td>
                  <td style={{ maxWidth: 280 }}>{g.bounced ? <span className="pill bad">Email bounced: address not found</span> : g.theirWords ? <span className="quote">“{g.theirWords.length > 120 ? g.theirWords.slice(0, 120) + '…' : g.theirWords}”</span> : <span className="muted">No reply yet</span>}</td>
                  <td className="muted" style={{ fontSize: 13.5 }}>{g.ourReply ? `${g.ourReply.kind} · ${g.ourReply.status}` : '—'}{g.remindersSent && !g.theirWords ? ` · ${g.remindersSent} reminder${g.remindersSent > 1 ? 's' : ''}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="muted" style={{ fontSize: 13, padding: '12px 20px' }}>Showing {shown.length} of {guests.length} · max 1 invite + 2 reminders each · every email goes to the guest's own address</div>
      </div>

      {/* Every email sent and received, with a Gmail cross-check */}
      <EmailRecord runId={d.run.runId} eventId={d.run.eventId} tick={d.emailsSent * 1000 + d.activity.length} />

      {/* Activity */}
      <div className="card" style={{ marginTop: 16 }}>
        <h2>Activity</h2>
        <div className="list" style={{ fontSize: 14 }}>
          {d.activity.length === 0 && <div className="row muted">Nothing yet.</div>}
          {d.activity.map((a: any, i: number) => <div className="row" key={i} style={{ display: 'flex', gap: 14 }}><span className="muted" style={{ width: 110, flex: 'none', fontSize: 13 }}>{fmtIST(a.at)}</span><span>{activityText(a)}</span></div>)}
        </div>
      </div>
      <p className="foot">{d.emailsSent} emails sent{d.emailsFailed ? ` · ${d.emailsFailed} failed` : ''} · updates every 8 seconds · build {String(d.commit).slice(0, 7)}</p>
    </main>
  );
}
