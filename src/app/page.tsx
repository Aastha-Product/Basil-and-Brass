'use client';
import { useEffect, useState } from 'react';
import { Ring, mmss, timeIST } from './ui';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const load = () => fetch('/api/dashboard').then((r) => r.json()).then((j) => { setD(j); setErr(false); }).catch(() => setErr(true));
    load();
    const t = setInterval(load, 10000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, []);
  if (err && !d) return <p style={{ marginTop: 30 }}>Could not load the dashboard. Try again in a moment.</p>;
  if (!d) return <p className="muted" style={{ marginTop: 30 }}>Loading the desk…</p>;

  const t = d.totals;
  const hour = Number(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }));
  const live = d.events.filter((e: any) => e.status === 'RUNNING').sort((a: any, b: any) => new Date(a.closesAt ?? 0).getTime() - new Date(b.closesAt ?? 0).getTime());
  const past = d.events.filter((e: any) => e.status !== 'RUNNING');
  const next = live[0];
  const others = live.slice(1);

  return (
    <main>
      <h1>{hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'}</h1>
      <p className="lead">{t.awaiting ? `The desk is chasing ${t.awaiting} guest${t.awaiting > 1 ? 's' : ''} so you don't have to.` : t.liveEvents ? 'Every guest has replied. Nothing to chase.' : 'No live events. Upload a guest list and the desk takes it from there.'}</p>

      <div className="grid stats">
        <div className="card stat"><div className="k">Guests invited</div><div className="n">{t.invited}</div><div className="l">across {t.liveEvents} live event{t.liveEvents === 1 ? '' : 's'}</div></div>
        <div className="card stat"><div className="k">Attending</div><div className="n">{t.seats}<span className="muted" style={{ fontSize: 20 }}> / {t.capacity}</span></div><div className="l">{t.total ? Math.round((100 * t.replied) / t.total) : 0}% have replied</div></div>
        <div className="card stat"><div className="k">Awaiting reply</div><div className="n">{t.awaiting}</div><div className="l">reminders go out on their own</div></div>
        <div className="card stat"><div className="k">Needs a look</div><div className="n" style={{ color: d.attention.length ? 'var(--brass)' : undefined }}>{d.attention.length}</div><div className="l">{t.headcountsDelivered} final headcount{t.headcountsDelivered === 1 ? '' : 's'} delivered</div></div>
      </div>

      <div className="two" style={{ marginTop: 20 }}>
        <div>
          {next ? (
            <a href={`/events/${encodeURIComponent(next.eventId)}`} className="card glow" style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
              <Ring value={next.counts.seats} max={next.capacity} size={150} stroke={14} color="var(--brass)">
                <div><div style={{ font: "500 38px/1 'Fraunces',Georgia,serif" }}>{next.counts.seats}</div><div className="muted" style={{ fontSize: 12 }}>of {next.capacity} seats</div></div>
              </Ring>
              <div style={{ flex: '1 1 240px' }}>
                <div className="kicker" style={{ color: 'var(--brass)' }}>● Closing next · {next.eventId}</div>
                <div style={{ font: "500 30px/1.15 'Fraunces',Georgia,serif", margin: '6px 0' }}>{next.name}</div>
                <div className="muted">RSVPs close {timeIST(next.closesAt)} IST</div>
                <div style={{ display: 'flex', gap: 22, marginTop: 14, flexWrap: 'wrap' }}>
                  <div><div className="kicker">Window closes in</div><div style={{ font: "500 30px 'Fraunces',Georgia,serif", color: 'var(--brass)' }}>{next.closesAt ? mmss(new Date(next.closesAt).getTime() - now) : '—'}</div></div>
                  <div style={{ fontSize: 14, lineHeight: 1.8 }}>{next.counts.attending} attending<br />{next.counts.awaiting} awaiting{next.counts.vipSilent.length ? ` · ${next.counts.vipSilent.length} VIP` : ''}<br />{next.counts.replied} replied</div>
                </div>
              </div>
            </a>
          ) : (
            <div className="card glow" style={{ textAlign: 'center', padding: '40px 20px' }}>
              <div style={{ font: "500 26px 'Fraunces',Georgia,serif" }}>The desk is quiet.</div>
              <p className="muted">Drop in a guest list: invitations go out at once, replies are answered, and the host gets the final headcount.</p>
              <a className="btn" href="/new">+ Start a new event</a>
            </div>
          )}

          {others.length > 0 && <>
            <h2 style={{ marginTop: 22 }}>Also live</h2>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))' }}>
              {others.map((e: any) => (
                <a key={e.runId} href={`/events/${encodeURIComponent(e.eventId)}`} className="card event-card">
                  <div className="top-line"><span className="pill id">{e.eventId}</span><span className="muted" style={{ fontSize: 13 }}>closes {timeIST(e.closesAt)}</span></div>
                  <div className="title">{e.name}</div>
                  <div className="bar"><i style={{ width: `${Math.min(100, (100 * e.counts.seats) / e.capacity)}%` }} /></div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>{e.counts.seats} of {e.capacity} seats · {e.counts.awaiting} awaiting</div>
                </a>
              ))}
            </div>
          </>}

          <div className="card" style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>Every reply gets an answer</h2><span className="pill">live</span></div>
            <div className="list">
              {d.feed.length === 0 && <div className="row muted">No replies yet. Guest replies and the desk's answers appear here.</div>}
              {d.feed.map((f: any, i: number) => (
                <div className="row" key={i}>
                  <div className="muted" style={{ fontSize: 12 }}><span className="mono" style={{ color: 'var(--brass)' }}>{f.guestId}</span> · {f.name} · {f.eventId} · {timeIST(f.at)}</div>
                  <div className="bubble guest quote" style={{ marginBottom: 6 }}>“{f.words || '(empty reply)'}”</div>
                  {f.ourReply
                    ? <div className="bubble desk" style={{ fontSize: 14 }}><b style={{ color: 'var(--brass)' }}>The desk</b><br />{f.ourReply}</div>
                    : <div className="muted" style={{ fontSize: 13 }}>{f.note ?? 'being read…'}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <h2>Needs your call · {d.attention.length}</h2>
            {d.attention.length === 0 && <p className="muted" style={{ margin: 0 }}>Nothing needs you right now.</p>}
            {d.attention.map((a: any, i: number) => (
              <div key={i} className="watch">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span>{a.kind.startsWith('VIP') ? '♛' : '⚠'}</span><b>{a.kind} · {a.eventId}</b></div>
                <div style={{ fontSize: 14, margin: '4px 0' }}>{a.text}</div>
                <a href={`/events/${encodeURIComponent(a.eventId)}`} style={{ fontSize: 13 }}>Open event →</a>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <h2>Past events</h2>
            <div className="list">
              {past.length === 0 && <div className="row muted">None yet.</div>}
              {past.map((e: any) => (
                <a className="row" key={e.runId} href={`/events/${encodeURIComponent(e.eventId)}`} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
                  <span className="pill id">{e.eventId}</span> <b>{e.name}</b>
                  <div className="muted" style={{ fontSize: 13 }}>{e.finalSentAt ? `${e.counts.seats} of ${e.capacity} seats · ${e.counts.waitlisted} waitlisted · ${timeIST(e.finalSentAt)}` : e.status === 'SUPERSEDED' ? 'Replaced by a newer upload of the same event ID.' : 'Stopped: invitations could not be sent.'}</div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="foot">Times in IST · updates every 10 seconds · build {String(d.commit).slice(0, 7)}</p>
    </main>
  );
}
