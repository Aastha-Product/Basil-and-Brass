'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { PageHead, useOverview } from '../Nav';
import { fmtIST } from '../ui';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

/** What the desk decided, in plain words, from the note it stored with the reply. */
function outcome(m: any): { label: string; tone: string } {
  const n = String(m.note ?? '').toLowerCase();
  if (m.bounce) return { label: 'Bounced', tone: 'bad' };
  if (n.includes('after the window') || n.includes('before close')) return { label: 'Late: not counted', tone: 'grey' };
  if (n.includes('opt')) return { label: 'Opted out', tone: 'bad' };
  if (n.includes('unclear') || n.includes('clarif') || n.includes('vague')) return { label: n.includes('not attending') || n.includes('still') ? 'Still unclear: not counted' : 'Unclear: asked once', tone: 'blue' };
  if (n.includes('declin') || m.parsed?.intent === 'declining') return { label: 'Declined', tone: 'bad' };
  if (m.parsed?.intent === 'attending' || n.includes('attending') || n.includes('yes')) return { label: 'Attending', tone: '' };
  if (!m.processed) return { label: 'Waiting to be read', tone: 'warn' };
  return { label: m.note ? String(m.note).slice(0, 40) : 'Read', tone: 'grey' };
}

const FILTERS = [
  { k: 'all', label: 'All', test: (_: any) => true },
  { k: 'yes', label: 'Attending', test: (m: any) => outcome(m).label === 'Attending' },
  { k: 'no', label: 'Declined / opted out', test: (m: any) => ['Declined', 'Opted out'].includes(outcome(m).label) },
  { k: 'unclear', label: 'Unclear', test: (m: any) => outcome(m).tone === 'blue' },
  { k: 'late', label: 'Late', test: (m: any) => outcome(m).label.startsWith('Late') },
  { k: 'bounce', label: 'Bounced', test: (m: any) => m.bounce },
  { k: 'rules', label: 'Read by backup rules', test: (m: any) => m.parsed?.reader === 'rules' },
];

