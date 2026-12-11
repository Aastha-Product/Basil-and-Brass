import { describe, expect, it } from 'vitest';
import { failedRecipients, processRun, receiveEmail, startRun } from '@/lib/engine';
import { EV, G, setup } from './helpers';

// Gmail's "Address not found" notice as read over IMAP: it quotes the original email, whose sender is the desk.
const gmailBounce = (failed: string, desk: string) => `** Address not found **

Your message wasn't delivered to ${failed} because the domain couldn't be found.

The response was:
DNS Error: DNS type 'mx' lookup of no-such-domain.example responded with code NXDOMAIN

----- Original message -----
From: Basil & Brass Events <${desk}>
To: ${failed}
Subject: [EV-01] Annual Client Dinner: will you join us?`;

describe('bounce notices', () => {
  it('reads the failed address from Gmail and DSN wording', () => {
    expect(failedRecipients(gmailBounce('bad@nowhere.test', 'rsvp@basilbrass.test').toLowerCase())).toEqual(['bad@nowhere.test']);
    expect(failedRecipients('final-recipient: rfc822; x@y.com\naction: failed')).toEqual(['x@y.com']);
    expect(failedRecipients('x-failed-recipients: z@q.org')).toEqual(['z@q.org']);
  });

  it('blames the guest whose address failed, not a guest who uses the desk address (the host testing as a guest)', async () => {
    const { deps, gateway } = setup();
    const desk = gateway.address(); // rsvp@basilbrass.test
    const run = await startRun(deps, EV(), [G('G001', 'Host As Guest', desk), G('G002', 'Bounce Check', 'bounce@no-such-domain.test')]);
    await receiveEmail(deps, { providerId: 'b1', from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', to: desk, subject: 'Delivery Status Notification (Failure)', body: gmailBounce('bounce@no-such-domain.test', desk), receivedAt: deps.now() });
    const bounce = (await deps.store.listInbound(run.runId)).find((i) => i.providerId === 'b1')!;
    expect(bounce.guestId).toBe('G002');
    await processRun(deps, run.runId);
    const guests = await deps.store.listGuests(run.runId);
    expect(guests.find((g) => g.guestId === 'G001')!.answer).toBe('NONE'); // not marked bad, still gets confirmations
  });
});
