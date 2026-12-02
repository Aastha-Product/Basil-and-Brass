'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { fmtIST } from '../../ui';

/** Every email the desk sent and every message it received for this event, with a Gmail cross-check. */
export default function EmailRecord({ runId, eventId, tick }: { runId: string; eventId: string; tick: number }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [check, setCheck] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/events/${runId}/emails`, { cache: 'no-store' }).then((r) => r.json()).then((j) => j.rows && setRows(j.rows)).catch(() => {});
  }, [runId, tick]);

  async function verify() {
    setBusy(true);
    try { const j = await fetch(`/api/events/${runId}/emails?verify=1`, { cache: 'no-store' }).then((r) => r.json()); setCheck(j.verify ?? { error: 'Gmail is not connected here.' }); if (j.rows) setRows(j.rows); } catch { setCheck({ error: 'Could not reach the server.' }); }
    setBusy(false);
  }

  const sent = rows?.filter((r) => r.direction === 'sent') ?? [];
  const received = rows?.filter((r) => r.direction === 'received') ?? [];
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>Email record</h2>
          <div className="muted" style={{ fontSize: 13.5 }}>Every email the desk sent and every reply it received, in order · {sent.length} sent · {received.length} received</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="chip" onClick={verify} disabled={busy}>{busy ? 'Checking Gmail…' : '✓ Check with Gmail'}</button>
          <a className="chip" href={`/api/events/${runId}/emails?format=csv`} download={`${eventId}-email-record.csv`}>⬇ Download CSV</a>
        </div>
      </div>
      {check && (
        <div className={`msg ${check.error || check.missing?.length ? 'bad' : 'ok'}`} style={{ marginTop: 12 }}>
          {check.error ? check.error : <>
            <b>{check.foundInGmail} of {check.checked}</b> recorded messages found in the desk's Gmail mailbox{check.missing?.length ? `; ${check.missing.length} missing` : ' (sent ones carry the SENT label)'}.
            {' '}{check.sentWithGmailId} of {check.sentRecorded} sent emails have a Gmail message ID · {check.receivedRecorded} received message{check.receivedRecorded === 1 ? '' : 's'} recorded (answers from the RSVP page have no Gmail ID).
          </>}
        </div>
      )}
      <div className="list" style={{ marginTop: 10, fontSize: 14 }}>
        {!rows && <div className="row muted">Loading…</div>}
        {rows?.length === 0 && <div className="row muted">Nothing yet.</div>}
        {rows?.map((r, i) => (
          <div key={i} className="row" style={{ cursor: 'pointer' }} onClick={() => setOpen(open === i ? null : i)}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <span className="muted" style={{ width: 118, flex: 'none', fontSize: 13 }}>{fmtIST(r.at)}</span>
              <span className={`pill ${r.direction === 'sent' ? 'blue' : r.kind === 'Bounce notice' ? 'bad' : ''}`}>{r.direction === 'sent' ? '↗ sent' : '↙ received'}</span>
              <b>{r.kind}</b>
              <span className="muted">{r.direction === 'sent' ? 'to' : 'from'} {r.name}{r.guestId ? ` (${r.guestId})` : ''}</span>
              <span className="muted" style={{ marginLeft: 'auto', fontSize: 12.5 }}>{r.status} · {r.via}{r.providerId ? ' · Gmail ID ✓' : ''} {open === i ? '▴' : '▾'}</span>
            </div>
            {open === i && <div className="bubble" style={{ marginTop: 8, whiteSpace: 'pre-wrap', fontSize: 13.5 }}><div className="muted" style={{ fontSize: 12.5, marginBottom: 6 }}>{r.address} · {r.subject}</div>{r.text}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