export default function InboxPage() {
  const { d, err } = useOverview();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const all = useMemo(() => (d ? d.runs.flatMap((r: any) => r.inbox.map((m: any) => ({ ...m, runId: r.runId, eventId: r.eventId, eventName: r.name, runStatus: r.status }))) : [])
    .sort((a: any, b: any) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()), [d]);
  if (!d) return <main className="fade"><PageHead title="RSVP Inbox" sub={err ? 'Could not load the inbox. Retrying…' : 'Loading…'} /></main>;

  const fl = FILTERS.find((x) => x.k === f)!;
  const shown = all.filter(fl.test).filter((m: any) => !q.trim() || `${m.name} ${m.from} ${m.words} ${m.eventId}`.toLowerCase().includes(q.trim().toLowerCase()));
  const m = all.find((x: any) => x.id === sel) ?? shown[0] ?? null;
  const gem = all.filter((x: any) => x.parsed?.reader === 'gemini').length;
  const rules = all.filter((x: any) => x.parsed?.reader === 'rules').length;

  return (
    <main className="fade">
      <PageHead title="RSVP Inbox" sub={`Every guest reply, in their own words, and exactly how the desk read it · ${all.length} replies`} />
      <div className="grid stats" style={{ marginTop: 16 }}>
        <div className="card tile green"><div className="n">{all.filter((x: any) => outcome(x).label === 'Attending').length}</div><div className="l">read as attending</div></div>
        <div className="card tile blue"><div className="n">{all.filter((x: any) => outcome(x).tone === 'blue').length}</div><div className="l">unclear, asked once</div></div>
        <div className="card tile brass"><div className="n">{gem}</div><div className="l">read by Gemini</div></div>
        <div className="card tile coral"><div className="n">{rules}</div><div className="l">read by the backup rule reader</div></div>
      </div>
      <div className="toolbar">
        <div className="chips">{FILTERS.map((x) => <button key={x.k} className={`chip ${f === x.k ? 'on' : ''}`} onClick={() => setF(x.k)}>{x.label} {all.filter(x.test).length}</button>)}</div>
        <input className="search" placeholder="Search name, email or words" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="split">
        <div className="card" style={{ padding: 8 }}>
          {shown.length === 0 && <div className="muted" style={{ padding: 14 }}>No replies here yet. Guest replies appear as soon as the desk reads the inbox (every 30 s).</div>}
          {shown.map((x: any) => {
            const o = outcome(x);
            return (
              <button key={x.id} className={`guest-row ${m?.id === x.id ? 'on' : ''}`} onClick={() => setSel(x.id)}>
                <span className="avatar">{initials(x.name)}</span>
                <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                  <b>{x.name}</b> <span className="mono" style={{ color: 'var(--brass)', fontSize: 12 }}>{x.guestId}</span> <span className="muted" style={{ fontSize: 12 }}>· {x.eventId}</span>
                  <span className="muted ellip">{x.bounce ? `Delivery failure: ${x.from.includes('mailer') || x.from.includes('postmaster') ? 'address not found' : 'could not deliver'}` : `“${x.words || '(empty)'}”`}</span>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <span className={`pill ${o.tone}`}>{o.label}</span>
                  <span className="muted" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>{fmtIST(x.receivedAt)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="card sticky">
          {!m ? <div className="muted">Select a reply to see how it was read.</div> : (
            <>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span className="avatar lg">{initials(m.name)}</span>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ margin: 0 }}>{m.name} {m.vip && <span className="pill warn">♛ VIP</span>}</h2>
                  <div className="muted ellip">{m.from} · {fmtIST(m.receivedAt)}</div>
                </div>
              </div>
              <div className="kicker" style={{ marginTop: 16 }}>Their words</div>
              <div className="bubble guest quote" style={{ margin: '6px 0 14px', maxHeight: 160, overflow: 'auto' }}>“{m.words || '(empty reply)'}”</div>

              <div className="kicker">How the desk read it</div>
              {m.parsed ? (
                <div className="readout">
                  <div><span>Intent</span><b>{m.parsed.intent}</b></div>
                  <div><span>Plus-ones</span><b>{m.parsed.vague ? 'vague' : m.parsed.plusOnes ?? 0}</b></div>
                  <div><span>Dietary</span><b>{m.parsed.dietary?.length ? m.parsed.dietary.join(', ') : 'none'}</b></div>
                  <div><span>Reader</span><b>{m.parsed.reader === 'gemini' ? 'Gemini' : m.parsed.reader === 'rules' ? 'Backup rule reader' : 'Gemini (or rules)'}</b></div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span>Confidence {Math.round((m.parsed.confidence ?? 0) * 100)}% {(m.parsed.confidence ?? 0) < 0.6 ? '· below 60%, so treated as unclear' : ''}</span>
                    <div className="bar thin" style={{ marginTop: 6 }}><i style={{ width: `${Math.round((m.parsed.confidence ?? 0) * 100)}%`, background: (m.parsed.confidence ?? 0) < 0.6 ? 'var(--coral)' : 'var(--green)' }} /></div>
                  </div>
                </div>
              ) : <div className="muted" style={{ margin: '6px 0 12px', fontSize: 14 }}>{m.bounce ? 'A delivery failure notice, not an RSVP: never read as a reply.' : String(m.note ?? '').toLowerCase().includes('opt') ? 'Opt-out words matched by a fixed rule (no AI needed): declined, never emailed again.' : 'Not read by the AI.'}</div>}
              <div className="muted" style={{ fontSize: 13.5, margin: '10px 0 14px' }}><b style={{ color: 'var(--ink)' }}>Decision:</b> <span className={`pill ${outcome(m).tone}`}>{outcome(m).label}</span> {m.note && <span>· {m.note}</span>}</div>

              <div className="kicker">The desk replied</div>
              {m.ourReply ? <div className="bubble desk" style={{ marginTop: 6, fontSize: 14, whiteSpace: 'pre-wrap' }}><div className="desk-tag"><span className="avatar sm">B</span>{m.ourReply.kind} · {m.ourReply.status}</div>{m.ourReply.text}</div>
                : <div className="muted" style={{ fontSize: 14, marginTop: 6 }}>No reply for this message{m.bounce ? ' (bounces are never answered)' : ''}.</div>}
              <p style={{ margin: '14px 0 0' }}><a href={`/events/${m.runId}`}>Open {m.eventId} →</a></p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
