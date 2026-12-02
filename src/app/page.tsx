'use client';
import { useEffect, useState } from 'react';
import { AddGuest, Ring, fmtIST, mmss, timeIST } from './ui';

/* eslint-disable @typescript-eslint/no-explicit-any */

/* ---------- small inline icons (no libraries) ---------- */
const I = {
  mail: <path d="M4 6h16v12H4z M4 7l8 6 8-6" />,
  seat: <path d="M7 11V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v5 M5 11h14v4H5z M7 15v4 M17 15v4" />,
  clock: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2" />,
  flag: <path d="M5 21V4 M5 4h11l-2 4 2 4H5" />,
  upload: <path d="M12 16V4 M7 9l5-5 5 5 M4 20h16" />,
  check: <path d="M4 12l5 5L20 6" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 21h4" />,
  chair: <path d="M6 20V10h12v10 M6 14h12 M8 10V5h8v5" />,
  doc: <path d="M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h5" />,
  crown: <path d="M4 18h16 M4 18l-1-10 5 4 4-7 4 7 5-4-1 10" />,
  warn: <path d="M12 3l10 18H2z M12 10v5 M12 18v.5" />,
};
const Icon = ({ d, size = 20 }: { d: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const initials = (n: string) => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function outcomeChip(note: string | null) {
  if (!note) return null;
  if (note.startsWith('attending')) return <span className="pill">attending</span>;
  if (note.startsWith('declined')) return <span className="pill grey">declined</span>;
  if (note.startsWith('opt-out')) return <span className="pill grey">opted out</span>;
  if (note.startsWith('unclear')) return <span className="pill blue">asked to clarify</span>;
  if (note.startsWith('still unclear')) return <span className="pill grey">not counted</span>;
  if (note.startsWith('bounce')) return <span className="pill bad">bounced</span>;
  return <span className="pill grey">{note.split(':')[0]}</span>;
}

/** One conversation: the guest's words, the desk's answer, and a dropdown with the full reply. */
function FeedItem({ f }: { f: any }) {
  return (
    <div className="convo">
      <div className="avatar">{initials(f.name)}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="muted" style={{ fontSize: 12.5, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ color: 'var(--ink)' }}>{f.name}</b><span className="mono" style={{ color: 'var(--brass)' }}>{f.guestId}</span>· {f.eventId} · {timeIST(f.at)} {outcomeChip(f.note)}{f.via === 'rsvp page' && <span className="pill blue">via RSVP page</span>}</div>
        <div className="bubble guest quote" style={{ margin: '6px 0' }}>“{f.words || '(empty reply)'}”</div>
        {f.ourReply ? (
          <details className="bubble desk reply-drop" style={{ fontSize: 14 }}>
            <summary>
              <div className="desk-tag"><span className="avatar sm">B</span>The desk replied{f.ourReplyKind ? ` · ${f.ourReplyKind}` : ''}{f.ourReplyStatus && f.ourReplyStatus !== 'sent' ? ` · ${f.ourReplyStatus}` : ''}<i>▾</i></div>
              <span className="gist">{f.ourReply}</span>
            </summary>
            <div className="full">{f.ourReplyFull}</div>
          </details>
        ) : <div className="muted" style={{ fontSize: 13 }}>{String(f.note ?? '').startsWith('opt-out') ? 'Opted out: the desk sends nothing more.' : f.note ? 'No reply needed for this message.' : 'Reading this reply…'}</div>}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <main className="fade">
      <div className="sk" style={{ height: 150, marginTop: 24 }} />
      <div className="grid stats" style={{ marginTop: 18 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 120 }} />)}</div>
      <div className="two" style={{ marginTop: 20 }}><div className="sk" style={{ height: 260 }} /><div className="sk" style={{ height: 260 }} /></div>
    </main>
  );
}

