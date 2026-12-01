# Basil & Brass RSVP

Upload an Excel file (sheets `Guests`, `Event`) and the system emails guests, reads free-text replies, applies capacity, and emails the host a final headcount.

## Live links (no login)
- Dashboard: https://basil-and-brass.vercel.app (live events, what needs the host, every guest reply next to the desk's answer)
- New event (upload): https://basil-and-brass.vercel.app/new (template download on the page)
- Event page: https://basil-and-brass.vercel.app/events/EV-01 (guests, their words, our reply, emails to the host, activity log)
- System check: https://basil-and-brass.vercel.app/status (raw data at /api/health) (database, Gmail and Gemini status; never shows secret values)

## How it works
- `POST /api/events` validates the file. Invalid file: host emailed if a valid host email exists, **no guest is emailed**, HTTP 422 lists every problem.
- `/api/tick` runs every minute (idempotent, locked per run): invites, reminders (max 2, spaced `reminder_gap_minutes`), replies, clarification (max 1), close at window end.
- If Gemini fails (outage, quota, bad output) a cautious rule-based reader takes over at once; it never counts an ambiguous reply as attending.
- Gemini only extracts intent / plus-ones / dietary from reply text as JSON. Code does validation, state, seating and email wording. Low confidence or vague party size means one clarifying email.
- Seating: VIPs first, then reply order; plus-ones take seats; whole party seated or waitlisted. Waitlisted guests get a notice. Host gets `[EV-01] Final headcount` and `[EV-01] ESCALATION [G004]` for silent VIPs (not counted). The caterer is never emailed (recipient allowlist = guests + host).
- Every subject starts with `[EVENT_ID]`.
- Every clear "yes" gets a confirmation reply; an unclear reply gets one clarifying question; declines and opt-outs get nothing more.
- Addresses on a reserved test domain (example.com, *.test, ...) are recorded but never emailed (the template uses them).
- An event whose invitations can never be sent is stopped automatically, so the event ID can be uploaded again.

## Setup
1. Neon: create a project, open its SQL editor, run `db/schema.sql`. Copy the pooled connection string into `DATABASE_URL`.
2. Gmail: create an OAuth client and obtain a refresh token (scopes gmail.send + gmail.readonly) for the sending mailbox.
3. Add the variables from `.env.example` in Vercel.
4. Deploy to Vercel. Vercel Hobby cron is daily only, so `.github/workflows/tick.yml` calls `GET https://YOUR-APP.vercel.app/api/tick` from GitHub Actions (started every 5 minutes, each run ticks every 30 seconds); opening the dashboard or an event page also advances live events. An extra scheduler such as cron-job.org (every minute) also works. The tick is public on purpose: it only does work that is already due, runs under a per-event lock, and every email has a once-only key, so extra calls never send anything twice.
5. Check the setup at `/api/health`: it shows which settings are present (yes/no only, never values) and whether the database, Gmail and Gemini answer.
6. Tests: `npm test` (69 tests: engine with fake clock and mock mailbox, validation, seating, backup reply reader). `npm run test:replies` runs 40 sample replies against the real Gemini (needs `GEMINI_API_KEY`).

## Assumptions (confirm against the brief)
- Unclear or opt-out replies end as NOT attending; silent guests are NO_REPLY.
- "Yes" with no stated plus-ones = 0 plus-ones.
- Greedy seating: a later smaller party may fill a gap.
- Timer starts when the first invite is sent.

## Gemini model
Default is `gemini-3.8-flash` (set `GEMINI_MODEL` to override). `gemini-2.5-flash` is redirected from 1 Dec 2026 and 404s for new projects. Check the name against https://ai.google.dev/gemini-api/docs/models before deploying; with no key or a failing model, replies fall back to "unclear" and get one clarifying email.
