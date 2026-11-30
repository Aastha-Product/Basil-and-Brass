# Basil & Brass RSVP

Upload an Excel file (sheets `Guests`, `Event`) and the system emails guests, reads free-text replies, applies capacity, and emails the host a final headcount.

## How it works
- `POST /api/events` validates the file. Invalid file: host emailed if a valid host email exists, **no guest is emailed**, HTTP 422 lists every problem.
- `/api/tick` runs every minute (idempotent, locked per run): invites, reminders (max 2, spaced `reminder_gap_minutes`), replies, clarification (max 1), close at window end.
- Gemini only extracts intent / plus-ones / dietary from reply text as JSON. Code does validation, state, seating and email wording. Low confidence or vague party size means one clarifying email.
- Seating: VIPs first, then reply order; plus-ones take seats; whole party seated or waitlisted. Waitlisted guests get a notice. Host gets `[EV-01] Final headcount` and `[EV-01] ESCALATION [G004]` for silent VIPs (not counted). The caterer is never emailed (recipient allowlist = guests + host).
- Every subject starts with `[EVENT_ID]`.

## Setup
1. Supabase: run `supabase/schema.sql`.
2. Gmail: create OAuth client, obtain a refresh token with scopes gmail.send + gmail.readonly for the sending mailbox.
3. Copy `.env.example` to Vercel environment variables.
4. Deploy to Vercel. Schedule `GET /api/tick?secret=CRON_SECRET` every minute. Vercel Hobby cron is daily only, so use Supabase pg_cron:
```sql
select cron.schedule('tick','* * * * *',$$ select net.http_get('https://YOUR-APP.vercel.app/api/tick?secret=CRON_SECRET') $$);
```
(enable the `pg_cron` and `pg_net` extensions first.)
5. Tests: `npm test` (35 tests, fake clock, mock mailbox).

## Assumptions (confirm against the brief)
- Unclear or opt-out replies end as NOT attending; silent guests are NO_REPLY.
- "Yes" with no stated plus-ones = 0 plus-ones.
- Greedy seating: a later smaller party may fill a gap.
- Timer starts when the first invite is sent.

## Gemini model
Default is `gemini-3.8-flash` (set `GEMINI_MODEL` to override). `gemini-2.5-flash` is redirected from 1 Dec 2026 and 404s for new projects. Check the name against https://ai.google.dev/gemini-api/docs/models before deploying; with no key or a failing model, replies fall back to "unclear" and get one clarifying email.