export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const load = () => fetch('/api/dashboard').then((r) => r.json()).then((j) => { if (!j.error) { setD(j); setErr(false); } else setErr(true); }).catch(() => setErr(true));
    load();
    const t = setInterval(load, 10000);
    // While the dashboard is open it also runs the desk's scheduler step (reads new replies, sends what is due).
    const kick = () => fetch('/api/tick', { cache: 'no-store' }).then(load).catch(() => {});
    kick();
    const k = setInterval(kick, 30000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); clearInterval(k); };
  }, []);
  if (err && !d) return <main><div className="card" style={{ marginTop: 30 }}>Could not load the dashboard. It retries every 10 seconds.</div></main>;
  if (!d) return <Skeleton />;

  const t = d.totals;
  const nowD = new Date(now);
  const hour = Number(nowD.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }));
  const today = nowD.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' });
  const clock = nowD.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const live = d.events.filter((e: any) => e.status === 'RUNNING').sort((a: any, b: any) => new Date(a.closesAt ?? 0).getTime() - new Date(b.closesAt ?? 0).getTime());
  const past = d.events.filter((e: any) => e.status !== 'RUNNING');
  const next = live[0];
  const last = past[0]; // newest finished run (runs come newest first)
  const others = live.slice(1);
  const delivered = past.filter((e: any) => e.finalSentAt);
  const seatedAll = delivered.reduce((n: number, e: any) => n + e.counts.seats, 0);
  const replyRate = t.total ? Math.round((100 * t.replied) / t.total) : 0;

  const tiles = [
    { k: 'Guests invited', n: t.invited, sub: `across ${t.liveEvents} live event${t.liveEvents === 1 ? '' : 's'}`, icon: I.mail, tone: 'green', bar: t.total ? t.invited / t.total : 0 },
    { k: 'Seats committed', n: <>{t.seats}<span className="of"> / {t.capacity || '—'}</span></>, sub: `${replyRate}% of guests have replied`, icon: I.seat, tone: 'brass', bar: t.capacity ? t.seats / t.capacity : 0 },
    { k: 'Awaiting reply', n: t.awaiting, sub: t.awaiting ? 'reminders go out on their own' : 'nobody to chase', icon: I.clock, tone: 'coral', bar: t.total ? t.awaiting / t.total : 0 },
    { k: 'Headcounts delivered', n: t.headcountsDelivered, sub: `${seatedAll} guests seated in total`, icon: I.flag, tone: 'blue', bar: d.events.length ? t.headcountsDelivered / d.events.length : 0 },
  ];
  const flow = [
    { icon: I.upload, t: 'Upload', s: 'one Excel per event' },
    { icon: I.check, t: 'Check', s: 'every problem listed' },
    { icon: I.mail, t: 'Invite', s: 'each guest by name' },
    { icon: I.bell, t: 'Remind', s: 'max two, non-repliers' },
    { icon: I.chat, t: 'Answer', s: 'every reply, threaded' },
    { icon: I.chair, t: 'Seat', s: 'VIPs first, never over' },
    { icon: I.doc, t: 'Report', s: 'host decides the rest' },
  ];

  return (
    <main className="fade">
      {/* Hero */}
      <section className="hero">
        <div>
          <div className="kicker" style={{ color: 'var(--brass)' }}>{today}</div>
          <h1 style={{ margin: '8px 0 8px' }}>{hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'}</h1>
          <p className="lead" style={{ margin: 0 }}>
            {t.awaiting ? <>The desk is chasing <b style={{ color: 'var(--ink)' }}>{t.awaiting} guest{t.awaiting > 1 ? 's' : ''}</b> so you don't have to.</>
              : t.liveEvents ? 'Every guest has replied. Nothing to chase.'
              : 'All quiet. Drop in a guest list and the desk takes it from there.'}
          </p>
        </div>
        <div className="hero-side">
          <div className="clock">{clock}</div>
          <div className="muted" style={{ fontSize: 13 }}>India time</div>
          <div className="status-line"><span className="pulse" /> Desk on · checks the inbox every 30 s</div>
          <a className="btn" href="/new" style={{ marginTop: 12 }}>+ New event</a>
        </div>
        <div className="candles" aria-hidden><i /><i /><i /></div>
      </section>

      {/* Stats */}
      <div className="grid stats" style={{ marginTop: 18 }}>
        {tiles.map((x) => (
          <div key={x.k} className={`card tile ${x.tone}`}>
            <div className="tile-top"><span className="ic"><Icon d={x.icon} /></span><span className="k">{x.k}</span></div>
            <div className="n">{x.n}</div>
            <div className="l">{x.sub}</div>
            <div className="bar thin"><i style={{ width: `${Math.round(Math.min(1, x.bar) * 100)}%` }} /></div>
          </div>
        ))}
      </div>

      <div className="two" style={{ marginTop: 20 }}>
        <div>
          {/* Closing next / empty state */}
          {next ? (
            <a href={`/events/${next.runId}`} className="card glow next-card">
              <Ring value={next.counts.seats} max={next.capacity} size={168} stroke={15} color="var(--brass)">
                <div><div style={{ font: "500 44px/1 'Playfair Display',Georgia,serif" }}>{next.counts.seats}</div><div className="muted" style={{ fontSize: 12 }}>of {next.capacity} seats</div></div>
              </Ring>
              <div style={{ flex: '1 1 260px' }}>
                <div className="kicker" style={{ color: 'var(--brass)' }}><span className="pulse" style={{ marginRight: 8 }} />Closing next · {next.eventId}</div>
                <div style={{ font: "500 32px/1.15 'Playfair Display',Georgia,serif", margin: '8px 0 4px' }}>{next.name}</div>
                <div className="muted">RSVPs close at {timeIST(next.closesAt)} IST</div>
                <div className="next-stats">
                  <div><div className="kicker">Closes in</div><div className="big-time">{next.closesAt ? mmss(new Date(next.closesAt).getTime() - now) : '—'}</div></div>
                  <div className="mini"><b>{next.counts.attending}</b><span>attending</span></div>
                  <div className="mini"><b>{next.counts.awaiting}</b><span>awaiting</span></div>
                  <div className="mini"><b>{next.counts.clarifying}</b><span>clarifying</span></div>
                  {next.counts.vipSilent.length > 0 && <div className="mini vipm"><b>♛ {next.counts.vipSilent.length}</b><span>silent VIP</span></div>}
                </div>
                <div className="stack" style={{ marginTop: 14 }}>
                  {[[next.counts.attending, 'var(--green)'], [next.counts.clarifying, 'var(--blue)'], [next.counts.awaiting, 'var(--coral)'], [next.counts.out, '#5A6886']].map(([v, c]: any, i) => v ? <i key={i} style={{ width: `${(100 * v) / Math.max(1, next.counts.total)}%`, background: c }} /> : null)}
                </div>
              </div>
            </a>
          ) : last ? (
            // No live event: the most recent event stays here, with its results, until a new one starts.
            <div className="card glow next-card latest-card">
              <Ring value={last.counts.seats} max={last.capacity} size={168} stroke={15} color={last.finalSentAt ? 'var(--green)' : '#5A6886'}>
                <div><div style={{ font: "500 44px/1 'Playfair Display',Georgia,serif" }}>{last.counts.seats}</div><div className="muted" style={{ fontSize: 12 }}>of {last.capacity} seats</div></div>
              </Ring>
              <div style={{ flex: '1 1 260px' }}>
                <div className="kicker" style={{ color: 'var(--green)' }}>Latest event · {last.eventId} · {last.finalSentAt ? `closed ${fmtIST(last.finalSentAt)}` : last.status === 'SUPERSEDED' ? 'replaced by a newer upload' : 'stopped'}</div>
                <div style={{ font: "500 32px/1.15 'Playfair Display',Georgia,serif", margin: '8px 0 4px' }}>{last.name}</div>
                <div className="muted">Final headcount <b style={{ color: 'var(--ink)' }}>{last.counts.seats}</b> · reminders every {last.reminderGapMin} min · window {last.windowMin} min</div>
                <div className="next-stats">
                  <div className="mini"><b style={{ color: 'var(--green)' }}>{last.finalSentAt ? last.outcome.attending : last.counts.attending}</b><span>attending</span></div>
                  <div className="mini"><b>{last.outcome.waitlisted}</b><span>waitlisted</span></div>
                  <div className="mini"><b>{last.finalSentAt ? last.outcome.declined : last.counts.out}</b><span>declined</span></div>
                  <div className="mini"><b>{last.finalSentAt ? last.outcome.noReply : last.counts.awaiting}</b><span>no reply</span></div>
                </div>
                <div className="muted" style={{ fontSize: 13.5, marginTop: 10 }}>Dietary: {last.diet.length ? last.diet.map(([k, v]: [string, number]) => `${k} ${v}`).join(' · ') : 'None'}</div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                  <a className="btn" href={`/events/${last.runId}`}>View full results</a>
                  {last.finalSentAt && <a className="btn ghost" href={`/events/${last.runId}#caterer`}>Caterer plan</a>}
                  <a className="btn ghost" href="/new">+ Start a new event</a>
                </div>
              </div>
            </div>
          ) : (
            <div className="card glow quiet">
              <div className="flame" aria-hidden><i /></div>
              <div style={{ font: "500 30px 'Playfair Display',Georgia,serif" }}>The desk is quiet.</div>
              <p className="muted" style={{ maxWidth: 460, margin: '8px auto 18px' }}>Drop in a guest list. Invitations go out at once, every reply gets an answer, and the host gets the final headcount when RSVPs close.</p>
              <a className="btn" href="/new">+ Start a new event</a>
            </div>
          )}

          {others.length > 0 && <>
            <h2 className="sec">Also live</h2>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))' }}>
              {others.map((e: any) => (
                <a key={e.runId} href={`/events/${e.runId}`} className="card event-card">
                  <div className="top-line"><span className="pill id">{e.eventId}</span><span className="muted" style={{ fontSize: 13 }}>closes {timeIST(e.closesAt)}</span></div>
                  <div className="title">{e.name}</div>
                  <div className="bar"><i style={{ width: `${Math.min(100, (100 * e.counts.seats) / e.capacity)}%` }} /></div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>{e.counts.seats} of {e.capacity} seats · {e.counts.awaiting} awaiting</div>
                </a>
              ))}
            </div>
          </>}

          {/* How it works */}
          <h2 className="sec">How the desk works</h2>
          <div className="card flow">
            {flow.map((f, i) => (
              <div key={f.t} className="flow-step">
                <span className="flow-ic"><Icon d={f.icon} size={18} /></span>
                <b>{f.t}</b><span>{f.s}</span>
                {i < flow.length - 1 && <em aria-hidden>→</em>}
              </div>
            ))}
          </div>

          {/* Feed */}
          <div className="card" style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ margin: 0 }}>Every reply gets an answer</h2><span className="pill"><span className="pulse" style={{ marginRight: 6 }} />live</span></div>
            <div style={{ marginTop: 10 }}>
              {d.feed.length === 0 && <div className="row muted">No replies yet. Guest replies and the desk's answers appear here as they happen.</div>}
              {d.feed.slice(0, 3).map((f: any) => <FeedItem key={`${f.runId}${f.guestId}${f.at}`} f={f} />)}
              {d.feed.length > 3 && (
                <details className="more-feed">
                  <summary><span>Show {d.feed.length - 3} earlier repl{d.feed.length - 3 === 1 ? 'y' : 'ies'}</span><i>▾</i></summary>
                  {d.feed.slice(3).map((f: any) => <FeedItem key={`${f.runId}${f.guestId}${f.at}`} f={f} />)}
                </details>
              )}
            </div>
          </div>
        </div>

        <div>
          {/* Add one guest */}
          <div className="card add-card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ margin: 0 }}>Add a guest</h2><span className="pill">invited at once</span></div>
            <p className="muted" style={{ fontSize: 13.5, margin: '6px 0 12px' }}>Invite one person by email. They get the invitation right away and are counted like everyone else.</p>
            <AddGuest events={live.map((e: any) => ({ eventId: e.eventId, runId: e.runId, name: e.name }))} last={past.find((e: any) => e.status !== 'SUPERSEDED')} onAdded={() => fetch('/api/dashboard').then((r) => r.json()).then((j) => !j.error && setD(j))} />
          </div>

          {/* Needs your call */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ margin: 0 }}>Needs your call</h2><span className={`pill ${d.attention.length ? 'warn' : ''}`}>{d.attention.length || 'all clear'}</span></div>
            <div style={{ marginTop: 12 }}>
              {d.attention.length === 0 && <div className="allclear"><Icon d={I.check} size={22} /> Nothing needs you right now.</div>}
              {d.attention.map((a: any, i: number) => (
                <a key={i} href={`/events/${a.runId}`} className={`alert ${a.kind === 'Email failed' || a.kind === 'Email bounced' ? 'bad' : ''}`}>
                  <span className="alert-ic"><Icon d={a.kind.startsWith('VIP') ? I.crown : I.warn} size={18} /></span>
                  <div><b>{a.kind} · {a.eventId}</b><div style={{ fontSize: 13.5, color: 'var(--muted)', margin: '2px 0' }}>{a.text}</div><span style={{ fontSize: 13, color: 'var(--brass)' }}>Open event →</span></div>
                </a>
              ))}
            </div>
          </div>

          {/* Past events */}
          <div className="card" style={{ marginTop: 16 }}>
            <h2>Past events</h2>
            {past.length === 0 && <div className="muted">None yet. Finished events and their headcounts appear here.</div>}
            {past.map((e: any) => (
              <a key={e.runId} href={`/events/${e.runId}`} className="past">
                <Ring value={e.counts.seats} max={e.capacity} size={52} stroke={6} color={e.finalSentAt ? 'var(--green)' : '#5A6886'}><span style={{ fontSize: 12, fontWeight: 700 }}>{e.counts.seats}</span></Ring>
                <div style={{ minWidth: 0 }}>
                  <div><span className="pill id">{e.eventId}</span> <b>{e.name}</b></div>
                  <div className="muted" style={{ fontSize: 13 }}>{e.finalSentAt ? `${e.counts.seats} of ${e.capacity} seats · ${e.counts.waitlisted} waitlisted · ${timeIST(e.finalSentAt)}` : e.status === 'SUPERSEDED' ? `Replaced by a newer upload · ${e.counts.replied} of ${e.counts.total} replied · ${timeIST(e.createdAt)}` : 'Stopped: invitations could not be sent.'}</div>
                </div>
              </a>
            ))}
          </div>

          {/* Promise */}
          <div className="card promise" style={{ marginTop: 16 }}>
            <h2>The desk's promise</h2>
            <ul>
              <li><Icon d={I.check} size={16} /> Never over capacity, parties never split</li>
              <li><Icon d={I.check} size={16} /> VIPs first, then by time of a clear yes</li>
              <li><Icon d={I.check} size={16} /> Declines and opt-outs never emailed again</li>
              <li><Icon d={I.check} size={16} /> The caterer is never contacted: you decide</li>
            </ul>
          </div>
        </div>
      </div>
      <p className="foot">Times in IST · updates every 10 seconds · build {String(d.commit).slice(0, 7)}</p>
    </main>
  );
}
