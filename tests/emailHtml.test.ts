import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startRun, tick } from '@/lib/engine';
import { renderEmailHtml } from '@/lib/emailHtml';
import { EV, G, setup } from './helpers';

describe('designed HTML emails', () => {
  it('every email the desk sends carries an HTML version, and the plain text is unchanged', async () => {
    const { deps, gateway, advance } = setup();
    await startRun(deps, EV({ capacity: 2 }), [G('G001', 'Neha <b>Rao</b>', 'neha@x.com'), G('G002', 'Ravi', 'ravi@x.com'), G('G003', 'Kabir', 'kabir@x.com', true), G('G004', 'Asha', 'asha@x.com')]);
    const t = deps.now().getTime();
    const tag = (id: string) => ({ to: `rsvp+EV-01.${id}@basilbrass.test`, subject: 'Re: [EV-01] Annual Client Dinner: will you join us?' });
    gateway.reply('neha@x.com', 'Yes, will bring my wife. I am vegetarian', new Date(t + 60_000), tag('G001'));
    gateway.reply('ravi@x.com', 'maybe', new Date(t + 60_000), tag('G002'));
    gateway.reply('asha@x.com', 'Yes, bring 2 friends', new Date(t + 120_000), tag('G004'));
    for (let i = 0; i < 50; i++) { advance(1); await tick(deps); }

    const kinds = new Set<string>();
    for (const m of gateway.sent) {
      const s = m as typeof m & { html?: string };
      expect(s.html, s.subject).toBeTruthy();
      expect(s.html).toContain('Basil &amp; Brass Events');
      expect(s.html).not.toContain('<b>Rao</b>'); // names are escaped
      kinds.add(s.subject);
    }
    expect(gateway.sent.some((m) => m.subject === '[EV-01] Final headcount' && m.text.startsWith('G001 | ATTENDING | 2'))).toBe(true);
    expect(gateway.sent.find((m) => m.subject === '[EV-01] Final headcount' && (m as { html?: string }).html?.includes('Total headcount'))).toBeTruthy();
    // Answer buttons open the guest's own RSVP page (Yes goes straight to the next question).
    expect((gateway.sent[0] as { html?: string }).html).toMatch(/\/rsvp\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\?a=yes/);
    expect(gateway.sent[0].text).toContain('/rsvp/');

    if (process.env.EMAIL_PREVIEW_DIR) {
      mkdirSync(process.env.EMAIL_PREVIEW_DIR, { recursive: true });
      const seen = new Set<string>();
      for (const m of gateway.sent as (typeof gateway.sent[number] & { html?: string })[]) {
        const label = /Reminder \d of 2|Invitation|One quick question|Reply received|Not counted yet|You’re confirmed|Waitlist|Final headcount|VIP escalation/.exec(m.html ?? '')?.[0] ?? m.subject;
        if (seen.has(label)) continue;
        seen.add(label);
        writeFileSync(`${process.env.EMAIL_PREVIEW_DIR}/${label.replace(/\W+/g, '_')}.html`, m.html ?? '');
      }
      writeFileSync(`${process.env.EMAIL_PREVIEW_DIR}/Guest_list_problem.html`, renderEmailHtml({ kind: 'REJECTION', subject: '[EV-01] Guest list problem', text: '', problems: ['Guest G003 (row 4): email is missing.', 'venue_capacity must be a whole number above 0 (found "forty").'] })!);
    }
  });
});
