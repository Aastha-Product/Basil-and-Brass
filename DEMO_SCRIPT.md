# Demo script (3–4 minutes)

Read this aloud while you record your screen. Times are a guide. Words in *italics* are what to say; the bullets underneath are what to show.

## Before you record (10 minutes earlier)

1. Make a copy of the template and set it up like this:
   - **Event sheet:** `event_id` = `DEMO-01`, `venue_capacity` = `4`, `host_email` = your own Gmail, `reminder_gap_minutes` = `2`, `rsvp_window_minutes` = `6`.
   - **Guests sheet:** three guests whose emails you can reply from:
     - **G001**: a second inbox of yours, `vip` = No (this guest will say yes with a plus-one).
     - **G002**: another address you can reply from, `vip` = No (this guest will say "maybe").
     - **G003**: a plus-address of your Gmail such as `you+vip@gmail.com`, `vip` = **Yes** (this guest stays silent).
2. Make a second copy with a problem in it: delete the host email, or delete the `Event` sheet.
3. Open these tabs in order: the dashboard (https://basil-and-brass.vercel.app), the G001 inbox, the G002 inbox, and the host inbox.

## 0:00–0:30 · The problem

*"Basil & Brass runs about fifteen client dinners a month. Today an executive emails the guest list, chases people, decodes replies like 'will bring my wife' or 'maybe, let me check', and keeps a tally. One event in three ends with the wrong number, and the caterer over-orders by forty to sixty thousand rupees. This desk does the chasing and the counting, and the host only looks at what needs them."*

- Show the dashboard: the stat tiles, "Needs your call", and the reply feed.

## 0:30–1:00 · Upload

*"The host drops in one Excel file per event. The desk checks the whole file first. Because it's valid, invitations go out straight away, and there's no send button to forget."*

- Go to **New event** and drop in the DEMO-01 file. Point out that it opens the live event page by itself.
- Show the countdown, the progress steps, and the guest table.
- Switch to the G001 inbox and show the invitation: it greets the guest by name, asks the three questions, and the subject starts `[DEMO-01]`.

## 1:00–2:00 · Live replies, and the desk answering each one

*"Guests answer in their own words. Gemini reads only the reply text; plain code makes every decision, and anything uncertain is treated as unclear, never as a yes."*

- **G001** replies: *"Yes, I'll come with my wife. We're both vegetarian."*
  - On the event page: **Attending, 2 seats, Vegetarian × 2**.
  - In the G001 inbox, the desk's answer arrives **in the same thread**: "Thanks! Noted: 2 seats…".
- **G002** replies: *"Maybe, let me check."*
  - This becomes **Clarifying**, and one clarifying question arrives in the same thread.
  - G002 replies again: *"Yes, just me."* → **Attending, 1 seat**.
- G003 (the VIP) stays silent. Point to the **Watch list**, and to the reminder that went out after 2 minutes.

*"Declines and 'stop emailing me' are never emailed again. At most two reminders go out, and only to people who haven't replied at all."*

## 2:00–2:45 · Close, report and escalation

*"When the window closes, seating runs once: VIPs first, then by the time of each clear yes. Parties are never split, and the venue is never over capacity."*

- After the window ends, show the event page:
  - **Headcount ready**.
  - The exact host email: `G001 | ATTENDING | 2`, `G002 | ATTENDING | 1`, `G003 | NO_REPLY | 0`, the total, and the dietary counts.
- Open the host inbox and show `[DEMO-01] ESCALATION [G003]` and `[DEMO-01] Final headcount`.
- In the G001 inbox, show `[DEMO-01] You're confirmed`.

## 2:45–3:15 · An invalid file

*"If the file is wrong, nothing goes to guests."*

- Upload the broken copy. Show **"Paused before anything went out"** and the list of problems, each with where it is.

## 3:15–3:45 · Why the host stays the human gate

*"The owner wanted the number to go straight to the caterer. The brief forbids it, and that's the right call: one AI step reads free text, so a person checks the final number. The desk never emails the caterer. The host clicks 'Copy for caterer' or 'Download CSV' and sends it themselves."*

- Click **Copy for caterer**, then **Download CSV**.

*"Every page is public with no login, the code is on GitHub, and the live site runs the same commit, shown on the status page."*

- Show `/status` with Database, Gmail and Gemini all **Working**, and the build ID.

## Tips

- Keep the window short (6 minutes) so the close happens during the recording, or record the close as a second clip.
- If a reply takes up to a minute to appear, say so: *"the desk checks the inbox continuously; opening the page also nudges it."*
- Set the video to "Anyone with the link can view", and open the link in a private window before you submit.
