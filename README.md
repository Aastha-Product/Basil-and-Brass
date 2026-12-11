# Basil & Brass · Headcount Desk

An email RSVP desk for Basil & Brass Events. The host uploads one Excel file per event; the desk emails every guest by name, chases non-repliers, reads free-text replies, answers each one, seats guests within venue capacity, and emails the host a final headcount and dietary summary when the RSVP window closes. Nobody on the team chases anyone, and the caterer is never contacted: the host stays the human checkpoint.

## Live links (no login)

| What | URL |
|---|---|
| Dashboard | https://basil-and-brass.vercel.app |
| New event (upload) | https://basil-and-brass.vercel.app/new |
| Event page | https://basil-and-brass.vercel.app/events/EV-01 (event ID or run ID) |
| System check | https://basil-and-brass.vercel.app/status (raw: `/api/health`) |
| Input template | https://basil-and-brass.vercel.app/BasilBrass_Input_Template.xlsx |
| Repository | https://github.com/Aastha-Product/Basil-and-Brass |

## Input

One `.xlsx` per event (the official template):

- Sheet **Guests**: `guest_id`, `name`, `email`, `vip` (Yes/No; blank = No)
- Sheet **Event** (one row): `event_id`, `event_name`, `venue_capacity`, `host_email`, `reminder_gap_minutes`, `rsvp_window_minutes`

## API contract

All responses are JSON (except the report, which is plain text). CORS is open.

| Method & path | Purpose | Responses |
|---|---|---|
| `POST /api/events` | Upload a guest list. Multipart field `file` (any file field works) or the raw `.xlsx` as the body. A valid file **starts at once**. | `201 {ok, runId, eventId, eventName, status:"active", startedAt, closesAt, guests, warnings[], superseded[], statusUrl, reportUrl}` · `400 {ok:false, status:"rejected", errors:[{sheet,row,field,message}], problems[], hostNotified, guestsEmailed:0}` |
| `GET /api/events` | All runs, newest first | `200 {runs:[{runId, eventId, eventName, status, startedAt, closesAt, capacity, guests, attending, seats}]}` |
| `GET /api/events/:id` | One run (`:id` = runId, or an event ID for its newest run): status, counts, every guest's state, their words, our reply, host emails, activity | `200` · `404` |
| `POST /api/events/:id/guests` | Add one guest to a live event (`{name, email, vip}`); they get the next guest ID and are invited at once. Also on the dashboard and event page ("Add a guest"). | `201 {ok, guestId, invited}` · `400` bad email · `409` duplicate or event closed |
| `POST /api/events/:id/caterer` | Builds the caterer plan as `.xlsx` (Summary, edited Menu, attending parties; no guest emails) for the **host** to send from their own email. The desk never emails a caterer. | `200` xlsx · `409` before close |
| `GET /api/events/:id/report` | The exact text of the host's `[EVENT_ID] Final headcount` email | `200 text/plain` · `409` before close |
| `GET/POST /api/tick` | Scheduler step (see Architecture). Public on purpose: idempotent and locked. | `200 {runs, replies}` |
| `GET /api/health` | `{ok:true, database, gmail, gemini, commit}`; `commit` is the deployed Git SHA | `200` · `503` |

Status values: `active` (collecting RSVPs), `closed` (report sent), `superseded` (replaced by a newer upload of the same event ID).

## What the host receives

```
G001 | ATTENDING | 2
G002 | DECLINED | 0
G003 | WAITLISTED | 0
G004 | NO_REPLY | 0

Total headcount: 2

Dietary requirements:
Vegetarian: 2
```

One line per guest in file order; N = 1 + plus-ones for ATTENDING, else 0; the total is the sum of ATTENDING seats and never exceeds capacity; dietary needs are counted **per attending person** (plus-ones included when stated) in the categories Vegetarian, Vegan, Jain, Gluten-free, Nut allergy, Dairy-free, Halal, Other, or `None`.

## Emails (every subject starts with `[EVENT_ID]`)

| Email | To | When |
|---|---|---|
| Invitation `[EV-01] <event>: will you join us?` | Every guest, by name | At upload |
| Reminder 1 and 2 (same thread) | Guests with no reply at all | At gap and 2 × gap, only if before close |
| Acknowledgement (same thread) | Every clear yes | Straight after the reply: "Thanks Neha! Noted: 2 seats, Vegetarian…" |
| Clarifying question (same thread) | First unclear or "maybe" reply | Once per guest |
| Not-counted note (same thread) | A reply still unclear after clarifying | After that reply |
| `[EV-01] ESCALATION [G004]` | Host, one per silent VIP | At close, before the report |
| `[EV-01] Final headcount` | Host | At close |
| `[EV-01] You're confirmed` | Every seated guest | At close |
| `[EV-01] You're on the waitlist` | Every waitlisted guest | At close |
| `[EV-01] Guest list problem` | Host, if the file is invalid and the host email is valid | At upload; no guest is emailed |

Replies stay threaded (same subject, `In-Reply-To`/`References`). Declined and opted-out guests are never emailed again. Only guests in the file and the host can ever be emailed (enforced in the send function). Addresses on reserved test domains (`example.com`, `*.test`, …) are recorded but never emailed.

