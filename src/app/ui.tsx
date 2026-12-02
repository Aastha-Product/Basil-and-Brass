'use client';
import { useState as useStateCompat } from 'react';
/* Small shared visuals: ring, seat plan, bars. No external libraries. */

export function Ring({ value, max, size = 140, stroke = 12, color = 'var(--green)', children }: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  );
}

/** One square per seat: VIP parties, guests, plus-ones, free. */
export function SeatPlan({ capacity, vipSeats, guestSeats, plusSeats }: { capacity: number; vipSeats: number; guestSeats: number; plusSeats: number }) {
  const shown = Math.min(capacity, 240);
  const cells = Array.from({ length: shown }, (_, i) => (i < vipSeats ? 'vip' : i < vipSeats + guestSeats ? 'guest' : i < vipSeats + guestSeats + plusSeats ? 'plus' : 'free'));
  const free = Math.max(0, capacity - vipSeats - guestSeats - plusSeats);
  return (
    <div>
      <div className="seatplan">
        <div className="seats">{cells.map((k, i) => <i key={i} className={`seat ${k}`} />)}</div>
        <div className="venue">VENUE · {capacity} SEATS{capacity > shown ? ` (first ${shown} shown)` : ''}</div>
      </div>
      <div className="legend">
        <span><i className="seat vip" /> VIP parties {vipSeats}</span>
        <span><i className="seat guest" /> Guests {guestSeats}</span>
        <span><i className="seat plus" /> Plus-ones {plusSeats}</span>
        <span><i className="seat free" /> Free {free}</span>
      </div>
    </div>
  );
}

export function Bar({ label, value, max, color = 'var(--green)' }: { label: string; value: number; max: number; color?: string }) {
  return (
    <div className="barrow">
      <span>{label}</span>
      <div className="bar"><i style={{ width: `${max ? Math.max(4, (100 * value) / max) : 0}%`, background: color }} /></div>
      <b>{value}</b>
    </div>
  );
}

/** Stacked bar of guest outcomes. */
export function Outcomes({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((n, p) => n + p.value, 0) || 1;
  return (
    <div>
      <div className="stack">{parts.filter((p) => p.value).map((p) => <i key={p.label} style={{ width: `${(100 * p.value) / total}%`, background: p.color }} />)}</div>
      <div className="legend">{parts.map((p) => <span key={p.label}><i className="dot" style={{ background: p.color }} /> {p.value} {p.label}</span>)}</div>
    </div>
  );
}

export const fmtIST = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const timeIST = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) : '—';
export const mmss = (ms: number) => {
  if (ms <= 0) return '0:00';
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s).padStart(2, '0')}`;
};

/** Add one guest (name, email, VIP) to a live event; they are invited straight away. */
type LastEvent = { runId: string; eventId: string; name: string; capacity: number; reminderGapMin: number; windowMin: number; hostEmail: string };

export function AddGuest({ events, onAdded, last }: { events: { eventId: string; runId: string; name: string }[]; onAdded?: () => void; last?: LastEvent }) {
  const [runId, setRunId] = useStateCompat(events[0]?.runId ?? '');
  const [name, setName] = useStateCompat('');
  const [email, setEmail] = useStateCompat('');
  const [vip, setVip] = useStateCompat(false);
  const [busy, setBusy] = useStateCompat(false);
  const [msg, setMsg] = useStateCompat<{ ok: boolean; text: string } | null>(null);
  const target = events.find((e) => e.runId === runId) ?? events[0];

  // No live event: start a new one-guest event with the last event's settings and invite at once.
  async function quick(e: React.FormEvent) {
    e.preventDefault();
    if (!last) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/events/quick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, email, vip, from: last.runId }) });
      const j = await r.json();
      if (j.ok) {
        setMsg({ ok: true, text: `${j.eventId} started and the invitation is on its way${j.testAddress ? ' (test address: recorded, not emailed)' : ''}. Opening it…` });
        onAdded?.();
        setTimeout(() => { window.location.href = j.statusUrl; }, 1400);
      } else setMsg({ ok: false, text: j.error ?? 'Could not send the invite.' });
    } catch { setMsg({ ok: false, text: 'Could not reach the server.' }); }
    setBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/events/${target.runId}/guests`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, email, vip }) });
      const j = await r.json();
      if (j.ok) {
        setMsg({ ok: true, text: `${j.guestId} added to ${j.eventId}. ${j.invited ? 'Invitation sent.' : 'Invitation goes out on the next tick.'}` });
        setName(''); setEmail(''); setVip(false);
        onAdded?.();
      } else setMsg({ ok: false, text: j.error ?? 'Could not add the guest.' });
    } catch { setMsg({ ok: false, text: 'Could not reach the server.' }); }
    setBusy(false);
  }

  if (!events.length) {
    if (!last) return <p className="muted" style={{ margin: 0 }}>Start your first event from an Excel file (+ New event); then you can invite people one by one here.</p>;
    return (
      <form onSubmit={quick} className="addguest">
        <div className="msg" style={{ margin: 0, fontSize: 13.5 }}>No event is live right now, so this starts a <b>new event</b> with your last event’s settings: {last.name}, {last.capacity} seats, reminders every {last.reminderGapMin} min, RSVPs close after {last.windowMin} min, headcount to {last.hostEmail}.</div>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest name" /></label>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guest@example.com" /></label>
        <label className="vipbox"><input type="checkbox" checked={vip} onChange={(e) => setVip(e.target.checked)} /> VIP</label>
        <button className="btn" disabled={busy || !email}>{busy ? 'Sending…' : 'Start event & send invite'}</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'bad'}`} style={{ marginTop: 4 }}>{msg.text}</div>}
      </form>
    );
  }
  return (
    <form onSubmit={submit} className="addguest">
      {events.length > 1 && (
        <label>Event<select value={target?.runId} onChange={(e) => setRunId(e.target.value)}>{events.map((e) => <option key={e.runId} value={e.runId}>{e.eventId} · {e.name}</option>)}</select></label>
      )}
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest name" /></label>
      <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guest@example.com" /></label>
      <label className="vipbox"><input type="checkbox" checked={vip} onChange={(e) => setVip(e.target.checked)} /> VIP</label>
      <button className="btn" disabled={busy || !email}>{busy ? 'Inviting…' : `Invite to ${target?.eventId}`}</button>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'bad'}`} style={{ marginTop: 4 }}>{msg.text}</div>}
    </form>
  );
}
