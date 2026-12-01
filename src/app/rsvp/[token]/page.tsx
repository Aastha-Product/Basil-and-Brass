'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';

type Step = 'answer' | 'party' | 'diet' | 'review' | 'done';
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export default function RsvpPage({ params, searchParams }: { params: { token: string }; searchParams: { a?: string } }) {
  const t = params.token;
  const [info, setInfo] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('answer');
  const [attending, setAttending] = useState<boolean | null>(null);
  const [plus, setPlus] = useState(0);
  const [diet, setDiet] = useState<Record<string, number>>({});
  const [other, setOther] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/rsvp?t=${encodeURIComponent(t)}`, { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (!j.ok) { setErr(j.error ?? 'This link is not valid.'); return; }
      setInfo(j);
      if (j.guest.answer === 'YES') { setPlus(j.guest.plusOnes); const m: Record<string, number> = {}; for (const x of j.guest.dietary) m[x] = (m[x] ?? 0) + 1; setDiet(m); }
      // The email button already answered step 1: go straight to the next question.
      if (searchParams.a === 'yes') { setAttending(true); setStep('party'); }
      if (searchParams.a === 'no') { setAttending(false); setStep('review'); }
    }).catch(() => setErr('Could not load your invitation. Please try again.'));
  }, [t, searchParams.a]);

  async function submit() {
    setBusy(true);
    const dietary = [...Object.entries(diet).filter(([, n]) => n > 0).map(([k, n]) => ({ k, n })), ...(other.trim() ? [{ k: other.trim(), n: 1 }] : [])];
    try {
      const r = await fetch('/api/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t, attending, plusOnes: plus, dietary, note }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? 'Could not save your answer.'); setBusy(false); return; }
      setResult(j); setStep('done');
    } catch { setErr('Could not reach us. Please try again.'); }
    setBusy(false);
  }

  const size = 1 + plus;
  const toggle = (k: string) => setDiet((d) => ({ ...d, [k]: d[k] ? 0 : 1 }));
  const setN = (k: string, n: number) => setDiet((d) => ({ ...d, [k]: Math.max(0, Math.min(size, n)) }));
  const chosen = Object.entries(diet).filter(([, n]) => n > 0);
  const order: Step[] = attending === false ? ['answer', 'review'] : ['answer', 'party', 'diet', 'review'];
  const idx = order.indexOf(step);

  if (err && !info) return <div className="rsvp-wrap"><div className="rsvp-card"><div className="rsvp-kicker">Basil &amp; Brass Events</div><h1>Link not valid</h1><p className="muted">{err} You can always just reply to the invitation email in your own words.</p></div></div>;
  if (!info) return <div className="rsvp-wrap"><div className="rsvp-card"><div className="skel" style={{ height: 160 }} /></div></div>;

  return (
    <div className="rsvp-wrap">
      <div className="rsvp-brand">BASIL &amp; BRASS</div>
      <div className="rsvp-card">
        <div className="rsvp-kicker">Basil &amp; Brass Events · RSVP · {info.eventId}</div>
        <h1 className="rsvp-title">{info.eventName}</h1>
        {info.open && step !== 'done' && <div className="rsvp-close">Replies close <b>{fmt(info.closesAt)}</b> IST</div>}

        {!info.open && step !== 'done' ? (
          <div className="rsvp-note">{info.reason} {info.guest.finalStatus ? `Your status: ${String(info.guest.finalStatus).toLowerCase().replace('_', ' ')}.` : ''}</div>
        ) : (
          <>
            {step !== 'done' && <div className="rsvp-dots">{order.map((s, i) => <i key={s} className={i <= idx ? 'on' : ''} />)}</div>}

            {step === 'answer' && (
              <>
                <p className="rsvp-hi">Dear {info.guest.firstName},</p>
                {info.guest.answer !== 'NONE' && <div className="rsvp-note">We already have an answer from you ({info.guest.answer === 'YES' ? `coming, ${info.guest.plusOnes + 1} seat${info.guest.plusOnes ? 's' : ''}` : info.guest.answer === 'NO' ? 'not coming' : 'not sure'}). You can change it here until replies close.</div>}
                <h2 className="rsvp-q">Will you be joining us?</h2>
                <div className="rsvp-two">
                  <button className={`rsvp-opt ${attending === true ? 'sel' : ''}`} onClick={() => { setAttending(true); setStep('party'); }}>✓ Yes, I’ll be there</button>
                  <button className={`rsvp-opt ${attending === false ? 'sel no' : ''}`} onClick={() => { setAttending(false); setStep('review'); }}>Sorry, I can’t make it</button>
                </div>
              </>
            )}

            {step === 'party' && (
              <>
                <h2 className="rsvp-q">Is anyone coming with you?</h2>
                <p className="muted">We already have you down, so count only the extra guests.</p>
                <div className="rsvp-count">
                  <button onClick={() => setPlus((p) => Math.max(0, p - 1))} aria-label="Fewer">−</button>
                  <div><b>{plus}</b><span>{plus === 0 ? 'just me' : `extra guest${plus > 1 ? 's' : ''}`}</span></div>
                  <button onClick={() => setPlus((p) => Math.min(10, p + 1))} aria-label="More">+</button>
                </div>
                <div className="rsvp-quick">{[0, 1, 2, 3].map((n) => <button key={n} className={`rsvp-chip ${plus === n ? 'sel' : ''}`} onClick={() => setPlus(n)}>{n === 0 ? 'Just me' : `+${n}`}</button>)}</div>
                <p className="muted" style={{ textAlign: 'center' }}>Your party: <b>{size} {size === 1 ? 'person' : 'people'}</b></p>
                <div className="rsvp-nav"><button className="rsvp-back" onClick={() => setStep('answer')}>← Back</button><button className="rsvp-next" onClick={() => { setDiet((d) => Object.fromEntries(Object.entries(d).map(([k, n]) => [k, Math.min(n, size)]))); setStep('diet'); }}>Next →</button></div>
              </>
            )}

            {step === 'diet' && (
              <>
                <h2 className="rsvp-q">Any dietary requirements?</h2>
                <p className="muted">Tap all that apply for anyone in your party{size > 1 ? ', then set how many people' : ''}. Skip if none.</p>
                <div className="rsvp-chips">
                  {info.diets.map((k: string) => <button key={k} className={`rsvp-chip ${diet[k] ? 'sel' : ''}`} onClick={() => toggle(k)}>{diet[k] ? '✓ ' : ''}{k}</button>)}
                </div>
                {size > 1 && chosen.length > 0 && (
                  <div className="rsvp-per">
                    {chosen.map(([k, n]) => (
                      <div key={k}><span>{k}</span><div className="rsvp-mini"><button onClick={() => setN(k, n - 1)}>−</button><b>{n}</b><button onClick={() => setN(k, n + 1)}>+</button></div><em>of {size}</em></div>
                    ))}
                  </div>
                )}
                <label className="rsvp-label">Anything else?<input value={other} onChange={(e) => setOther(e.target.value)} placeholder="e.g. no onion or garlic" maxLength={40} /></label>
                <div className="rsvp-nav"><button className="rsvp-back" onClick={() => setStep('party')}>← Back</button><button className="rsvp-next" onClick={() => setStep('review')}>Next →</button></div>
              </>
            )}

            {step === 'review' && (
              <>
                <h2 className="rsvp-q">{attending ? 'Check your answer' : 'Sorry you can’t make it'}</h2>
                <table className="rsvp-sum"><tbody>
                  <tr><td>Coming</td><td>{attending ? 'Yes' : 'No'}</td></tr>
                  {attending && <tr><td>Party</td><td>{size === 1 ? 'Just you (1 seat)' : `You + ${plus} (${size} seats)`}</td></tr>}
                  {attending && <tr><td>Dietary</td><td>{chosen.length || other.trim() ? [...chosen.map(([k, n]) => (size > 1 ? `${k} × ${n}` : k)), ...(other.trim() ? [other.trim()] : [])].join(', ') : 'None'}</td></tr>}
                </tbody></table>
                <label className="rsvp-label">A note for the host (optional)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={attending ? 'Anything we should know?' : 'Optional message'} /></label>
                {attending && <p className="muted" style={{ fontSize: 13.5 }}>Seats are confirmed when replies close: VIPs first, then in the order guests said yes.</p>}
                {err && <div className="rsvp-note bad">{err}</div>}
                <div className="rsvp-nav"><button className="rsvp-back" onClick={() => setStep(attending ? 'diet' : 'answer')}>← Back</button><button className="rsvp-next" onClick={submit} disabled={busy}>{busy ? 'Sending…' : attending ? 'Confirm my RSVP' : 'Send my answer'}</button></div>
              </>
            )}

            {step === 'done' && result && (
              <div style={{ textAlign: 'center' }}>
                <div className="rsvp-tick">{attending ? '✓' : '♡'}</div>
                <h2 className="rsvp-q">{attending ? `Thank you, ${info.guest.firstName}!` : 'Thank you for letting us know'}</h2>
                <p>{attending ? <>Noted: <b>{1 + result.saved.plusOnes} seat{result.saved.plusOnes ? 's' : ''}</b>{result.saved.dietary.length ? `, ${result.saved.dietary.join(', ')}` : ''}. We’ll confirm your seat when replies close.</> : 'We have noted that you won’t be attending. We won’t send you any more reminders.'}</p>
                <p className="muted">A confirmation email is on its way to you. You can come back to this page to change your answer until replies close.</p>
                <button className="rsvp-back" onClick={() => { setStep('answer'); setResult(null); setInfo((i: any) => ({ ...i, guest: { ...i.guest, answer: attending ? 'YES' : 'NO', plusOnes: plus } })); }}>Change my answer</button>
              </div>
            )}
          </>
        )}
        <div className="rsvp-foot">With warm regards,<br /><b>Basil &amp; Brass Events</b></div>
      </div>
      <p className="rsvp-small">Prefer email? Just reply to the invitation in your own words.</p>
    </div>
  );
}
