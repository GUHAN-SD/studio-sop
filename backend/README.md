# Studio CRM — Backend

The server side of **Studio CRM — Final PRD v3** (Leads → Proposal → Advance → Project → Team & WhatsApp reminders → Editing & client review → Final payment → Completed/Archive → SaaS plans → Platform admin).
It replaces the browser-only "mock backend" (`src/lib/store.ts`) of the frontend: every store action there has a matching, validated API endpoint here.

* **PostgreSQL** (as the PRD says) — local with Docker, hosted on Supabase / Neon / AWS RDS (Mumbai) / DigitalOcean
* **Node 20 or newer**, TypeScript, Express 4, `pg`, zod.

## Run it

```bash
cd backend
npm install
docker compose up -d         # local PostgreSQL (or put your Supabase/Neon connection string in DATABASE_URL)
cp .env.example .env         # DATABASE_URL is required
npm run dev                  # http://localhost:4000/api/v1/health  (creates the tables itself on first start)
npm run seed:demo            # optional: demo studio  demo@studio.test / Demo@1234
npm run admin:create -- you@company.com 'StrongPassw0rd1'    # platform-admin login (prints the 2-step secret)
npm run db:init              # optional: only create the tables / default plans
npm test                     # 67 end-to-end tests on a real PostgreSQL (TEST_DATABASE_URL, each file gets its own throw-away schema)
npm run lint                 # catches a forgotten `await` on a database call
```

Production: `NODE_ENV=production npm start` with `DATABASE_URL` (+ `DATABASE_SSL=require` for hosted databases), `CORS_ORIGINS`, `APP_URL`, `TRUST_PROXY=1`, and the Razorpay keys. Turn on the provider's automatic daily backup and point-in-time recovery (Supabase / Neon / RDS all have it).

## What is in the folder

```
backend/
  package.json  tsconfig.json  .env.example  .gitignore
  src/
    server.ts                 starts the API + the background workers (WhatsApp tick every 60 s, studio jobs every 10 min)
    config.ts                 every setting comes from an environment variable
    db/connection.ts          PostgreSQL pool, schema, transactions + studio lock      db/docs.ts  per-studio record tables
    db/repo.ts                studios, users, sessions, plans, public-link tokens
    domain/                   types (same names as the frontend), pricing (same formula), rules (availability, money, completion), pipeline, plans, defaults
    services/                 ALL business rules: auth, sales, projects, payments, post (editing), finance, team, intake, billing, admin, jobs, reminders, portal
    modules/wa/               WhatsApp Cloud API engine: templates, sender, queue + worker + webhook
    http/                     app.ts, middleware (login, plan gate, roles), routes/*.ts
    lib/                      clock (IST), dates, crypto (scrypt, TOTP), validation, errors, mailer
  scripts/                    create-admin.ts, seed-demo.ts
  tests/                      67 end-to-end tests (real HTTP, real PostgreSQL, fixed clock, concurrency)
```

## The flow, and where each rule lives

