'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { PageHead, useOverview } from '../Nav';
import { Ring, fmtIST } from '../ui';

const FILTERS = [
  { k: 'all', label: 'All', test: (_: any) => true },
  { k: 'live', label: 'Live', test: (r: any) => r.status === 'RUNNING' },
  { k: 'needs', label: 'Needs you', test: (r: any) => r.needsYou },
  { k: 'closed', label: 'Closed', test: (r: any) => r.status === 'CLOSED' },
  { k: 'replaced', label: 'Replaced', test: (r: any) => r.status === 'SUPERSEDED' },
];

function statusPill(r: any) {
  if (r.status === 'RUNNING') return <span className="pill"><span className="pulse" style={{ marginRight: 6 }} />Collecting RSVPs</span>;
  if (r.status === 'SUPERSEDED') return <span className="pill grey">Replaced by newer upload</span>;
  if (r.finalSentAt) return <span className="pill blue">Headcount delivered</span>;
  return <span className="pill bad">Stopped</span>;
}

export default function EventsPage() {
  const { d, err } = useOverview();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  if (!d) return <main className="fade"><PageHead title="Events" sub={err ? 'Could not load events. Retrying…' : 'Loading…'} /></main>;
  const runs: any[] = d.runs;
  const live = runs.filter((r) => r.status === 'RUNNING');
  const delivered = runs.filter((r) => r.finalSentAt);
  const over = delivered.filter((r) => r.counts.seats > r.capacity).length;
  const tiles = [
    { n: live.length, l: 'collecting RSVPs', tone: 'green' },
    { n: runs.filter((r) => r.needsYou).length, l: 'need your call', tone: 'coral' },
    { n: delivered.length, l: 'headcounts delivered', tone: 'blue' },
    { n: over, l: 'over capacity', tone: 'brass' },
  ];
  const fl = FILTERS.find((x) => x.k === f)!;
  const shown = runs.filter(fl.test).filter((r) => !q.trim() || `${r.eventId} ${r.name} ${r.hostEmail}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <main className="fade">
      <PageHead title="Events" sub={`${live.length} collecting RSVPs right now · ${runs.length} uploads kept in history`} />
      <div className="grid stats" style={{ marginTop: 16 }}>
        {tiles.map((t) => <div key={t.l} className={`card tile ${t.tone}`}><div className="n">{t.n}</div><div className="l">{t.l}</div></div>)}
      </div>
      <div className="toolbar">
        <div className="chips">
          {FILTERS.map((x) => <button key={x.k} className={`chip ${f === x.k ? 'on' : ''}`} onClick={() => setF(x.k)}>{x.label} {runs.filter(x.test).length}</button>)}
        </div>
        <input className="search" placeholder="Search event ID, name or host" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {shown.length === 0 && <div className="card muted">No events here yet. <a href="/new">Start a new event</a>.</div>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))' }}>
        {shown.map((r) => (
          <a key={r.runId} href={`/events/${r.runId}`} className="card event-row">
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <Ring value={r.counts.seats} max={r.capacity} size={70} stroke={8} color={r.status === 'RUNNING' ? 'var(--brass)' : r.finalSentAt ? 'var(--green)' : '#5A6886'}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{r.counts.seats}</span>
              </Ring>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="pill id">{r.eventId}</span>{statusPill(r)}{r.needsYou && <span className="pill warn">needs you</span>}</div>
                <div className="title" style={{ marginTop: 4 }}>{r.name}</div>
                <div className="muted" style={{ fontSize: 13 }}>{r.counts.seats} of {r.capacity} seats · {r.counts.replied}/{r.counts.total} replied · {r.counts.waitlisted} waitlisted</div>
              </div>
            </div>
            <div className="muted meta">
              <span>Uploaded {fmtIST(r.createdAt)}</span>
              <span>{r.status === 'RUNNING' ? `Closes ${fmtIST(r.closesAt)}` : r.finalSentAt ? `Closed ${fmtIST(r.finalSentAt)}` : '—'}</span>
              <span>Reminders every {r.reminderGapMin} min · {r.remindersSent} sent</span>
              <span>{r.diet.length ? r.diet.map(([k, v]: any) => `${k} ${v}`).join(' · ') : 'No dietary needs'}</span>
            </div>
          </a>
        ))}
      </div>
    </main>
  );
}
