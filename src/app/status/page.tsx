'use client';
import { useEffect, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Status() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { fetch('/api/health').then((r) => r.json()).then(setD).catch(() => setD({ error: true })); }, []);
  const row = (name: string, v: string | undefined, what: string) => {
    const ok = typeof v === 'string' && v.startsWith('ok');
    return (
      <tr key={name}>
        <td><b>{name}</b><div className="muted" style={{ fontSize: 12 }}>{what}</div></td>
        <td><span className={`pill ${ok ? '' : 'bad'}`}>{ok ? 'Working' : 'Problem'}</span></td>
        <td className="muted" style={{ fontSize: 13 }}>{v ?? '—'}</td>
      </tr>
    );
  };
  return (
    <main>
      <p><a href="/">← Dashboard</a></p>
      <h1>System check</h1>
      {!d && <p className="muted">Checking…</p>}
      {d?.error && <p>Could not reach the server.</p>}
      {d && !d.error && (
        <>
          <p className={d.ok ? '' : 'muted'}>{d.ok ? 'Everything is working. Emails can go out and replies can be read.' : 'Something needs attention: see below.'}</p>
          <div className="card scroll">
            <table>
              <thead><tr><th>Part</th><th>Status</th><th>Detail</th></tr></thead>
              <tbody>
                {row('Database', d.database, 'stores events, guests, emails and replies')}
                {row('Gmail', d.gmail, 'sends invitations and reads guest replies')}
                {row('Gemini', d.gemini, 'reads what guests wrote')}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>Build {String(d.commit).slice(0, 7)} · raw data at <a href="/api/health">/api/health</a></p>
        </>
      )}
    </main>
  );
}
