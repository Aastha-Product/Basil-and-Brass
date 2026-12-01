'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { PageHead, useOverview } from '../Nav';
import { fmtIST, timeIST } from '../ui';

export default function WaitlistPage() {
  const { d, err } = useOverview();
  const [pick, setPick] = useState<string | null>(null);
  if (!d) return <main className="fade"><PageHead title="Waitlist" sub={err ? 'Could not load. Retrying…' : 'Loading…'} /></main>;

  const runs: any[] = d.runs.filter((r: any) => r.status !== 'SUPERSEDED');
  const withQueue = runs.filter((r) => r.queue.length > 0);
  const run = runs.find((r) => r.runId === pick) ?? withQueue.find((r) => r.status === 'RUNNING') ?? withQueue[0] ?? runs[0];
  const totalWait = runs.reduce((n, r) => n + r.queue.filter((q: any) => q.status === 'WAITLISTED').length, 0);

  return (
    <main className="fade">
      <PageHead title="Waitlist" sub={`Who gets a seat, who waits, and why · ${totalWait} waitlisted across events`} />
      <div className="card" style={{ marginTop: 16 }}>
        <div className="kicker">How seats are given</div>
        <div className="rules">
          <span><b>1</b> VIPs first</span><span><b>2</b> then by time of a clear “yes”</span><span><b>3</b> a party (guest + plus-ones) is seated whole or waits whole</span><span><b>4</b> a later, smaller party may fill seats that are left</span><span><b>5</b> never over capacity</span>
        </div>
      </div>

      {!run ? <div className="card muted" style={{ marginTop: 16 }}>No events yet.</div> : (
        <>
          <div className="toolbar">
            <div className="chips">
              {runs.slice(0, 12).map((r) => (
                <button key={r.runId} className={`chip ${r.runId === run.runId ? 'on' : ''}`} onClick={() => setPick(r.runId)}>
                  {r.status === 'RUNNING' ? '● ' : ''}{r.eventId} · {timeIST(r.createdAt)} {r.queue.filter((q: any) => q.status === 'WAITLISTED').length ? `(${r.queue.filter((q: any) => q.status === 'WAITLISTED').length} waiting)` : ''}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const seated = run.queue.filter((q: any) => q.status === 'ATTENDING').reduce((n: number, q: any) => n + q.party, 0);
            const left = Math.max(0, run.capacity - seated);
            const waiting = run.queue.filter((q: any) => q.status === 'WAITLISTED');
            const next = waiting[0];
            return (
              <>
                <div className="card glow">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div className="kicker" style={{ color: run.status === 'RUNNING' ? 'var(--brass)' : 'var(--green)' }}>{run.status === 'RUNNING' ? `Live projection: if RSVPs closed now · closes ${fmtIST(run.closesAt)}` : `Final seating · closed ${fmtIST(run.finalSentAt)}`}</div>
                      <h2 style={{ margin: '6px 0 2px' }}><span className="pill id">{run.eventId}</span> {run.name}</h2>
                    </div>
                    <a className="btn ghost" href={`/events/${run.runId}`}>Open event</a>
                  </div>
                  <div className="next-stats" style={{ marginTop: 12 }}>
                    <div className="mini"><b>{seated}/{run.capacity}</b><span>seats taken</span></div>
                    <div className="mini"><b>{left}</b><span>seats free</span></div>
                    <div className="mini"><b>{waiting.length}</b><span>parties waiting</span></div>
                    <div className="mini"><b>{waiting.reduce((n: number, q: any) => n + q.party, 0)}</b><span>people waiting</span></div>
                  </div>
                  <div className="seatbar" style={{ marginTop: 14 }}>
                    {run.queue.filter((q: any) => q.status === 'ATTENDING').map((q: any) => <i key={q.guestId} title={`${q.name} (${q.party})`} style={{ flex: q.party, background: q.vip ? 'var(--brass)' : 'var(--green)' }} />)}
                    {left > 0 && <i style={{ flex: left, background: 'var(--track)' }} title={`${left} free`} />}
                  </div>
                  <p className="muted" style={{ fontSize: 13.5, margin: '10px 0 0' }}>
                    {next ? `Next in line: ${next.name} (party of ${next.party}). ${next.party > left ? `Needs ${next.party} seats, ${left} free, so the party waits whole.` : 'Fits the free seats.'}` : run.queue.length ? 'Nobody is waiting: every clear yes has a seat.' : 'No clear yes yet.'}
                    {run.status !== 'RUNNING' && waiting.length > 0 && ' Each waitlisted guest was emailed “You’re on the waitlist”.'}
                  </p>
                </div>

                <div className="card" style={{ marginTop: 16 }}>
                  <h2 style={{ marginTop: 0 }}>Seating queue</h2>
                  {run.queue.length === 0 ? <div className="muted">Nobody has said a clear yes yet.</div> : (
                    <div className="scroll">
                      <table>
                        <thead><tr><th>#</th><th>Guest</th><th>Party</th><th>Clear yes at</th><th>Why this place</th><th>Result</th><th>Seats used</th></tr></thead>
                        <tbody>
                          {run.queue.map((q: any) => (
                            <tr key={q.guestId}>
                              <td className="mono">{q.rank}</td>
                              <td><b>{q.name}</b> <span className="mono muted" style={{ fontSize: 12 }}>{q.guestId}</span>{q.vip && <> <span className="pill warn">♛ VIP</span></>}</td>
                              <td>{q.party}</td>
                              <td>{timeIST(q.decidedAt)}</td>
                              <td className="muted" style={{ fontSize: 13 }}>{q.vip ? 'VIP: seated before other guests' : 'Order of clear yes'}</td>
                              <td><span className={`pill ${q.status === 'ATTENDING' ? '' : 'blue'}`}>{q.status === 'ATTENDING' ? (run.status === 'RUNNING' ? 'would be seated' : 'seated') : (run.status === 'RUNNING' ? 'would wait' : 'waitlisted')}</span></td>
                              <td className="mono">{q.status === 'ATTENDING' ? `${q.seatsUsedAfter}/${run.capacity}` : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </>
      )}
    </main>
  );
}
