'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { PageHead, useOverview } from '../Nav';
import { fmtIST } from '../ui';

const tone = (s: string) =>
  s.startsWith('ATTENDING') ? '' : s === 'WAITLISTED' || s === 'CLARIFYING' ? 'blue' : s === 'AWAITING' ? 'warn' : s === 'NO_REPLY' ? 'grey' : 'bad';
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

export default function GuestsPage() {
  const { d, err } = useOverview();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);

  // One person per email address, with their history across every event (replaced uploads left out).
  const people = useMemo(() => {
    if (!d) return [];
    const m = new Map<string, any>();
    for (const r of d.runs) {
      if (r.status === 'SUPERSEDED') continue;
      for (const g of r.guests) {
        const key = g.email.toLowerCase();
        const p = m.get(key) ?? { email: g.email, name: g.name, vip: false, history: [] as any[] };
        if (!p.name && g.name) p.name = g.name;
        p.vip = p.vip || g.vip;
        p.history.push({ ...g, runId: r.runId, eventId: r.eventId, eventName: r.name, runStatus: r.status, at: r.createdAt });
        m.set(key, p);
      }
    }
    return [...m.values()].map((p) => {
      const latest = p.history[0];
      const replies = p.history.filter((h: any) => h.answer !== 'NONE').length;
      const diets = [...new Set(p.history.flatMap((h: any) => h.dietary))] as string[];
      return { ...p, latest, events: p.history.length, replies, diets, optedOut: p.history.some((h: any) => h.answer === 'OPT_OUT'), bounced: p.history.some((h: any) => h.bounced) };
    }).sort((a, b) => b.events - a.events || a.name.localeCompare(b.name));
  }, [d]);

  if (!d) return <main className="fade"><PageHead title="Guests" sub={err ? 'Could not load guests. Retrying…' : 'Loading…'} /></main>;
  const FILTERS = [
    { k: 'all', label: 'All', test: (_: any) => true },
    { k: 'vip', label: 'VIPs', test: (p: any) => p.vip },
    { k: 'repeat', label: 'Repeat guests', test: (p: any) => p.events > 1 },
    { k: 'diet', label: 'Dietary needs', test: (p: any) => p.diets.length > 0 },
    { k: 'opt', label: 'Opted out', test: (p: any) => p.optedOut },
    { k: 'bounce', label: 'Bad address', test: (p: any) => p.bounced },
  ];
  const fl = FILTERS.find((x) => x.k === f)!;
  const shown = people.filter(fl.test).filter((p) => !q.trim() || `${p.name} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase()));
  const picked = people.find((p) => p.email === sel) ?? null;

  return (
    <main className="fade">
      <PageHead title="Guests" sub="Everyone you've invited, how they reply and what they eat" />
      <div className="toolbar">
        <div className="chips">
          {FILTERS.map((x) => <button key={x.k} className={`chip ${f === x.k ? 'on' : ''}`} onClick={() => setF(x.k)}>{x.label} {people.filter(x.test).length}</button>)}
        </div>
        <input className="search" placeholder="Name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="split">
        <div className="card" style={{ padding: 8 }}>
          {shown.length === 0 && <div className="muted" style={{ padding: 14 }}>No guests match.</div>}
          {shown.map((p) => (
            <button key={p.email} className={`guest-row ${sel === p.email ? 'on' : ''}`} onClick={() => setSel(p.email)}>
              <span className="avatar">{initials(p.name)}</span>
              <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                <b>{p.name || p.email}</b> {p.vip && <span className="pill warn">♛ VIP</span>}
                <span className="muted ellip">{p.email}</span>
              </span>
              <span style={{ textAlign: 'right' }}>
                <span className={`pill ${tone(p.latest.state)}`}>{p.latest.state.toLowerCase()}</span>
                <span className="muted" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>{p.events} event{p.events > 1 ? 's' : ''} · {p.replies} repl{p.replies === 1 ? 'y' : 'ies'}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="card sticky">
          {!picked ? <div className="muted">Select a guest to see their history.</div> : (
            <>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span className="avatar lg">{initials(picked.name)}</span>
                <div><h2 style={{ margin: 0 }}>{picked.name || picked.email}</h2><div className="muted">{picked.email}</div></div>
              </div>
              <div className="next-stats" style={{ marginTop: 14 }}>
                <div className="mini"><b>{picked.events}</b><span>events</span></div>
                <div className="mini"><b>{picked.replies}</b><span>replied</span></div>
                <div className="mini"><b>{picked.history.filter((h: any) => h.finalStatus === 'ATTENDING').length}</b><span>attended</span></div>
              </div>
              <div className="muted" style={{ fontSize: 13.5, margin: '10px 0 4px' }}>Dietary: {picked.diets.length ? picked.diets.join(', ') : 'none recorded'}{picked.bounced && ' · email bounced once'}</div>
              <h3 className="sec" style={{ fontSize: 15 }}>History</h3>
              {picked.history.map((h: any) => (
                <a key={h.runId + h.guestId} href={`/events/${h.runId}`} className="hist">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span><span className="pill id">{h.eventId}</span> <b>{h.eventName}</b></span>
                    <span className={`pill ${tone(h.state)}`}>{h.state.toLowerCase()}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 12.5, margin: '4px 0' }}>{fmtIST(h.at)} · {h.guestId}{h.seats ? ` · ${h.seats} seat${h.seats > 1 ? 's' : ''}` : ''}{h.replyMins != null ? ` · replied after ${Math.round(h.replyMins)} min` : ''}{h.remindersSent ? ` · ${h.remindersSent} reminder${h.remindersSent > 1 ? 's' : ''}` : ''}</div>
                  {h.words && <div className="bubble guest quote" style={{ fontSize: 14 }}>“{h.words}”</div>}
                </a>
              ))}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