| PRD v3 step | Rule enforced on the server | Code |
|---|---|---|
| **Leads** New / Not attended / Contacted / Lost / Moved to Proposal (calls happen outside the app) | one active lead per phone number (override with `force`), Lost keeps reason + previous status, Restore returns to where it was, a booked client cannot be marked Lost | `services/sales.ts` |
| **Proposal** | price computed only on the server (`domain/pricing.ts`), validity date, versions (v2 when a sent proposal changes), crew costs never shown to the client, client can view / accept / decline / ask for changes | `services/sales.ts` |
| **Advance** Paid / Pending | cannot exceed the total, "paid" needs an amount, a received advance cannot be set back to pending (refund instead), paying it records the payment once | `setAdvance`, `setProjectAdvance` |
| **Mark as Booked** | allowed with advance pending; creates the project with payment schedule, shoots and empty crew slots; blocked when Lost / expired / no price / no shoot date; repeat click returns the same project | `bookProposal` |
| **Sales board** Leads → Waiting for booking → Booked (+ Lost) | derived from the data, never stored twice | `domain/pipeline.ts`, `GET /sales/deals` |
| **Project + calendar** | up to 10 shoot dates, several shoots on one date each with its own team, end time after start | `services/projects.ts` |
| **Team assign** manual / auto | nobody double-booked (time overlap), nobody on leave, one role per shoot, only active crew; auto-assign proposes free people with the lightest month | `availability()` in `domain/rules.ts` |
| **WhatsApp reminders** 5/4/3/2/1 days + shoot day at set times | see "WhatsApp" below | `modules/wa`, `services/wasync.ts` |
| **Editor** allocated before the shoot, footage Drive link reaches the editor the next day (at the studio's hand-off time), "no footage uploaded" alert | `handOffEvent` runs after every upload and from the 10-minute job | `services/post.ts`, `services/jobs.ts` |
| **Client review** approve / changes loop | editor sets Ready (needs edited Drive link) → owner sends → client approves or writes what to change → back to editor with the comment, version +1 | `services/post.ts` |
| **Final payment** per project: shoot day / after shoot / after editing | all approved + "after editing" → payment request goes out by itself; final files can be released only when the balance is 0 (or with an override reason) | `finalDueDate`, `releaseFinal` |
| **Completed → Archive → Delete** | Completed only when no shoot pending, all tasks approved, balance 0 (automatic if the studio keeps auto-complete on); delete only from Archive and removes payments, tasks, footage and reminders with it | `services/projects.ts` |
| **SaaS plans** Studio ₹1,000 / 5 users, Pro ₹2,000 / 10, Business ₹4,000 / unlimited | features unlock only for the months paid; expiry locks the app (HTTP 402) but Billing and login keep working; GST 18 %; invoice numbers `SC-INV-2026-1001…`; renewing early continues after the current end; a plan with fewer seats than you use cannot be bought | `services/billing.ts`, `domain/plans.ts` |
| **Platform admin** (separate login) | password + 6-digit authenticator code, lock after 5 failures, every studio / purchase / plan, sensitive actions need a written reason and are written to an audit log, bank details masked until revealed (logged), owner password reset by one-time link — **passwords are never visible** | `services/admin.ts` |

Affiliates, Attendance and Smart Gallery are not part of v3 and are not here.

## Who can do what

| Role | Gets in via | Can use |
|---|---|---|
| **owner** | sign-up | everything, including Billing, Settings, Team, WhatsApp settings |
| **staff** | invite | all sales + project work (leads, proposals, payments, shoots, tasks); no Billing / Settings / Team changes, bank details hidden |
| **crew** | invite | their own shoots, accept/decline, footage upload, their expense claims and payouts, their leave |
| **editor** | invite | only their own tasks: status, edited link, submit fix |
| **client** | a private link (no account) | proposal page, review page, project status page, inquiry form |

## WhatsApp — what really happens

* **Automatic (needs Pro/Business or the trial):** the team gets (1) "you are assigned" immediately after the owner saves the team, (2) reminders on the days/times in **Reminders → Rules** (default 3, 2 days at 10:00, 1 day at 19:00, shoot day at 05:30 IST). Sent through the **Meta WhatsApp Cloud API** with your 4 approved Utility templates (`shoot_assigned`, `shoot_reminder_days`, `shoot_reminder_tomorrow`, `shoot_reminder_today`).
* The worker wakes every minute, claims each due message atomically, **re-checks** the shoot, the person and the rule just before sending (date changed / person removed / day switched off → cancelled), retries 3 × 5 min on temporary errors, never retries a wrong template/number, and **skips a reminder found more than 6 hours late** (so nobody gets "tomorrow" after the shoot).
* **Mock mode** (default) runs the whole flow without sending anything — switch to **live** in Reminders → Settings after entering Phone Number ID, WABA ID, permanent token and App Secret. Tokens are stored per studio and always shown masked.
* Delivery receipts: Meta → `POST /api/v1/wa/webhook` (verify token + `X-Hub-Signature-256` checked). One webhook URL serves every studio.
* **Not automatic (honest):** messages to **clients** (proposal link, advance reminder, payment received, review ready, final delivery) and to **editors** (allocated, footage ready) are *recorded* in the message log with a ready `wa.me` link — the owner taps it to send from their own WhatsApp. Making these automatic needs a separate Meta-approved template for each; the sender in `modules/wa/sender.ts` is ready for it.

## Data design

* **PostgreSQL**, accessed through one small layer (`db/connection.ts`): `row()`, `rows()`, `run()`, `tx()`. All SQL is parameterised.
* Platform data (studios, users, sessions, plans, orders, purchases, admin, audit log, WhatsApp queue) are ordinary tables with indexes and foreign keys.
* Studio data has **one table per kind of record** — `d_leads`, `d_proposals`, `d_projects`, `d_payments`, `d_tasks`, `d_members` … — each row carrying `studio_id` (indexed, deleted with the studio) and the record itself as `JSONB` in the same shape as the frontend types, so frontend and backend never drift. Every query filters by `studio_id`; one studio can never read another (tested). Look-ups that need speed (lead phone, proposal token, tasks/payments by project) have their own indexes.
* **Consistency under load:** every request that changes data runs as ONE transaction and takes a Postgres advisory lock for its studio, so two people clicking at the same moment cannot double-book a crew member, and a request that fails halfway changes nothing. Different studios never wait for each other. This works across any number of servers (the lock lives in the database). Covered by `tests/concurrency.test.ts`.
* Plan payments are idempotent in the database too (`UNIQUE payment_id`, `UNIQUE invoice_no`, invoice number taken under a lock).
* Money is whole rupees, dates are `yyyy-mm-dd` text (ISO, so they sort correctly), **"today" is always India time**.
* Not done yet (possible later): Row-Level Security as a second wall between studios, columns instead of JSONB for the report-heavy fields, `timestamptz` instead of ISO text.

## Chapters 10–18 (Studio SOP Tool spec) — what the backend now does

* **Post-production (Ch10–12):** `services/post.ts`, `services/selection.ts` — album-start gate (selection submitted + template chosen), deadline plan, versions, internal send-back, free correction rounds (extra round notifies), voice-comment instruction list, `ready_for_print` stage, public photo-selection portal (`/public/selection/:token`, 10-day deadline).
* **Final payment, print, hand-over (Ch13):** `services/delivery.ts` — Tamil+English final-payment message, print order locked until balance is ₹0 and payment confirmed, Drive links, hard-copy hand-over, auto-complete, P&L lock, owner-only reopen.
* **P&L and marketing (Ch14):** `services/reports.ts` — project estimate vs actual, company P&L (month/quarter/year, FY), marketing ROI, CSV; Owner/Admin only.
* **Messages and jobs (Ch15):** editable Tamil/English texts (`GET/PUT /settings/messages`), `services/dailyjobs.ts` (recurring overheads, milestone due, editor due soon, selection reminders, hand-over overdue).
* **Team and security (Ch16–18):** Admin role, extended member fields, Aadhaar/bank visible to Owner/Admin only, payments are voided (never deleted; `GET /payments/voided`), optional 2-step login for Owner/Admin (`POST /auth/2fa/setup|enable|disable`; set `REQUIRE_2FA=1` to make it mandatory; login returns `two_step_required` until a code is sent).

Known limits: selection previews are placeholder records (no image processing/storage), the portal has no client OTP, the pay link is a stub, the Meta-approved WhatsApp template wording is separate from the editable texts, and the frontend login screen still uses a demo 2-step code until it is wired to these endpoints.

## Frontend wiring (backend mode)

The frontend works in two modes. **Demo mode** (not logged in): everything stays in the browser. **Backend mode** (logged in, token present): the Ch10–18 actions in `MIRROR` (`src/lib/store.ts`) run locally for an instant screen, then the same action is sent to the rule endpoint here and the screen is refreshed from the server; if the server refuses, the user is told. Other edits are mirrored as plain documents via `/data/:coll`. Client link pages (`/s/:token`, `/review/:token`) load from `/public/*` and send picks, notes, comments, approvals there. Settings and editable message texts are saved through `/settings/*`. Login handles `two_step_required` and sends the 6-digit code. `tests/wiring.test.ts` runs the real frontend store against this API (set `FE_LIB=/path/to/src/lib/` if the tests run from a copy). Ch1–9 actions (lead status, quotation send / validity / advance / lost, booking, project stage and advance, shoot cancel, slot assign / respond, hand-over submit / received / verified) also go through their rule endpoints; the browser-made proposal and project ids are sent as hints so open screens keep working. Everything else that changes a synced collection (e.g. editing a project, adding a lead) is saved as a document by a store subscriber, so no change is lost. The quotation link (`/p/:token`) loads from `/public/proposals/*`. Hand-over now keeps the Ch 9 proof (folder tag, declared files / GB, screenshot, folder path), flags a Drive count mismatch, and a physical copy stays Pending until the admin clicks Received (`PUT /handovers/:id/received`). Not wired: customer portal (`/portal`) and crew / editor / customer phone-OTP login still use the browser only; saveShoot / addRole / removeRole / auto-assign travel as documents; P&L screens calculate in the browser. Studio browsers that are signed in never load client links as stubs (so a stub is never saved back to the server).

## Security notes

Passwords: scrypt. Sessions: random tokens, only their hash is stored, revocable, sign-out-everywhere on password reset. Login/admin lockout after 5 wrong attempts; same message for unknown email. Rate limits on sign-up, login, public links. Every body is validated with zod (unknown fields refused on settings), JSON limited to 1 MB, SQL always parameterised, Drive links must be `drive.google.com` / `docs.google.com`, CSV exports neutralise spreadsheet formulas, webhooks verify HMAC signatures with constant-time compare, test gateway and test clock exist **only outside production**.

## Not included (decide later)

* **E-mail sending** — invites and password resets are printed to the server log (and returned as a link in development). Plug a provider into `lib/mailer.ts`.
* **File storage** — by design all photos/videos stay in Google Drive; the app stores links only.
* **Multiple brands under one studio** (Business plan) — the plan flag exists, one brand per studio is implemented.
* **Several servers:** data, locks and payments are safe across servers (they live in PostgreSQL), but the rate limiter and the admin 2-step challenge are kept in each server's memory — behind a load balancer use sticky sessions or move them to Redis. Run the background workers on ONE server (`WA_WORKER=off` on the others) or from an external cron.
* **Real-time push** — the frontend should refresh/poll; notifications are stored for it.

## Connecting the frontend

Each action in `src/lib/store.ts` maps to one call here (e.g. `bookProposal(id)` → `POST /api/v1/proposals/:id/book`, `assignSlot` → `PUT /api/v1/projects/:id/shoots/:eid/slots/:sid/assign`, `recordPayment` → `POST /api/v1/payments`). Send `Authorization: Bearer <token>` from `POST /auth/login`. Errors are `{ "error": "message", "code": "…" }` — show `error` as-is; `402 plan_required` means open Billing.
The proposal screen uses the statuses `viewed / accepted / declined`; the backend sends them, so add them to `ProposalStatus` in the frontend `types.ts` (`"draft" | "sent" | "viewed" | "accepted" | "declined" | "booked" | "expired"`).

## API reference

All paths are under `/api/v1`. Responses are JSON; `204` means done with nothing to return. Everything except "public" needs `Authorization: Bearer <token>`.

**Login & account** — public / signed-in

| Method | Path |
|---|---|
| POST | `/api/v1/auth/signup` |
| POST | `/api/v1/auth/login` |
| POST | `/api/v1/auth/forgot` |
| POST | `/api/v1/auth/reset` |
| GET | `/api/v1/auth/invite/:token` |
| POST | `/api/v1/auth/accept-invite` |
| POST | `/api/v1/auth/logout` |
| GET | `/api/v1/auth/me` |
| POST | `/api/v1/auth/change-password` |

**Sales: leads, proposals, advance** — owner + staff

| Method | Path |
|---|---|
| GET | `/api/v1/leads` |
| POST | `/api/v1/leads` |
| POST | `/api/v1/leads/import` |
| GET | `/api/v1/leads/:id` |
| PATCH | `/api/v1/leads/:id` |
| POST | `/api/v1/leads/:id/status` |
| POST | `/api/v1/leads/:id/restore` |
| DELETE | `/api/v1/leads/:id` |
| GET | `/api/v1/sales/deals` |
| GET | `/api/v1/sales/summary` |
| POST | `/api/v1/sales/deals/:key/remind` |
| GET | `/api/v1/proposals` |
| GET | `/api/v1/proposals/next-number` |
| POST | `/api/v1/proposals` |
| GET | `/api/v1/proposals/:id` |
| PUT | `/api/v1/proposals/:id` |
| DELETE | `/api/v1/proposals/:id` |
| POST | `/api/v1/proposals/:id/send` |
| POST | `/api/v1/proposals/:id/valid-until` |
| PUT | `/api/v1/proposals/:id/advance` |
| POST | `/api/v1/proposals/:id/lose` |
| POST | `/api/v1/proposals/:id/restore` |
| POST | `/api/v1/proposals/:id/book` |

**Projects, shoots, team, payments, footage, editing** — see note

| Method | Path |
|---|---|
| GET | `/api/v1/projects` |
| GET | `/api/v1/projects/:id` |
| PATCH | `/api/v1/projects/:id` |
| POST | `/api/v1/projects/:id/changes` |
| PUT | `/api/v1/projects/:id/advance` |
| POST | `/api/v1/projects/:id/stage` |
| POST | `/api/v1/projects/:id/final-due` |
| POST | `/api/v1/projects/:id/complete` |
| POST | `/api/v1/projects/:id/archive` |
| POST | `/api/v1/projects/:id/restore` |
| DELETE | `/api/v1/projects/:id` |
| GET | `/api/v1/projects/:id/portal-link` |
| POST | `/api/v1/projects/:id/tasks/from-deliverables` |
| POST | `/api/v1/projects/:id/shoots` |
| PUT | `/api/v1/projects/:id/shoots/:eid` |
| DELETE | `/api/v1/projects/:id/shoots/:eid` |
| POST | `/api/v1/projects/:id/shoots/:eid/roles` |
| DELETE | `/api/v1/projects/:id/shoots/:eid/roles/:sid` |
| PUT | `/api/v1/projects/:id/shoots/:eid/slots/:sid/assign` |
| GET | `/api/v1/projects/:id/shoots/:eid/candidates` |
| GET | `/api/v1/projects/:id/shoots/:eid/auto-assign` |
| POST | `/api/v1/projects/:id/shoots/:eid/auto-assign` |
| POST | `/api/v1/projects/:id/shoots/:eid/slots/:sid/respond` |
| GET | `/api/v1/calendar` |
| GET | `/api/v1/team/grid` |
| POST | `/api/v1/calendar/blocks` |
| PUT | `/api/v1/calendar/blocks/:id` |
| DELETE | `/api/v1/calendar/blocks/:id` |
| POST | `/api/v1/me/leave` |
| GET | `/api/v1/me/shoots` |
| GET | `/api/v1/payments` |
| POST | `/api/v1/payments` |
| POST | `/api/v1/projects/:id/payment-request` |
| POST | `/api/v1/projects/:id/release-final` |
| GET | `/api/v1/handovers` |
| POST | `/api/v1/handovers` |
| PUT | `/api/v1/handovers/:id/status` |
| GET | `/api/v1/tasks` |
| POST | `/api/v1/tasks` |
| PUT | `/api/v1/tasks/:id/editor` |
| PUT | `/api/v1/tasks/:id/assign` |
| PUT | `/api/v1/tasks/:id/status` |
| PUT | `/api/v1/tasks/:id/output-link` |
| POST | `/api/v1/tasks/:id/send-to-client` |
| POST | `/api/v1/tasks/:id/units/:u/toggle` |
| POST | `/api/v1/tasks/:id/units/:u/approve` |
| POST | `/api/v1/tasks/:id/approve` |
| POST | `/api/v1/tasks/:id/submit-revision` |
| PUT | `/api/v1/comments/:id/resolve` |

**Office: dashboard, finance, settings, team, catalogues, reminders** — see note

| Method | Path |
|---|---|
| GET | `/api/v1/dashboard` |
| GET | `/api/v1/notifications` |
| POST | `/api/v1/notifications/read-all` |
| GET | `/api/v1/activity` |
| GET | `/api/v1/messages` |
| PUT | `/api/v1/messages/:id/status` |
| GET | `/api/v1/expenses` |
| POST | `/api/v1/expenses` |
| PUT | `/api/v1/expenses/:id/status` |
| DELETE | `/api/v1/expenses/:id` |
| GET | `/api/v1/finance/report` |
| GET | `/api/v1/finance/payouts` |
| PUT | `/api/v1/finance/payouts/paid` |
| GET | `/api/v1/settings` |
| PUT | `/api/v1/settings/brand` |
| PUT | `/api/v1/settings/business` |
| GET | `/api/v1/team/members` |
| POST | `/api/v1/team/members` |
| PUT | `/api/v1/team/members/:id` |
| DELETE | `/api/v1/team/members/:id` |
| POST | `/api/v1/team/members/:id/invite` |
| GET | `/api/v1/team/members/:id/future-work` |
| GET | `/api/v1/catalog/:name` |
| POST | `/api/v1/catalog/:name` |
| PUT | `/api/v1/catalog/:name/:id` |
| DELETE | `/api/v1/catalog/:name/:id` |
| GET | `/api/v1/inquiry-pages` |
| POST | `/api/v1/inquiry-pages` |
| PUT | `/api/v1/inquiry-pages/:id` |
| DELETE | `/api/v1/inquiry-pages/:id` |
| GET | `/api/v1/sheets` |
| POST | `/api/v1/sheets` |
| PUT | `/api/v1/sheets/:id` |
| DELETE | `/api/v1/sheets/:id` |
| POST | `/api/v1/sheets/:id/sync` |
| GET | `/api/v1/reminders` |
| PUT | `/api/v1/reminders/rules` |
| PUT | `/api/v1/reminders/settings` |
| GET | `/api/v1/reminders/jobs` |
| POST | `/api/v1/reminders/jobs/:id/:action` |
| POST | `/api/v1/reminders/test` |
| POST | `/api/v1/reminders/resync` |

**Plans & billing** — owner (plans list public)

| Method | Path |
|---|---|
| GET | `/api/v1/billing/plans` |
| GET | `/api/v1/billing/subscription` |
| POST | `/api/v1/billing/orders` |
| POST | `/api/v1/billing/verify` |
| POST | `/api/v1/billing/test-pay` |
| GET | `/api/v1/billing/purchases` |
| GET | `/api/v1/billing/invoices/:id` |

**Client links (no login)** — public (token is the key)

| Method | Path |
|---|---|
| GET | `/api/v1/public/proposals/:token` |
| POST | `/api/v1/public/proposals/:token/accept` |
| POST | `/api/v1/public/proposals/:token/decline` |
| POST | `/api/v1/public/proposals/:token/changes` |
| GET | `/api/v1/public/review/:token` |
| POST | `/api/v1/public/review/:token/approve` |
| POST | `/api/v1/public/review/:token/changes` |
| POST | `/api/v1/public/review/:token/comments` |
| GET | `/api/v1/public/portal/:token` |
| GET | `/api/v1/public/inquiry/:brand/:page` |
| POST | `/api/v1/public/inquiry/:brand/:page` |

**Platform admin** — platform admin (password + 6-digit code)

| Method | Path |
|---|---|
| POST | `/api/v1/admin/login` |
| POST | `/api/v1/admin/login/verify` |
| GET | `/api/v1/admin/me` |
| POST | `/api/v1/admin/logout` |
| GET | `/api/v1/admin/summary` |
| GET | `/api/v1/admin/studios` |
| GET | `/api/v1/admin/studios/:id` |
| POST | `/api/v1/admin/studios/:id/extend` |
| POST | `/api/v1/admin/studios/:id/plan` |
| POST | `/api/v1/admin/studios/:id/suspend` |
| POST | `/api/v1/admin/studios/:id/unsuspend` |
| POST | `/api/v1/admin/studios/:id/reset-link` |
| POST | `/api/v1/admin/studios/:id/reveal-bank` |
| POST | `/api/v1/admin/studios/:id/delete` |
| GET | `/api/v1/admin/payments` |
| GET | `/api/v1/admin/plans` |
| PUT | `/api/v1/admin/plans/:id` |
| GET | `/api/v1/admin/log` |

**System, webhooks** — public / secret

| Method | Path |
|---|---|
| GET | `/api/v1/health` |
| POST | `/api/v1/jobs/run` |
| GET | `/api/v1/wa/webhook` |
| POST | `/api/v1/wa/webhook` |
| POST | `/api/v1/webhooks/razorpay` |
| POST | `/api/v1/_test/clock` |

Notes: *Projects / Office* groups mix roles — the exact role for each route is in `src/http/routes/*.ts` (`office`, `ownerOnly`, `allow(...)`). Studio routes return `402` when the plan has run out, except Billing and login.
