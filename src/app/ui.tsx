'use client';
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
