'use client';
import { useEffect, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

function Countdown({ to }: { to: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!to) return <span className="muted">starts with the first invite</span>;
  const ms = new Date(to).getTime() - now;
  if (ms <= 0) return <span>closing now</span>;
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return <span>{m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m ${String(s).padStart(2, '0')}s`}</span>;
}

export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => fetch('/api/dashboard').then((r) => r.json()).then((j) => { setD(j); setErr(false); }).catch(() => setErr(true));
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);
  if (err && !d) return <p>Could not load the dashboard. Try again in a moment.</p>;
  if (!d) return <p className="muted">Loading the desk…</p>;
  const t = d.totals;
  const hour = new Date().getHours();
  const live = d.events.filter((e: any) => e.status === 'RUNNING');
  const past = d.events.filter((e: any) => e.status !== 'RUNNING');

  return (
    <main>
      <h1>{hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'}</h1>
      <p className="lead">{t.awaiting ? `The desk is chasing ${t.awaiting} guest${t.awaiting > 1 ? 's' : ''} so you don't have to.` : t.liveEvents ? 'Every guest has replied.' : 'No live events. Upload a guest list to start one.'}</p>

      <div className="grid">
        <div className="card stat"><div className="n">{t.invited}</div><div className="l">Guests invited · {t.liveEvents} live event{t.liveEvents === 1 ? '' : 's'}</div></div>
        <div className="card stat"><div className="n">{t.seats} / {t.capacity}</div><div className="l">Seats committed · {t.total ? Math.round((100 * t.replied) / t.total) : 0}% replied</div></div>
        <div className="card stat warn"><div className="n">{t.awaiting}</div><div className="l">Awaiting reply</div></div>
        <div className={`card stat ${d.attention.length ? 'bad' : ''}`}><div className="n">{d.attention.length}</div><div className="l">Needs your call</div></div>
        <div className="card stat"><div className="n">{t.headcountsDelivered}</div><div className="l">Final headcounts delivered</div></div>
      </div>

      <div className="two">
        <div>
          <h2>Live events</h2>
          {live.length === 0 && <div className="card muted">No live events. <a href="/new">Start one →</a></div>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
            {live.map((e: any) => (
              <a key={e.runId} href={`/events/${encodeURIComponent(e.eventId)}`} className="card event-card" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="top-line"><span className="pill">{e.eventId}</span><span className="pill grey">● collecting RSVPs</span></div>
                <div className="title">{e.name}</div>
                <div className="bar"><i style={{ width: `${Math.min(100, (100 * e.counts.seats) / e.capacity)}%` }} /></div>
                <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                  {e.counts.seats} of {e.capacity} seats · {e.counts.attending} attending · {e.counts.awaiting} awaiting{e.counts.vipSilent.length ? ` · ${e.counts.vipSilent.length} VIP silent` : ''}
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Closes in <b><Countdown to={e.closesAt} /></b></div>
              </a>
            ))}
          </div>

          <h2>Every reply gets an answer</h2>
          <div className="card list">
            {d.feed.length === 0 && <div className="row muted">No replies yet. Guest replies and the desk's answers appear here.</div>}
            {d.feed.map((f: any, i: number) => (
              <div className="row" key={i}>
                <div className="muted" style={{ fontSize: 12 }}>{f.eventId} · {f.guestId} · {f.name} · {fmt(f.at)}</div>
                <div className="quote">“{f.words || '(empty reply)'}”</div>
                {f.ourReply
                  ? <div className="desk"><b>The desk:</b> {f.ourReply} <span className="muted">({f.ourReplyStatus})</span></div>
                  : <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>{f.note ?? 'being read…'}</div>}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2>Needs your call</h2>
          <div className="card list">
            {d.attention.length === 0 && <div className="row muted">Nothing needs you right now.</div>}
            {d.attention.map((a: any, i: number) => (
              <div className="row" key={i}>
                <span className={`pill ${a.kind.startsWith('VIP') ? 'warn' : a.kind === 'Email failed' ? 'bad' : ''}`}>{a.kind}</span> <b>{a.eventId}</b>
                <div style={{ fontSize: 14 }}>{a.text}</div>
                <a href={`/events/${encodeURIComponent(a.eventId)}`} style={{ fontSize: 13 }}>Open event →</a>
              </div>
            ))}
          </div>

          <h2>Past events</h2>
          <div className="card list">
            {past.length === 0 && <div className="row muted">None yet.</div>}
            {past.map((e: any) => (
              <div className="row" key={e.runId}>
                <a href={`/events/${encodeURIComponent(e.eventId)}`}><b>{e.eventId}</b></a> · {e.name}
                <div className="muted" style={{ fontSize: 13 }}>{e.finalSentAt ? `Final headcount ${e.counts.seats} of ${e.capacity} · ${e.counts.waitlisted} waitlisted · sent ${fmt(e.finalSentAt)}` : e.status === 'SUPERSEDED' ? 'Replaced by a newer upload of the same event ID.' : 'Stopped: invitations could not be sent. Upload again to restart.'}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="foot">Updates every 10 seconds · build {String(d.commit).slice(0, 7)}</p>
    </main>
  );
}
