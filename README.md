# Studio CRM — v3 (frontend + WhatsApp reminder backend + Platform Admin)

Built from **Studio CRM — Final PRD v3**. Everything works with demo data in the browser, and the
**WhatsApp reminder engine is a real backend** (SQLite + scheduler + WhatsApp Cloud API + webhook).

Removed as instructed: Affiliates, Attendance, Smart Gallery.

## Run

```bash
npm i -g pnpm            # once
pnpm install
pnpm build && pnpm start # http://localhost:3000  (the reminder worker starts with the server)
pnpm test                # backend tests (reminder engine + month-end logic)
```

Needs **Node 22.13+** (uses the built-in `node:sqlite`). Reminder data is stored in `./data/reminders.db`.

Open `/` and pick a role. **Platform Admin**: `/admin/login` — demo login `admin@studiocrm.in` · `Admin@2026` · code `246810`.

## The v3 flow

| Step | Where |
|---|---|
| Lead arrives (form / Google Sheet / manual) → owner calls from own phone → picks status: New, Not attended, Contacted, Lost (→ Lost tab), Moved to Proposal | `/leads` (**Sales** tab: Leads) |
| Proposal with **Validity** date and **Advance** card (Paid / Pending + promised date) → **Mark as Booked** | `/leads?stage=proposal`, `/proposals/[id]` |
| Advance list: who paid, who is pending / late; paid → Mark as Booked; booked with pending advance stays here until paid | `/leads?stage=advance` |
| Every client's advance in one list, red when the promised date passes | `/advance` |
| Project → **Shoots & team**: shoot date/time/place, team per role (green free / amber same day / red clash), Auto assign, **editor allocated in advance**, footage Drive link | `/projects/[id]?tab=shoots` |
| Same date, many shoots — each with its own team | `/calendar` (+ Add shoot on any date, Team view) |
| WhatsApp reminders: switch on 5/4/3/2/1 days before + shoot day, each with a time; live queue, sent, failed, retry, one-tap manual send | `/reminders`, Settings › Integrations › WhatsApp |
| Day after the shoot the footage link goes to the pre-allocated editor; no footage → owner alert | daily job |
| Editor: To edit → Editing → paste edited link → Ready → owner sends to client | `/work`, `/post-production` |
| Client review link: Approve or Request changes (loop) | `/review/[token]` |
| Final payment due: shoot day / after shoot / after editing; final files only when fully paid | Project › Advance & payments |
| Completed (auto or button) → Archive or Delete (download copy first) | `/projects?tab=completed` |
| Plans: Studio ₹1,000 (5 users), Pro ₹2,000 (10), Business ₹4,000 (unlimited) — unlocked for the months paid, then locked | `/billing` |
| Platform Admin: studios, business details, users, purchases, monthly totals, extend / change plan / suspend, admin log | `/admin` |

## WhatsApp reminder backend

```
src/server/wa/db.ts         SQLite tables: wa_settings, reminder_rules, shoots, assignments, jobs
src/server/wa/service.ts    rules, sync shoots+team → jobs, IST times, worker tick, retries, webhook status
src/server/wa/sender.ts     WhatsApp Cloud API template send (mock mode until connected)
src/server/wa/templates.ts  the 4 Utility templates and their parameters
src/server/wa/worker.ts     runs tick() every minute inside the Next.js server
src/app/api/reminders/*     rules · sync · jobs · jobs/[id] (retry / manual_sent / cancel) · run
src/app/api/wa/*            settings · test · webhook (GET verify, POST statuses, X-Hub-Signature-256)
```

How it works: saving a team → app posts the shoot + team to `/api/reminders/sync` → one job per switched-on day
(send at = shoot date − N days at the chosen IST time; times already passed are skipped, never sent late) →
the worker sends due jobs once each (unique per shoot + member + day + date) → Meta webhook updates delivered/read/failed.
Date change, removed member, cancelled shoot or day switched off → pending jobs cancelled and rebuilt.

Environment variables (all optional):

| Var | Use |
|---|---|
| `WA_DB_PATH` | SQLite file (default `./data/reminders.db`) — put it on a persistent disk |
| `WA_WORKER=off` | disable the in-process worker (serverless) and call `POST /api/reminders/run` from a cron every minute |
| `CRON_SECRET` | protects `/api/reminders/run` (`Authorization: Bearer …`) |
| `WA_TICK_MS` | worker interval (default 60000) |
| `WA_API_BASE` | Graph API base URL (tests point it at a mock) |

Connect a studio: Settings › Integrations › WhatsApp → Live, Phone Number ID, permanent token, template names →
Send test → paste the shown Webhook URL + Verify token into the Meta app.

## Still demo (browser storage)

Leads, proposals, projects, payments, billing and the admin console use the Zustand store in `src/lib/store.ts`
and `src/lib/admin-store.ts`. Each action maps to one future server action — see the PRD v3 backend section.
Demo "today" is 21 Oct 2026 (`TODAY` in `lib/format.ts`).


## Sales = Leads + Proposals + Advance (one flow)

One sidebar item, **Sales** (`/leads`). Every client is one *deal* in one stage — worked out from real data in `src/lib/pipeline.ts`:

`Lead → Proposal → Advance → Booked (Project)`; side exit: **Lost** (restorable).

- Lead → *Moved to Proposal* creates the proposal and the client moves to the Proposals tab.
- Proposal → *Set advance* (amount ≤ quote total) moves the client to the Advance tab.
- Advance paid → *Mark as Booked* creates the project (booking with advance pending is allowed; the client stays in Advance until paid).
- Changing the advance after booking also updates the project's payment schedule.
- `/proposals` and `/advance` redirect into Sales, so old links still work.
