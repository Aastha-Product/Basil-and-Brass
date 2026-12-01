import { describe, expect, it } from 'vitest';
import { processRun, startRun, tick } from '@/lib/engine';
import { readRsvpToken, rsvpToken } from '@/lib/rsvpToken';
import type { ReplyParse } from '@/lib/types';
import { EV, G, setup } from './helpers';

describe('RSVP page', () => {
  it('signs a link for one guest and rejects any tampering', () => {
    const t = rsvpToken('run-1', 'G001');
    expect(readRsvpToken(t)).toEqual({ runId: 'run-1', guestId: 'G001' });
    const [payload, sig] = t.split('.');
    const other = Buffer.from('run-1.G002').toString('base64url');
    expect(readRsvpToken(`${other}.${sig}`)).toBeNull(); // cannot answer for another guest
    expect(readRsvpToken(`${payload}.x${sig.slice(1)}`)).toBeNull();
    expect(readRsvpToken('nonsense')).toBeNull();
  });

  it('an answer from the page is counted exactly (party size, dietary per person) and gets a threaded reply', async () => {
    const { deps, gateway, store, advance } = setup();
    const run = await startRun(deps, EV({ capacity: 10 }), [G('G001', 'Neha', 'neha@x.com'), G('G002', 'Ravi', 'ravi@x.com')]);
    const add = async (guestId: string, parsed: ReplyParse, body: string) => {
      await store.addInbound({ id: crypto.randomUUID(), runId: run.runId, guestId, providerId: `form-${crypto.randomUUID()}`, from: `${guestId}@x`, to: 'rsvp-page', subject: 'RSVP page', body, receivedAt: deps.now(), processed: false, note: null, parsed });
      await processRun(deps, run.runId);
    };
    advance(1);
    await add('G001', { intent: 'attending', plusOnes: 2, plusOnesVague: false, dietary: ['Vegetarian', 'Vegetarian', 'Jain'], confidence: 1, reader: 'form' }, "Yes, I'll be there. Bringing 2 guests.");
    await add('G002', { intent: 'declining', plusOnes: 0, plusOnesVague: false, dietary: [], confidence: 1, reader: 'form' }, "Sorry, I can't make it.");

    const neha = gateway.sent.filter((s) => s.to === 'neha@x.com');
    expect(neha[1].text).toContain('Thanks Neha! Noted: 3 seats');
    expect(neha[1].threadWith).toBe(neha[0].providerId); // threaded under the invitation
    const ravi = gateway.sent.filter((s) => s.to === 'ravi@x.com');
    expect(ravi).toHaveLength(2);
    expect(ravi[1].text).toContain('we have noted that you will not be attending');

    for (let i = 0; i < 50; i++) { advance(1); await tick(deps); }
    const final = gateway.sent.find((s) => s.subject === '[EV-01] Final headcount')!.text;
    expect(final).toContain('G001 | ATTENDING | 3');
    expect(final).toContain('G002 | DECLINED | 0');
    expect(final).toContain('Vegetarian: 2');
    expect(final).toContain('Jain: 1');
    expect(gateway.sent.filter((s) => s.to === 'ravi@x.com')).toHaveLength(2); // no reminders after declining
  });
});
