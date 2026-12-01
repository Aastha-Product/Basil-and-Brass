'use client';
import { useEffect, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Status({ params }: { params: { eventId: string } }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    const load = () => fetch(`/api/events/${params.eventId}`).then((r) => r.json()).then(setD);
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [params.eventId]);
  if (!d) return <p>Loading…</p>;
  if (d.error) return <p>No such event.</p>;
  return (
    <main>
      <h1>{d.run.eventId}: {d.run.name}</h1>
      <p>Status: <b>{d.run.status}</b> · Capacity {d.run.capacity} · Closes {d.run.closesAt ?? 'after first invite'} · build {d.commit.slice(0, 7)}</p>
      <h2>Guests</h2>
      <table cellPadding={4} border={1} style={{ borderCollapse: 'collapse' }}>
        <thead><tr><th>ID</th><th>Name</th><th>Reply</th><th>+1</th><th>Dietary</th><th>Final</th></tr></thead>
        <tbody>{d.guests.map((g: any) => <tr key={g.guestId}><td>{g.guestId}</td><td>{g.name}</td><td>{g.answer}</td><td>{g.plusOnes}</td><td>{g.dietary.join(', ')}</td><td>{g.finalStatus ?? ''}</td></tr>)}</tbody>
      </table>
      <h2>Emails sent</h2>
      {d.outbound.map((o: any) => <details key={o.key}><summary>{o.status}{o.status === 'failed' ? ` (attempt ${o.attempts} of 3: ${o.error ?? 'unknown error'})` : ''} · {o.to} · {o.subject}</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{o.body}</pre></details>)}
      <h2>Replies received</h2>
      {d.inbound.map((i: any, n: number) => <p key={n}>{i.from}: {i.subject} {i.note ? `(${i.note})` : ''}</p>)}
    </main>
  );
}
