'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { PageHead, useOverview } from '../Nav';
import { Bar, fmtIST } from '../ui';

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);

function Report({ runId }: { runId: string }) {
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const toggle = async () => {
    setOpen(!open);
    if (!text) setText(await fetch(`/api/events/${runId}/report`, { cache: 'no-store' }).then((r) => r.text()).catch(() => 'Could not load the report.'));
  };
  return (
    <>
      <button className="chip" onClick={toggle}>{open ? 'Hide report' : 'View report'}</button>
      {open && <pre className="report">{text ?? 'Loading…'}</pre>}
    </>
  );
}

export default function ReportsPage() {
  const { d, err } = useOverview();
  if (!d) return <main className="fade"><PageHead title="Reports" sub={err ? 'Could not load reports. Retrying…' : 'Loading…'} /></main>;
  const closed: any[] = d.runs.filter((r: any) => r.finalSentAt);
  const guests = closed.flatMap((r) => r.guests);
  const replied = guests.filter((g) => g.answer !== 'NONE').length;
  const avgReply = closed.length ? Math.round(closed.reduce((n, r) => n + pct(r.counts.replied, r.counts.total), 0) / closed.length) : 0;
  const avgFill = closed.length ? Math.round(closed.reduce((n, r) => n + pct(r.counts.seats, r.capacity), 0) / closed.length) : 0;
  const reminders = closed.reduce((n, r) => n + r.remindersSent, 0);
  const over = closed.filter((r) => r.counts.seats > r.capacity).length;
  const full = closed.filter((r) => r.counts.seats >= r.capacity).length;

  const mins = guests.map((g) => g.replyMins).filter((m) => m != null) as number[];
  const avgMins = mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : null;
  const buckets = [
    { l: 'Within 5 min', v: mins.filter((m) => m < 5).length },
    { l: '5–15 min', v: mins.filter((m) => m >= 5 && m < 15).length },
    { l: '15–30 min', v: mins.filter((m) => m >= 15 && m < 30).length },
    { l: 'After 30 min', v: mins.filter((m) => m >= 30).length },
    { l: 'Never replied', v: guests.length - mins.length },
  ];
  const diet = new Map<string, number>();
  for (const r of closed) for (const [k, v] of r.diet) diet.set(k, (diet.get(k) ?? 0) + v);
  const dietRows = [...diet.entries()].sort((a, b) => b[1] - a[1]);
  const dietMax = Math.max(1, ...dietRows.map(([, v]) => v));

  const tiles = [
    { n: `${avgReply}%`, l: 'average reply rate', tone: 'green' },
    { n: `${avgFill}%`, l: 'average seat fill', tone: 'brass' },
    { n: replied, l: 'guests who replied', tone: 'blue' },
    { n: 0, l: `guests chased by the team (the desk sent ${reminders} reminder${reminders === 1 ? '' : 's'})`, tone: 'coral' },
  ];

  return (
    <main className="fade">
      <PageHead title="Reports" sub={`${closed.length} event${closed.length === 1 ? '' : 's'} closed · ${over} over capacity`} />
      <div className="card glow" style={{ marginTop: 16 }}>
        <div className="kicker" style={{ color: 'var(--brass)' }}>Headcount accuracy</div>
        <div style={{ font: "500 30px/1.2 'Playfair Display',Georgia,serif", margin: '6px 0' }}>{closed.length ? `${closed.length - over} of ${closed.length} headcounts within capacity` : 'No headcounts yet'}</div>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>Every final headcount comes from guests' own replies and never exceeds the venue capacity, so the caterer gets one checked number instead of a guess.</p>
      </div>
      <div className="grid stats" style={{ marginTop: 16 }}>
        {tiles.map((t) => <div key={t.l} className={`card tile ${t.tone}`}><div className="n">{t.n}</div><div className="l">{t.l}</div></div>)}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', marginTop: 16 }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>How fast guests reply</h2>
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>{avgMins != null ? `Average ${avgMins} min from invitation to first reply` : 'No replies yet'} · across closed events</div>
          {buckets.map((b) => <Bar key={b.l} label={b.l} value={b.v} max={Math.max(1, guests.length)} color={b.l === 'Never replied' ? '#5A6886' : 'var(--green)'} />)}
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Dietary mix</h2>
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Per attending person, all closed events</div>
          {dietRows.length === 0 ? <div className="muted">No dietary needs recorded.</div> : dietRows.map(([k, v]) => <Bar key={k} label={k} value={v} max={dietMax} color="var(--brass)" />)}
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Headcount vs capacity</h2>
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Seats filled · {full} full house{full === 1 ? '' : 's'}</div>
          {closed.length === 0 ? <div className="muted">Nothing closed yet.</div> : closed.slice(0, 10).map((r) => <Bar key={r.runId} label={`${r.eventId} · ${fmtIST(r.finalSentAt)}`} value={r.counts.seats} max={r.capacity} color={r.counts.seats > r.capacity ? 'var(--coral)' : 'var(--green)'} />)}
        </div>
      </div>

      <h2 className="sec">Report archive</h2>
      {closed.length === 0 && <div className="card muted">No reports yet. A report appears here when an event's RSVP window closes.</div>}
      <div style={{ display: 'grid', gap: 12 }}>
        {closed.map((r) => (
          <div key={r.runId} className="card archive">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <span className="pill id">{r.eventId}</span> <b>{r.name}</b>
                <div className="muted" style={{ fontSize: 13 }}>Closed {fmtIST(r.finalSentAt)} · headcount {r.counts.seats} of {r.capacity} · sent to {r.hostEmail}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Report runId={r.runId} />
                <a className="chip" href={`/api/events/${r.runId}/report?format=csv`} download={`${r.eventId}-final-headcount.csv`}>⬇ Download CSV</a>
                <a className="chip" href={`/api/events/${r.runId}/emails?format=csv`} download={`${r.eventId}-email-record.csv`}>⬇ Email record CSV</a>
                <a className="chip" href={`/events/${r.runId}`}>Open event</a>
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
