import type { GuestRow, OutKind, RunRow } from './types';
import { istTime } from './emails';
import { appUrl, rsvpUrl } from './rsvpToken';

/**
 * Designed HTML versions of the desk's emails. Every email is still sent with its plain-text part
 * (the exact wording the tests and the host report rely on); this is the version mail apps show.
 * Email-safe: tables, inline styles, no scripts, no web fonts required.
 */

const C = {
  page: '#EEF1F7', card: '#FFFFFF', navy: '#14254A', ink: '#1C2333', muted: '#5B6577', line: '#E3E7EF',
  brass: '#B08A3E', brassSoft: '#F7F0E1', blue: '#2F6FD6', blueSoft: '#EAF1FC', green: '#1F7A4D', greenSoft: '#E7F5EE', red: '#B4442E', redSoft: '#FBECE8',
};
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DIETS = ['Vegetarian', 'Vegan', 'Jain', 'Eggetarian', 'Gluten-free', 'Dairy-free', 'Nut allergy', 'Halal'];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const first = (name: string) => (name || '').trim().split(/\s+/)[0] || 'there';
const p = (html: string, extra = '') => `<p style="margin:0 0 16px;font:16px/1.65 ${SANS};color:${C.ink};${extra}">${html}</p>`;

function details(rows: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:4px 0 24px">${rows
    .map(([k, v]) => `<tr><td style="padding:12px 0;border-top:1px solid ${C.line};font:600 11.5px/1.4 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${C.muted};width:38%;vertical-align:top">${esc(k)}</td><td style="padding:12px 0;border-top:1px solid ${C.line};font:600 16px/1.4 ${SANS};color:${C.ink}">${v}</td></tr>`)
    .join('')}<tr><td colspan="2" style="border-top:1px solid ${C.line};font-size:0;line-height:0">&nbsp;</td></tr></table>`;
}

/** Two answer buttons. They open the guest's own RSVP page, which then asks the next questions. */
function answerButtons(run: RunRow, g: GuestRow | undefined) {
  if (!g || run.runId === 'preview-no-links') return '';
  const btn = (href: string, label: string, solid: boolean) =>
    `<td style="padding:0 6px 0 0" width="50%"><a href="${esc(href)}" style="display:block;text-align:center;padding:15px 10px;border-radius:999px;font:700 15px/1.2 ${SANS};text-decoration:none;${solid ? `background:${C.navy};color:#fff;border:2px solid ${C.navy}` : `background:#fff;color:${C.navy};border:2px solid ${C.line}`}">${label}</a></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px"><tr>${btn(rsvpUrl(run.runId, g.guestId, 'yes'), 'Yes, I&#8217;ll be there', true)}${btn(rsvpUrl(run.runId, g.guestId, 'no'), 'Sorry, I can&#8217;t make it', false)}</tr></table>
  <p style="margin:0 0 22px;font:13.5px/1.5 ${SANS};color:${C.muted};text-align:center">Tap an answer and we will ask the rest in two quick steps. Or simply reply to this email in your own words.</p>`;
}

function alsoTellUs(run: RunRow, g: GuestRow | undefined, plusLine = 'We already have you down, so count only the extra guests.') {
  const href = g ? esc(rsvpUrl(run.runId, g.guestId, 'yes')) : '';
  const chip = (d: string) => `display:inline-block;margin:0 6px 8px 0;padding:6px 12px;border:1px solid #CFDDF5;border-radius:999px;background:#fff;font:14px/1.2 ${SANS};color:${C.navy};text-decoration:none`;
  const chips = DIETS.map((d) => (href ? `<a href="${href}" style="${chip(d)}">${d}</a>` : `<span style="${chip(d)}">${d}</span>`)).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr><td style="background:${C.blueSoft};border-radius:16px;padding:20px 22px">
    <div style="font:700 11.5px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:${C.blue};margin-bottom:10px">Coming? Also tell us</div>
    ${p(`<b>Is anyone coming with you?</b> If so, how many? ${plusLine}`, 'margin-bottom:12px')}
    ${p('<b>Any dietary requirements</b> for anyone in your party?', 'margin-bottom:10px')}
    <div>${chips}<span style="display:inline-block;margin:0 6px 8px 0;padding:6px 12px;border:1px dashed #CFDDF5;border-radius:999px;font:14px/1.2 ${SANS};color:${C.muted}">Anything else</span></div>
    ${href ? `<a href="${href}" style="display:inline-block;margin-top:6px;font:700 14px/1.4 ${SANS};color:${C.blue};text-decoration:none">Choose these on your RSVP page &rarr;</a>` : ''}
  </td></tr></table>`;
}

function callout(html: string, tone: 'green' | 'red' | 'brass' | 'blue') {
  const map = { green: [C.greenSoft, C.green], red: [C.redSoft, C.red], brass: [C.brassSoft, C.brass], blue: [C.blueSoft, C.blue] } as const;
  const [bg, fg] = map[tone];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr><td style="background:${bg};border-left:4px solid ${fg};border-radius:12px;padding:16px 18px;font:15.5px/1.6 ${SANS};color:${C.ink}">${html}</td></tr></table>`;
}