## Rules and assumptions

Defaults live in [`src/lib/config.ts`](src/lib/config.ts); each can be changed in one line if the brief owner clarifies otherwise.

| Situation | Rule | Config |
|---|---|---|
| Start | A valid upload starts immediately; the window runs from upload to upload + `rsvp_window_minutes` | |
| Reminders | Only to guests with no reply at all; at gap and 2 × gap; never after close; max 2 | `MAX_REMINDERS = 2` |
| Gap ≥ window | Accepted with a warning; no reminders fit | |
| Clear yes | Attending intent, plus-ones and dietary needs recorded; seating decided at close | |
| "Yes" with no plus-ones mentioned | 0 plus-ones | |
| Clear no | DECLINED, never emailed again | |
| Opt-out ("stop emailing me", "unsubscribe", "leave me alone") | DECLINED, never emailed again | |
| Unclear or "maybe" (first time) | One clarifying email; reminders stop | |
| Still unclear after clarifying | Not attending | `UNCLEAR_AFTER_CLARIFY_STATUS = DECLINED` |
| Asked to clarify, never answered | NO_REPLY; a VIP is escalated | `CLARIFY_UNANSWERED_STATUS = NO_REPLY` |
| Low model confidence | Treated as unclear | `MIN_CONFIDENCE = 0.6` |
| Plus-ones over 10 or vague ("a few friends") | Treated as unclear | `MAX_PLUS_ONES = 10` |
| Changes mind before close | Latest clear answer wins; seating order uses the time of the reply that made them a clear yes | |
| Reply after close | Stored and logged, not counted, nothing sent | |
| Seating at close | VIP parties first, then others, each by time of clear yes; a party is never split; later smaller parties may fill free seats | `GREEDY_SEATING = true` |
| Silent VIP at close | NO_REPLY, not counted, separate escalation email to the host | |
| Same event ID uploaded again | New run; the older active run is marked superseded and stops emailing; replies route to the newest run | |
| Invalid file | Every problem listed (sheet, row, field); nothing sent to guests; host emailed when their address is valid | |
| Lenient on | Missing or odd `vip` values (No, with a warning), missing names, extra columns, whitespace, uppercase emails | |
| Bounced address | Logged, never read as an RSVP, no further email to that guest | |
| Caterer | Never contacted. The final page offers "Copy for caterer" and "Download CSV" for the host | |

## Architecture

- **Next.js (App Router, TypeScript) on Vercel**, Node.js runtime for all API routes.
- **Neon Postgres** holds all state: runs, guests, every outbound email (unique key per run + guest + kind, so nothing is sent twice), every inbound email (unique provider ID), and an append-only activity log.
- **Gmail API (OAuth refresh token)** sends all email and reads replies from the desk's inbox. Each email carries a tagged reply address (`desk+EV-01.G001@…`), so a reply is tied to one guest; sender address and the `[EV-01]` subject are fallbacks.
- **Gemini** does the one AI step: turning a reply into `{intent, plus_ones, dietary, confidence}` (JSON schema, temperature 0, the reply treated as data only). Busy models fall back to other Flash models; if Gemini fails entirely, a cautious **rule-based reader** decides, and anything ambiguous becomes "unclear" (never "attending"). VIP status only ever comes from the file.
- **Plain code decides everything else**: validation, timing, caps, seating, wording and the report format.

### Scheduler (Vercel Hobby cron runs only once a day)

`/api/tick` reads new mail, handles replies, sends due invitations and reminders, and closes due events. It is idempotent: a per-event lock plus once-only email keys mean an extra or overlapping tick can never send anything twice. It is driven by three layers:

1. **GitHub Actions** (`.github/workflows/tick.yml`): each run ticks every 30 seconds for about 25 minutes; runs queue back to back, so ticking is near-continuous.
2. **Lazy ticks**: an upload, opening the dashboard, or opening an event page also advances live events.
3. Optional: any external every-minute scheduler (for example cron-job.org) can call `GET /api/tick`.

## Run and test

```bash
npm install
npm test               # 77 tests: validation, seating, report format, engine simulations (fake clock + mock mailbox), reply reader
npm run typecheck
npm run test:replies   # 40 sample replies against the real Gemini (needs GEMINI_API_KEY)
npm run dev
```

Environment variables (see `.env.example`): `DATABASE_URL`, `GEMINI_API_KEY` (or `Gemini_API`), `GEMINI_MODEL`, `GMAIL_ADDRESS`, `GMAIL_FROM_NAME`, `INBOUND_SECRET`, and for email **either** `GMAIL_APP_PASSWORD` (recommended: a Gmail app password; mail is sent over SMTP and replies are read over IMAP, and it does not expire) **or** `GMAIL_CLIENT_ID` + `GMAIL_CLIENT_SECRET` + `GMAIL_REFRESH_TOKEN` (Gmail API with OAuth; the refresh token expires after 7 days while the Google app is in testing). When `GMAIL_APP_PASSWORD` is set it is used. Apply `db/schema.sql` once to the database. Every push to `main` deploys to Vercel; `/api/health` shows the deployed commit.

See [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) for the 3–4 minute demo walkthrough.
