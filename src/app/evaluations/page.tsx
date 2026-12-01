'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { PageHead } from '../Nav';

const KEY = 'bb-evals-v1';
type Saved = { last: Record<string, any>; history: Record<string, { at: string; pass: boolean; ms: number }[]> };
const load = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) ?? '') as Saved; } catch { return { last: {}, history: {} }; } };

export default function EvaluationsPage() {
  const [cases, setCases] = useState<any[]>([]);
  const [saved, setSaved] = useState<Saved>({ last: {}, history: {} });
  const [running, setRunning] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    setSaved(load());
    fetch('/api/evaluations').then((r) => r.json()).then((j) => setCases(j.cases ?? [])).catch(() => {});
  }, []);

  async function run(id?: string) {
    setRunning(id ?? 'all');
    try {
      const j = await fetch('/api/evaluations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(id ? { id } : {}) }).then((r) => r.json());
      setSaved((prev) => {
        const next: Saved = { last: { ...prev.last }, history: { ...prev.history } };
        for (const r of j.results ?? []) {
          next.last[r.id] = { ...r, at: j.ranAt, commit: j.commit };
          next.history[r.id] = [{ at: j.ranAt, pass: r.pass, ms: r.ms }, ...(next.history[r.id] ?? [])].slice(0, 10);
        }
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
        return next;
      });
      if (id) setSel(id);
    } catch { /* shown as not run */ }
    setRunning(null);
  }

  const ran = cases.filter((c) => saved.last[c.id]);
  const passing = ran.filter((c) => saved.last[c.id].pass).length;
  // A regression: the case passed on its first recorded run (its baseline) and fails now.
  const regress = (id: string) => { const h = saved.history[id] ?? []; return h.length > 1 && h[h.length - 1].pass && !h[0].pass; };
  const shown = cases.filter((c) => !q.trim() || `${c.title} ${c.tags.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()));
  const c = cases.find((x) => x.id === sel) ?? null;
  const r = c ? saved.last[c.id] : null;

  return (
    <main className="fade">
      <PageHead title="Tests" sub="Scripted scenarios run through the same rules engine as the live desk. Define what should happen, run it, see it pass." />
      <div className="msg" style={{ marginTop: 14 }}>
        <b>Sandbox, not production.</b> Each run uses the real engine (invites, reminders, reply rules, seating, report wording) with an in-memory store, a mock mailbox that delivers nothing, a fake clock and the deterministic rule reader. No guest is emailed and nothing is saved to the database.
      </div>
      <div className="grid stats" style={{ marginTop: 16 }}>
        <div className="card tile blue"><div className="n">{cases.length}</div><div className="l">test cases</div></div>
        <div className="card tile brass"><div className="n">{ran.length}</div><div className="l">cases run</div></div>
        <div className="card tile green"><div className="n">{ran.length ? `${passing}/${ran.length}` : '–'}</div><div className="l">passing (latest runs)</div></div>
        <div className="card tile coral"><div className="n">{cases.filter((x) => regress(x.id)).length}</div><div className="l">regressions vs baseline</div></div>
      </div>
      <div className="toolbar">
        <button className="btn" onClick={() => run()} disabled={!!running || !cases.length}>{running === 'all' ? 'Running all…' : '▶ Run all'}</button>
        <input className="search" placeholder="Search cases or tags" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="split">
        <div className="card" style={{ padding: 8 }}>
          {!cases.length && <div className="muted" style={{ padding: 14 }}>Loading cases…</div>}
          {shown.map((x) => {
            const l = saved.last[x.id];
            return (
              <div key={x.id} className={`guest-row ${sel === x.id ? 'on' : ''}`} onClick={() => setSel(x.id)} role="button" tabIndex={0}>
                <span className={`dot ${l ? (l.pass ? 'ok' : 'bad') : ''}`}>{l ? (l.pass ? '✓' : '✕') : '•'}</span>
                <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                  <b>{x.title}</b>
                  <span className="tags">{x.tags.map((t: string) => <span key={t} className="pill grey">{t}</span>)}</span>
                </span>
                <span style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                  <span className={`pill ${l ? (l.pass ? '' : 'bad') : 'grey'}`}>{l ? (l.pass ? 'Pass' : 'Fail') : 'Not run'}{regress(x.id) ? ' · regression' : ''}</span>
                  <button className="chip" onClick={(e) => { e.stopPropagation(); run(x.id); }} disabled={!!running}>{running === x.id ? '…' : 'Run'}</button>
                </span>
              </div>
            );
          })}
        </div>
        <div className="card sticky">
          {!c ? <div className="muted">Pick a case to see its expected behaviour, scenario, checks and run history.</div> : (
            <>
              <h2 style={{ marginTop: 0 }}>{c.title}</h2>
              <div className="kicker">Expected behaviour</div>
              <p style={{ margin: '4px 0 12px' }}>{c.expected}</p>
              <div className="kicker">Scenario</div>
              <ol className="scen">{c.scenario.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol>
              {!r ? <button className="btn" onClick={() => run(c.id)} disabled={!!running}>▶ Run this case</button> : (
                <>
                  <div className="kicker" style={{ marginTop: 12 }}>Checks · {r.pass ? 'all passed' : 'failed'} · {r.ms} ms</div>
                  <ul className="checks">{r.checks.map((k: any, i: number) => <li key={i} className={k.pass ? 'ok' : 'bad'}><span>{k.pass ? '✓' : '✕'}</span>{k.label}{k.got !== undefined && <em> (got: {k.got})</em>}</li>)}</ul>
                  {r.error && <div className="msg bad">{r.error}</div>}
                  <div className="kicker" style={{ marginTop: 12 }}>Emails the engine sent (mock mailbox)</div>
                  <div className="scroll" style={{ maxHeight: 180 }}>
                    <table><tbody>{r.emails.map((e: any, i: number) => <tr key={i}><td className="mono" style={{ fontSize: 12.5 }}>{e.to}</td><td style={{ fontSize: 13 }}>{e.subject}</td></tr>)}</tbody></table>
                  </div>
                  {r.report && <><div className="kicker" style={{ marginTop: 12 }}>Final headcount email</div><pre className="report">{r.report}</pre></>}
                  <div className="kicker" style={{ marginTop: 12 }}>Run history (this browser)</div>
                  <div className="hist-dots">{(saved.history[c.id] ?? []).map((h, i) => <span key={i} className={h.pass ? 'ok' : 'bad'} title={`${new Date(h.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} · ${h.ms} ms`}>{h.pass ? '✓' : '✕'}</span>)}</div>
                  <button className="chip" style={{ marginTop: 12 }} onClick={() => run(c.id)} disabled={!!running}>{running === c.id ? 'Running…' : 'Run again'}</button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