function shell(o: { label: string; title: string; preheader: string; body: string; footer?: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px">
    <tr><td style="padding:0 6px 14px;font:700 13px/1 ${SERIF};letter-spacing:.32em;color:${C.navy}">BASIL &amp; BRASS</td></tr>
    <tr><td style="background:${C.card};border-radius:20px;overflow:hidden;box-shadow:0 2px 0 ${C.line}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:6px;background:${C.brass};font-size:0;line-height:0">&nbsp;</td></tr>
        <tr><td style="padding:30px 32px 8px">
          <div style="font:700 12px/1.5 ${SANS};letter-spacing:.16em;text-transform:uppercase;color:${C.brass}">${esc(o.label)}</div>
          <div style="font:400 34px/1.18 ${SERIF};color:${C.navy};margin:10px 0 18px">${esc(o.title)}</div>
          ${o.body}
          <div style="border-top:1px solid ${C.line};margin:6px 0 20px"></div>
          ${o.footer ?? ''}
          <div style="font:italic 18px/1.4 ${SERIF};color:${C.navy}">With warm regards,</div>
          <div style="font:700 18px/1.5 ${SERIF};color:${C.navy};margin-bottom:26px">Basil &amp; Brass Events</div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:16px 8px;font:12.5px/1.6 ${SANS};color:${C.muted};text-align:center">Basil &amp; Brass Events · Pune<br>Reply to this email in your own words. Say “stop” and we will not write again.</td></tr>
  </table>
</td></tr></table></body></html>`;
}

const closeRow = (run: RunRow): [string, string] => ['Replies close', run.closesAt ? `${esc(istTime(run.closesAt))} <span style="font-weight:400;color:${C.muted}">(IST)</span>` : '—'];
const refRow = (run: RunRow): [string, string] => ['Reference', `<span style="font-family:Consolas,Menlo,monospace">${esc(run.eventId)}</span>`];
const singleLine = p('A single line in reply is more than enough.', `color:${C.muted};font-size:15px`);

export interface HtmlInput { kind: OutKind | 'REJECTION'; run?: RunRow; guest?: GuestRow; subject: string; text: string; replyTo?: string; problems?: string[] }

export function renderEmailHtml(i: HtmlInput): string | undefined {
  const { run, guest: g } = i;
  if (i.kind === 'REJECTION') {
    const items = (i.problems ?? []).map((x) => `<li style="margin:0 0 8px">${esc(x)}</li>`).join('');
    return shell({
      label: 'Guest list problem', title: 'We could not start this event', preheader: 'No guest was emailed. Fix the file and upload it again.',
      body: callout('<b>No emails were sent to any guest.</b> The file has the problems below.', 'red')
        + `<ol style="margin:0 0 20px;padding-left:22px;font:15.5px/1.6 ${SANS};color:${C.ink}">${items}</ol>` + p('Please fix the file and upload it again.'),
    });
  }
  if (!run) return undefined;
  const name = esc(first(g?.name ?? ''));

  switch (i.kind) {
    case 'INVITE':
      return shell({
        label: 'Basil & Brass Events · Invitation', title: run.name, preheader: `You're invited to ${run.name}. Will you join us?`,
        body: details([closeRow(run), refRow(run)]) + p(`Dear ${name},`) + p(`It would be lovely to have you at <b>${esc(run.name)}</b>. Please let us know whether you can join us before replies close.`)
          + p('<b>Will you be joining us?</b>', 'font-size:17px;margin-bottom:12px') + answerButtons(run, g) + alsoTellUs(run, g),
        footer: singleLine,
      });
    case 'REMINDER_1':
    case 'REMINDER_2': {
      const last = i.kind === 'REMINDER_2';
      return shell({
        label: `Basil & Brass Events · Reminder ${last ? 2 : 1} of 2`, title: run.name, preheader: last ? 'Last reminder: will you be joining us?' : 'A gentle reminder: will you be joining us?',
        body: details([closeRow(run), refRow(run)]) + p(`Dear ${name},`)
          + p(last ? 'We have written to you twice already and have not heard back, so this is the last time we will ask.' : 'A gentle reminder: we have not heard from you yet, and we would love to know whether to save you a seat.')
          + p('<b>Will you be joining us?</b>', 'font-size:17px;margin-bottom:12px') + answerButtons(run, g) + alsoTellUs(run, g),
        footer: singleLine,
      });
    }
    case 'CLARIFY':
      return shell({
        label: 'Basil & Brass Events · One quick question', title: run.name, preheader: 'Could you confirm with a clear yes or no?',
        body: details([closeRow(run), refRow(run)]) + p(`Dear ${name},`)
          + p(`Thank you for getting back to us. We could not tell for certain whether you are coming, or how many people will join you.`)
          + p('<b>Could you reply with a clear yes or no</b>, and the number of people you are bringing (0 if just you)?', 'margin-bottom:12px')
          + answerButtons(run, g) + callout('We ask this only once. If it is still unclear, you will not be counted in the headcount.', 'blue'),
        footer: singleLine,
      });
    case 'CONFIRM': {
      if (!g) return undefined;
      const seats = g.plusOnes + 1;
      return shell({
        label: 'Basil & Brass Events · Reply received', title: `Thanks, ${first(g.name)}!`, preheader: `Noted: ${seats} seat${seats > 1 ? 's' : ''}. We confirm seats when RSVPs close.`,
        body: callout(`<b>Noted: ${seats} seat${seats > 1 ? 's' : ''}</b>${g.dietary.length ? ` · ${esc(g.dietary.join(', '))}` : ''}. Seats are confirmed when RSVPs close.`, 'green')
          + details([['Event', esc(run.name)], ['Coming', 'Yes'], ['Party', g.plusOnes > 0 ? `You and ${g.plusOnes} guest${g.plusOnes > 1 ? 's' : ''} (${seats} seats)` : 'Just you (1 seat)'], ['Dietary', esc(g.dietary.length ? g.dietary.join(', ') : 'None')], closeRow(run)])
          + p('If anything is wrong, just reply to this email with the correction.'),
      });
    }
    case 'DECLINE_ACK':
      return shell({
        label: 'Basil & Brass Events · Reply received', title: run.name, preheader: 'Thank you for letting us know.',
        body: p(`Dear ${name},`) + callout('Thank you for letting us know. <b>We have noted that you will not be attending.</b>', 'brass')
          + p('We are sorry to miss you, and we will not send you any more reminders about this event.')
          + p(`If your plans change before replies close${run.closesAt ? ` (<b>${esc(istTime(run.closesAt))}</b> IST)` : ''}, you can still say yes:`, 'margin-bottom:12px')
          + (g ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr><td><a href="${esc(rsvpUrl(run.runId, g.guestId, 'yes'))}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#fff;color:${C.navy};border:2px solid ${C.line};font:700 15px/1.2 ${SANS};text-decoration:none">I can come after all</a></td></tr></table>` : '')
          + details([refRow(run)]),
      });
    case 'NOTE':
      return shell({
        label: 'Basil & Brass Events · Not counted yet', title: run.name, preheader: 'We still could not tell whether you are coming.',
        body: p(`Dear ${name},`) + callout('We still could not tell whether you are coming, so for now <b>you are not counted</b> in the headcount.', 'brass')
          + p('If you would like to attend, reply with a clear “yes” and how many people are coming before replies close.', 'margin-bottom:12px')
          + answerButtons(run, g) + details([closeRow(run), refRow(run)]),
      });
    case 'SEATED': {
      if (!g) return undefined;
      return shell({
        label: 'Basil & Brass Events · You’re confirmed', title: run.name, preheader: `Your place is confirmed: ${g.seats} seat${g.seats > 1 ? 's' : ''}.`,
        body: p(`Dear ${name},`) + callout(`<b>Good news: your place is confirmed.</b> We look forward to seeing you.`, 'green')
          + details([['Seats', `${g.seats} <span style="font-weight:400;color:${C.muted}">(you${g.plusOnes > 0 ? ` and ${g.plusOnes} guest${g.plusOnes > 1 ? 's' : ''}` : ''})</span>`], ['Dietary noted', esc(g.dietary.length ? g.dietary.join(', ') : 'None')], refRow(run)]),
      });
    }
    case 'WAITLIST':
      return shell({
        label: 'Basil & Brass Events · Waitlist', title: run.name, preheader: 'The event is full; you are on the waitlist.',
        body: p(`Dear ${name},`) + p('Thank you for your reply.')
          + callout(`${esc(run.name)} is full, so <b>you are on the waitlist</b> and we are not able to confirm your seat${g && g.plusOnes > 0 ? 's' : ''}.`, 'brass')
          + p('If seats become available we will let you know. Until then, please do not count on a place.') + details([refRow(run)]),
      });
    case 'FINAL': {
      const lines = i.text.split('\n');
      const total = /Total headcount: (\d+)/.exec(i.text)?.[1] ?? '0';
      const rows = lines.filter((l) => /^\S+ \| [A-Z_]+ \| \d+$/.test(l)).map((l) => l.split(' | '));
      const dIdx = lines.indexOf('Dietary requirements:');
      const diet = dIdx >= 0 ? lines.slice(dIdx + 1).filter(Boolean) : [];
      const tone: Record<string, string> = { ATTENDING: C.green, WAITLISTED: C.blue, DECLINED: C.red, NO_REPLY: C.muted };
      const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 22px;font:14.5px/1.4 ${SANS}">
        <tr>${['Guest', 'Status', 'Seats'].map((h) => `<td style="padding:8px 0;font:600 11px/1 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${C.muted}">${h}</td>`).join('')}</tr>
        ${rows.map(([id, st, n]) => `<tr><td style="padding:9px 0;border-top:1px solid ${C.line};font-family:Consolas,Menlo,monospace">${esc(id)}</td><td style="padding:9px 0;border-top:1px solid ${C.line};font-weight:700;color:${tone[st] ?? C.ink}">${esc(st)}</td><td style="padding:9px 0;border-top:1px solid ${C.line};font-weight:700">${esc(n)}</td></tr>`).join('')}
      </table>`;
      return shell({
        label: `${run.eventId} · Final headcount`, title: run.name, preheader: `Total headcount: ${total}.`,
        body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr>
            <td style="background:${C.navy};border-radius:16px;padding:20px 22px;color:#fff"><div style="font:600 11.5px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:#C9D6F2">Total headcount</div><div style="font:400 48px/1.1 ${SERIF};color:#fff">${esc(total)}</div><div style="font:14px/1.4 ${SANS};color:#C9D6F2">of ${run.capacity} seats</div></td>
            <td width="12"></td>
            <td style="background:${C.brassSoft};border-radius:16px;padding:20px 22px;vertical-align:top"><div style="font:600 11.5px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:${C.brass};margin-bottom:6px">Dietary requirements</div>${diet.map((d) => `<div style="font:600 15px/1.6 ${SANS};color:${C.ink}">${esc(d)}</div>`).join('')}</td>
          </tr></table>` + table
          + `<div style="font:600 11.5px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:${C.muted};margin-bottom:8px">Report text</div>`
          + `<pre style="margin:0 0 22px;padding:16px;background:#F6F8FB;border:1px solid ${C.line};border-radius:12px;font:13.5px/1.6 Consolas,Menlo,monospace;color:${C.ink};white-space:pre-wrap">${esc(i.text)}</pre>`
          + `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td><a href="${esc(`${appUrl()}/api/events/${run.runId}/report?format=csv`)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:${C.navy};color:#fff;font:700 15px/1.2 ${SANS};text-decoration:none">&#11015; Download report (CSV)</a></td><td width="10"></td><td><a href="${esc(`${appUrl()}/events/${run.runId}`)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#fff;color:${C.navy};border:2px solid ${C.line};font:700 15px/1.2 ${SANS};text-decoration:none">Open the event</a></td></tr></table>`
          + p('Check the numbers before passing them to the caterer. The desk never contacts the caterer.', `color:${C.muted};font-size:14.5px`),
      });
    }
    case 'ESCALATION': {
      if (!g) return undefined;
      return shell({
        label: `${run.eventId} · VIP escalation`, title: `${g.name || g.guestId} did not reply`, preheader: `VIP ${g.name} is not in the final headcount.`,
        body: callout(`<b>This VIP is NOT included in the final headcount.</b> Whether to hold a place for them is your decision.`, 'red')
          + details([['VIP', esc(g.name || '—')], ['Guest ID', `<span style="font-family:Consolas,Menlo,monospace">${esc(g.guestId)}</span>`], ['Email', esc(g.email)], ['Event', esc(run.name)], refRow(run)]),
      });
    }
    default:
      return undefined;
  }
}
