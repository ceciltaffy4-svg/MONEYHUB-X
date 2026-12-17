# MoneyHub X — MVP Requirements Map

**Status:** Living document · created 17 December 2026
**Authoritative source:** `docs/product-specification/MoneyHubX_Project_V2.6.pdf`
**Supporting guidance:** OpenCode Project Guide; Development Playbook (guidance only — V2.6 wins on conflict)

## 0. How to use this map

- Treats **V2.6** as the source of truth for scope, roles, state machines, financial rules and roadmap
  gates. If an implementation prompt or guide statement conflicts with V2.6, stop and ask the project
  owner rather than silently changing behaviour.
- Covers **Stage 1 — HustlePay MVP only**. Stage 2–4 capabilities are listed in section 12 as
  deferred and must not be built without explicit owner authorisation.
- Every requirement has an ID, its V2.6 reference (section and page), the owning backend module(s)
  and the evidence required to mark it done. Status values: `Not started` · `In progress` · `Done`
  (only with linked test/evidence) · `Deferred` · `Open decision`.
- Table and field definitions in V2.6 §8.2 are authoritative; a separate `schema-map.md` must be
  produced and approved before any migration is generated.
- `[VERIFY]` items are facts that must be confirmed with the official source or a qualified
  professional before relying on them.

---

## 1. Product and scope

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| PRD-01 | HustlePay core loop: client posts a job → selects worker → funds escrow → worker completes and submits proof → client confirms → funds released to worker wallet (less fee) → worker withdraws to M-Pesa → both rate each other | §1.1 p8; §2.1 p10; Two-Page Summary p3 | jobs, escrow, ledger, payments | End-to-end sandbox test covering the full loop | Not started |
| PRD-02 | Build Stage 1 HustlePay MVP: accounts, KYC-lite as permitted, wallet ledger, escrow, M-Pesa sandbox integration, statements, ratings, admin finance reporting, basic fraud/risk rules, push/SMS notifications | §4.1 pp14–15; §19 p45; Playbook p3 | all MVP modules | Release gate checklist (§18 p44) | Not started |
| PRD-03 | Do not build Stage 2–4 features in the MVP; X-Airtime is Stage 3 only and must not be implemented | §4.1 p15; §19 p45; §25 p49; §26 p57 | — | Scope review on every PR | Enforced by policy |
| PRD-04 | Never represent a planned capability as already available | §25.1 p49; Guide §1 | docs, UX | Copy review | Enforced by policy |
| PRD-05 | Fees, funding status, work status, release/refund outcomes and transaction history are shown clearly before confirmation | §3.3 p13; §6.5 p18; §8.5 p24 | mobile, escrow, ledger | UI tests; API returns fee and payout preview | Not started |
| PRD-06 | Platform never spends escrow money for any other purpose; every shilling is traceable in the ledger | §3.3 p13; §6.6 p19 | ledger, escrow | Ledger invariants + reconciliation tests | Not started |

---

## 2. Roles, permissions and KYC

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| ROL-01 | MVP roles: regular user/member, hustler (service provider), client (job poster), admin, customer support agent (limited read-only access to money data) | §5 p16 | auth, users, admin | Role/permission matrix tests | Not started |
| ROL-02 | Principle of least privilege; every permission checked server-side; roles are explicit | §5 p16; §6 p17 | auth, admin | Forbidden-role tests per endpoint | Not started |
| ROL-03 | A person may hold both roles (earn and hire) | §6.1 step 5 p17 | users | Profile/role tests | Not started |
| ROL-04 | Admin login requires strong authentication (password plus second factor) | §6.4 step 1 p18; §15 p41 | auth, admin | Admin 2FA tests | Not started |
| ROL-05 | Sensitive admin decisions above the configured approval limit require two-person approval; both approvers recorded | §9.5 p27; §15 p41 | admin | Two-person approval tests | Not started |
| ROL-06 | Support agents can trace transactions but cannot approve withdrawals or move money | §5 p16 | admin, auth | Role-boundary tests | Not started |
| ROL-07 | KYC tiers: Tier 1 (full name, SMS-verified phone, optional email) unlocks browse/apply/small wallet limits; Tier 2 (national ID/passport, selfie match, DOB, address via provider such as SumSub or local equivalent) unlocks higher limits | §14.3 p40 | users, auth | Tier enforcement tests; vendor decision recorded | Open decision (vendor) |
| ROL-08 | Exact monetary limits per tier set with lawyer and payment partner, not guessed | §14.3 p40 | config | Recorded limit configuration | Open decision |

---

## 3. System flows and UX

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| FLW-01 | Registration/onboarding: three intro screens; name, phone, password (email optional); SMS OTP; until verified the account cannot hold money; user and empty wallet account created in one database transaction; role choice; profile setup | §6.1 p17 | auth, users, devices, ledger | Signup/OTP tests; wallet auto-creation rollback test | Not started |
| FLW-02 | Client flow: post job (title, description, location, budget KES, deadline); applicants apply with message and price; client sees ratings and past jobs; select hustler → job moves to AWAITING_FUNDING; fund by STK Push or wallet → FUNDED; worker notified only after verified funding; worker submits proof; client confirms or disputes; release minus fee; ratings after both rate or rating window closes | §6.2 p17 | jobs, escrow, ledger, payments, notifications | Journey tests for client flow | Not started |
| FLW-03 | Hustler flow: browse jobs by skill/area/budget; apply; accept and work once funded; submit work; wallet credited after confirmation; withdraw to M-Pesa with PIN/biometric confirmation (pending hold finalised or reversed); keep in wallet | §6.3 p17 | jobs, wallet, payments | Journey tests for hustler flow | Not started |
| FLW-04 | Admin flow: dashboard shows new users, active jobs, money in escrow, flagged transactions, open disputes; resolve disputes, approve/suspend accounts; every admin action written to audit log with who/what/when/why | §6.4 p18 | admin | Admin audit tests | Not started |
| FLW-05 | Ratings become visible only after both sides rate or the rating window closes (reduces revenge ratings) | §6.2 step 9 p17 | jobs | Rating visibility tests | Not started |
| FLW-06 | English and Swahili text support from day one, kept in translation files | §3.3 p13; §4.1 p14 | mobile, admin | String files + i18n test | Not started |
| FLW-07 | Name confirmation and scam warnings before sending (MVP) | §4.1 p14; §18 Week 8 p43 | wallet, mobile | UI/API tests | Not started |
| FLW-08 | Verified badge for ID-checked users (deferred to buffer weeks if needed) | §4.1 p14; §18 p44 | users, mobile | Profile badge tests | Not started (buffer) |
| UX-01 | Android-first, works on low-end phones and weak networks; accessible UI states; loading, empty, validation, offline/retry and error states | §3.3 p13; §7.1 p19; Guide §2 | mobile | Device testing; state tests | Not started |
| UX-02 | Eight core screens and design rules: one main action per screen; amount and fee visible before money moves; plain words; large tap targets; clear status badge for every money step; PIN/biometric confirmation for withdrawals | §6.5 p18 | mobile | Screen/flow tests | Not started |
| UX-03 | Brand palette (Hub Green #0B7A4B, Deep Green #075E3A, Mint #E1F3EA, Gold #F5A623, Ink #1C2B24, Surface #F4F7F5, Alert #D64545, Info #2F6FED) and typography; MX mark readable at 48×48 px | §3.4 pp13–14 | mobile, admin | Design tokens | Not started |
| UX-04 | MVP screens: onboarding, job discovery, job detail, post job, applicants, escrow funding status, work submission, confirmation, wallet, statements, notifications, ratings, profile | §6.5 p18; §29 p70+; Guide §2 | mobile | Approved screen map before UI work | Not started |
| UX-05 | Admin web: user/job lookup, flagged items and dispute queue, evidence and resolution workflow, two-person approvals, finance/reconciliation reports, audit history, no direct balance-edit controls | Guide §14; §18 Week 9 p43 | admin | Admin e2e tests | Not started |
| UX-06 | Never display a payment as successful until the backend has verified and committed it; wallet balances/statements come only from backend ledger-derived data | Guide §2; §6.3 p17 | mobile | Client tests; no local balance authority | Not started |

---

## 4. Architecture and API conventions

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| ARC-01 | Modular monolith: one backend deployment with modules `auth`, `users`, `devices`, `ledger`, `wallet`, `jobs`, `escrow`, `scheduler`, `payments`, `reconciliation`, `risk`, `notifications`, `admin` | §7.2 p20; §7.4 p21 | api | Module structure review | Not started |
| ARC-02 | Each module exposes a small internal interface; modules never write directly to another module's tables | §7.2 p20; Guide §3 | api | Boundary/architecture tests | Not started |
| ARC-03 | Approved stack: Node.js 24 LTS, TypeScript 6 strict, NestJS 12, PostgreSQL 18, Redis/Valkey + BullMQ 6, Zod 4 validation, Drizzle ORM + SQL migrations (see ADRs) | §7.1 pp19–20; ADR-002/003/004/005/006 | api, mobile, admin | Tooling present in repo | In progress (backend foundation: Node 24.21, TS 6.0.3, NestJS 12.7.2, Zod 4.6.7, `pg` 8.23.1, Jest 30, oxlint + Prettier, npm workspaces; Drizzle, Redis/BullMQ, mobile/admin pending) |
| ARC-04 | Idempotency for money-affecting requests: per-user key tied to a hash of the request body. Same key + same body → saved result; same key + different body → 422; same key still running → 409; a retry never moves money twice | §7.3 p20; §8.2 p22; Guide §5 | ledger, api middleware | Idempotency tests (three-way rule) | Not started |
| ARC-05 | Object-level authorisation on every endpoint that takes an ID; other users' records return 404; automated ID-swap tests with two users | §15 p40 | all modules | ID-swap test suite | Not started |
| ARC-06 | Validate every request at the boundary; consistent error shapes and appropriate status codes; pagination, filtering and explicit sorting for lists; version public APIs; OpenAPI documentation | Guide §5 | api | Foundation tests; API docs | In progress (foundation: Zod Standard Schema validation via `@Body({ schema })`/`@Query({ schema })`, `/v1` prefix, consistent error envelope, OpenAPI at `/docs` + `/docs/openapi.json`; list pagination/filtering/sorting conventions pending first list endpoint) |
| ARC-07 | Configuration validated at startup via environment variables; health endpoint; structured logging with sensitive-field redaction | Guide §5 | api | Config/logging/health tests | Done (backend foundation: env Zod schema fails fast, `/v1/health/live` + `/v1/health/ready`, Pino JSON logs with request IDs + redaction; unit + e2e tests). Extend the env schema as modules add variables. |
| ARC-08 | Every external payment service sits behind one internal provider interface: `collect`, `payout`, `status`, `verifyCallback` | §12.5 p31 | payments | Adapter interface + mock tests | Not started |
| ARC-09 | PostgreSQL is the system of record; Redis + BullMQ handles delayed escrow timers, callback processing, sweeps, retries and rate limiting | §7.1 pp19–20 | api, scheduler | Integration tests | Not started |
| ARC-10 | Request flow for a money action follows the seven steps in §7.3: idempotency key from client → auth + object ownership + validation → record key/body hash → DB transaction + locks + entries + history → commit → enqueue notifications | §7.3 p20 | api, ledger | Posting workflow tests | Not started |

---

## 5. Database and ledger

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| DAT-01 | Map the complete V2.6 data model before generating migrations; do not invent a simplified single-balance wallet | §8.2 pp21–22; Guide §6 | ledger, all | Approved `schema-map.md` | Not started |
| DAT-02 | Core identity/marketplace tables: `users` (id, phone unique, email, password_hash, status, kyc_level, created_at), `profiles`, `devices`, `auth_events` | §8.2 pp21–22 | users, devices | Migrations + constraint tests | Not started |
| DAT-03 | Core finance tables: `accounts` (id, owner_type, owner_id, type, currency), `account_balances` (account_id, balance, version), `ledger_transactions` (id, kind, reference, idempotency_key unique, status, created_at), `ledger_entries` (id, transaction_id, account_id, direction, amount integer minor units, created_at), `idempotency_keys` (user_id, key, request_hash, status, response_code, response_body, created_at, expires_at; UNIQUE(user_id, key)) | §8.2 pp21–22 | ledger | Migrations + constraint tests | Not started |
| DAT-04 | Account types include `wallet`, `escrow`, `revenue`, `expense`, `mpesa_clearing`, `payout_pending`, `suspense`, plus `provider_fee_expense` and `withdrawal_fee_revenue` | §8.2 p21–22 | ledger | Seed/migration tests | Not started |
| DAT-05 | Marketplace/finance tables: `jobs` (status, selected_hustler_id, funding_expires_at, auto_release_at, revision_count), `job_state_history`, `applications`, `escrows` (no status column; state lives in `jobs.status`), `payments` (provider, direction, phone, amount, expected_amount, provider_ref, status, expires_at, attempts; UNIQUE(provider, provider_ref)), `ratings`, `disputes` (resolution, split_percent, resolved_by, second_approver) | §8.2 p22 | jobs, escrow, payments, admin | Migrations + constraint tests | Not started |
| DAT-06 | Operations tables: `provider_events` (append-only raw callbacks), `risk_flags`, `admin_approvals`, `audit_logs` | §8.2 p22 | payments, risk, admin | Migrations + tests | Not started |
| DAT-07 | Money stored as integers in minor units (never floating point) | §8.3 p22 | ledger, all | Lint/type + unit tests | Not started |
| DAT-08 | `ledger_entries` immutable: no UPDATE or DELETE, enforced with database permissions/triggers | §8.3 p23 | ledger, DB roles | DB permission/trigger tests | Not started |
| DAT-09 | Balanced transactions: debits equal credits per transaction, enforced by database check/deferred constraint | §8.3 p23 | ledger | Constraint tests | Not started |
| DAT-10 | No negative spendable wallet balances: lock `account_balances` row when spending, then check balance; platform clearing/revenue accounts update by delta without balance lock | §8.3 p23 | ledger | Concurrency + insufficient-funds tests | Not started |
| DAT-11 | Balances are a derived cache; entries are the truth; nightly job verifies `account_balances` against the sum of entries; differences fixed with an adjusting entry, never by editing a balance | §8.3 p23; §9.4 p26 | ledger, reconciliation | Recon check tests | Not started |
| DAT-12 | `jobs.status` is the single lifecycle state; every change writes `job_state_history` in the same transaction as ledger entries | §8.3 p23 | jobs, escrow | Transactional history tests | Not started |
| DAT-13 | Provider reference unique per provider; duplicate callbacks harmless | §8.2 p22; §8.3 p23 | payments | Duplicate callback tests | Not started |
| LED-01 | Posting workflow: authenticate + object-level permission → validate amount/currency/type/state/idempotency → DB transaction + lock accounts in consistent order → business rules/balance check → write ledger transaction + balanced entries → write state history + idempotency result → commit, then enqueue notifications | §7.3 p20; Guide §7 | ledger | Posting service tests | Not started |
| LED-02 | No feature writes directly to a balance field to create, release, refund or withdraw money; all value movement goes through the reviewed ledger posting service | Guide §6; Playbook p6 | all modules | Architecture review; no balance writes outside ledger | Not started |
| LED-03 | Corrections use compensating/reversal entries with an audit trail; never edit or delete posted entries | §8.1 p21; Guide §6 | ledger | Reversal tests | Not started |
| LED-04 | Worked examples implemented and tested: M-Pesa pay-in → escrow; release to wallet + fee; withdrawal request → payout_pending; payout success (payout_pending → mpesa_clearing + withdrawal_fee_revenue); provider fee expense; payout failure returns to wallet; full refund; 60/40 split with fee on worker share only; late payment to known payer wallet (suspense if unknown) | §8.4 pp23–24 | ledger | One test per worked example with debit/credit assertions | Not started |
| LED-05 | Accounting identity holds: `mpesa_clearing = wallets + escrows + payout_pending + suspense + (revenue − expenses)` | §8.4 p24; §9.4 p26 | ledger, reconciliation | Invariant test | Not started |
| LED-06 | Fee rule: computed in minor units at release on amount released; rounded to whole shilling half-up; remainder stays with worker; full refund carries no fee; split charges fee on released share only; fee, payout amount and expected time shown before confirmation | §8.5 p24 | ledger, escrow | Fee/rounding tests incl. smallest amounts | Open: confirm rounding with M-Pesa rules `[VERIFY]` |
| LED-07 | Wallet account auto-created for a user in the same transaction as user creation (a user never exists without a wallet) | §6.1 step 4 p17; §18 p43 | users, ledger | Signup transaction test | Not started |
| LED-08 | Ledger unit/integration tests: balanced postings for every posting type; insufficient funds; concurrent withdrawals/transfers against same account; duplicate/changed-body/in-progress idempotency; rollback on mid-write failure; reversal/refund preserves history; fee and rounding incl. smallest supported amounts | Guide §7; Playbook p6 | ledger | Test suite + human review | Not started |

---

## 6. Escrow engine

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| ESC-01 | Job/escrow states and only the allowed transitions: OPEN, AWAITING_FUNDING, FUNDED, IN_PROGRESS, SUBMITTED, COMPLETED (terminal), DISPUTED, REFUNDED (terminal), RESOLVED_SPLIT (terminal), CANCELLED (terminal); any other transition rejected | §6.7 p19; §9.3 pp25–26 | jobs, escrow | State-machine tests for every valid/invalid transition | Not started |
| ESC-02 | OPEN → AWAITING_FUNDING when client selects hustler (no money moved); OPEN → CANCELLED when client closes job | §9.3 p25 | jobs | Transition tests | Not started |
| ESC-03 | AWAITING_FUNDING → FUNDED on verified payment (STK Push or wallet): payer wallet or `mpesa_clearing` to escrow; worker not told funds are secured until verified funding committed | §9.3 p25; §6.2 step 5 p17 | escrow, ledger, payments | Funding tests | Not started |
| ESC-04 | Funding window (start value 24 hours): when it ends → OPEN or CANCELLED (no money moved); late payment follows §9.6 | §9.3 p25; §18 p44 | scheduler, escrow | Timer tests; late payment tests | Open: starting value |
| ESC-05 | FUNDED → IN_PROGRESS when hustler starts; no money moved | §9.3 p25 | jobs | Transition tests | Not started |
| ESC-06 | FUNDED → REFUNDED when hustler declines, both agree to cancel, or hustler never starts by start deadline: escrow → client wallet, no fee | §9.3 p25 | escrow, ledger, scheduler | Cancellation/start-deadline tests | Not started |
| ESC-07 | FUNDED or IN_PROGRESS → DISPUTED when either side raises a dispute; escrow frozen, timers paused | §9.3 p25; §9.5 p27 | escrow, admin | Dispute freeze tests | Not started |
| ESC-08 | IN_PROGRESS → SUBMITTED when hustler submits proof; SUBMITTED → IN_PROGRESS on client revision request, capped at 2 revisions, deadline extended | §9.3 p26 | jobs | Revision cap tests | Open: starting value |
| ESC-09 | IN_PROGRESS → REFUNDED on mutual cancellation (escrow → client, no fee) | §9.3 p26 | escrow | Transition tests | Not started |
| ESC-10 | SUBMITTED → COMPLETED on client confirm: escrow → hustler wallet + platform revenue; SUBMITTED → COMPLETED via auto-release after auto-release period (start 3 days) with no dispute; timer re-checks state under lock and is idempotent/retry-safe (duplicate execution never pays twice) | §9.3 p26; §9 p25; Guide §9 | escrow, scheduler, ledger | Auto-release, duplicate timer, race tests | Open: starting value |
| ESC-11 | SUBMITTED → DISPUTED when either side disputes before release; escrow frozen | §9.3 p26 | escrow | Transition tests | Not started |
| ESC-12 | DISPUTED → COMPLETED (admin full release; escrow → hustler + revenue), DISPUTED → REFUNDED (admin full refund; no fee), DISPUTED → RESOLVED_SPLIT (hustler share with fee on share only + client share) | §9.3 p26; §9.5 p27 | admin, escrow, ledger | Dispute resolution tests | Not started |
| ESC-13 | Each transition is one database transaction: state change + ledger entries + `job_state_history` succeed or fail together | §9.3 p26 | escrow, ledger | Rollback tests | Not started |
| ESC-14 | Dispute process: either side raises with reason (from FUNDED/IN_PROGRESS/SUBMITTED); evidence uploaded within set window (e.g. 72 hours); admin reviews; reasoned outcome recorded in audit log; users see outcome and short explanation; repeated disputes trigger review | §9.5 p27; §18 p43 | admin, escrow, notifications | Dispute workflow tests | Not started |
| ESC-15 | Dispute outcomes above the configured approval limit require a second authorised admin; both approvals recorded | §9.5 p27; §15 p41 | admin | Two-person approval tests | Open: approval limit |
| ESC-16 | Timers run as delayed BullMQ jobs; each timer re-checks state under lock before acting; auto-release paused while dispute is open | §9.3 p26 | scheduler | Timer + race + pause tests | Not started |

---

## 7. Payments (M-Pesa sandbox), callbacks and payouts

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| PAY-01 | M-Pesa building blocks: STK Push for escrow funding/wallet top-up; C2B as alternative pay-in (wrong reference → suspense); B2C payouts with result and timeout notifications; transaction status/reversal for reconciliation, confirmation and fixes | §9.2 p24 | payments | Adapter tests with mocked sandbox | Not started |
| PAY-02 | Provider-specific logic behind the `PaymentProvider` adapter interface (`collect`, `payout`, `status`, `verifyCallback`) | §12.5 p31 | payments | Interface + mock adapter tests | Not started |
| PAY-03 | Callback pipeline: (1) dedicated public route with own rate limit, secret in URL path and source-IP allowlist (Daraja) or signature (gateways); (2) store raw payload in `provider_events` then reply quickly; (3) queue job keyed by provider reference with retries/backoff; (4) lock `payments` row, stop if final; (5) confirm via status query and compare amount, phone, reference with stored request; (6) post ledger entries + mark payment final in one DB transaction; (7) notify only after commit; (8) sweeper every few minutes for pending past expected callback time; (9) late/duplicate/orphan handling | §9.6 p27; §9.2 pp24–25 | payments, scheduler, ledger | Callback pipeline tests: valid, duplicate, forged/invalid, out-of-order, delayed, lost-callback recovery | Not started |
| PAY-04 | Never trust a mobile client or an unverified callback to declare a payment successful | §9.6 p27; Guide §10 | payments, mobile | Security tests | Not started |
| PAY-05 | Late/duplicate/orphan: money that arrived is never auto-rejected; a verified payment that cannot fund its job (cancelled, expired, already funded) is credited to payer wallet if payer known, else to `suspense`; flagged for review and payer notified | §9.6 p27; §8.4 step 6 p24 | payments, ledger, risk | Late payment/suspense tests | Not started |
| PAY-06 | Payout safety: wallet debited into `payout_pending` while unresolved; handle result and timeout notifications; **a timeout is not proof of failure** — refund wallet only after failure confirmed; reversal on confirmed failure | §6.3 step 5 p17; §8.3–8.4 pp22–24; §9.6 p27 | payments, ledger, scheduler | Success/failure/timeout/reversal tests | Not started |
| PAY-07 | Payments record fields: provider, direction, phone, amount, expected_amount, provider_ref, status, expires_at, attempts; UNIQUE(provider, provider_ref); STK prompt expiry tracked | §8.2 p22; §9.2 p24 | payments | Migration + expiry tests | Not started |
| PAY-08 | Sandbox only: no live credentials, no real payouts or customer funds from development; document callback verification assumptions for human review before implementation | §9.2 p25; Guide §10 | payments | Env guard + review record | Not started |
| PAY-09 | Status sweeper settles pending payments as successful, failed or expired when callbacks are lost | §9.6 p27 | scheduler, payments | Sweeper tests | Not started |

---

## 8. Reconciliation, fees and financial controls

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| REC-01 | Daily reconciliation checks: (1) ledger integrity (debits = credits, no changed/deleted entries) → stop money movement + alert; (2) provider report line matches exactly one payments row (amount + reference) → alert/query status; (3) ledger `mpesa_clearing` balance vs provider reported balance → alert, circuit breaker above threshold; (4) solvency; (5) stale items (payments pending too long, payouts in payout_pending too long, uncleared suspense) → query status/assign; (6) balance cache equals sum of entries | §9.4 p26 | reconciliation | Reconciliation test suite | Not started |
| REC-02 | Solvency check: provider balance ≥ wallets + escrows + payout_pending + suspense; critical alert and pause payouts on failure | §9.4 p26 | reconciliation | Solvency tests | Not started |
| REC-03 | Circuit breaker pauses affected money operations (withdrawals/payouts) when ledger and provider disagree beyond configured threshold | §9.4 p26; §15 p41 | reconciliation | Injected-mismatch test | Open: threshold |
| REC-04 | Revenue left in the float is swept to the company account on a schedule as a recorded ledger transaction | §9.4 p26 | reconciliation, ledger | Sweep transaction test | Not started |
| REC-05 | Suspense account for verified money that cannot yet be attributed/applied, with review and resolution workflow | §9.4 p26; §9.6 p27 | reconciliation, admin | Suspense review tests | Not started |
| REC-06 | Unresolved items tracked explicitly; never silently force balances to match; any adjustment is an explicit, reviewed compensating transaction with audit history | §9.4 p26; Guide §11 | reconciliation, ledger, admin | Review/no-silent-adjustment tests | Not started |

---

## 9. Risk rules, notifications and admin

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| RSK-01 | New-account limit: account under 7 days old trying large amounts → hold for review; lower limits until verified | §10.1 p28 | risk | Rule unit tests | Not started |
| RSK-02 | Amount vs history: more than 5× average only when at least 5 past transactions exist → flag + extra confirmation | §10.1 p28 | risk | Rule unit tests | Not started |
| RSK-03 | Velocity: more than N withdrawals or funding attempts in M minutes → temporary block + flag | §10.1 p28 | risk | Rule unit tests | Not started |
| RSK-04 | Fund, release, withdraw loop: money in and out within minutes with minimal real work → flag possible money laundering/self-dealing | §10.1 p28 | risk | Rule unit tests | Not started |
| RSK-05 | Same device or phone on both sides of a job → flag possible fake job | §10.1 p28 | risk, devices | Rule unit tests | Not started |
| RSK-06 | Repeated failed PINs/OTPs → lock and notify | §10.1 p28 | risk, auth | Rule tests | Not started |
| RSK-07 | Dispute pattern: high share of disputes for one user → review account | §10.1 p28 | risk | Rule tests | Not started |
| RSK-08 | Rules engine first: configurable, deterministic, explainable, testable; a risk flag may review/restrict/require confirmation but must never create, release, refund or move money | §10.1 p28; Guide §13 | risk | Policy tests; no ledger write path from risk | Not started |
| RSK-09 | Risk events logged and reviewable in admin; a human can clear or confirm each flag | §10.1 p28; §18 p43 | risk, admin | Admin review tests | Not started |
| NTF-01 | Notifications (SMS/push) for key events: hire, funding, submission, payout; queued only after successful DB commits and deduplicated | §6.2 p17; §18 p43; Guide §13 | notifications | Outbox/queue tests; failure does not corrupt transactions | Not started |
| ADM-01 | Admin: approve/suspend accounts, view transactions, resolve disputes, view analytics, manage settings; flagged items; permission-checked, reason-coded and audited actions | §5 p16; §6.4 p18; Guide §13 | admin | Permission + audit tests | Not started |
| ADM-02 | Basic finance report: fees, escrow held, provider costs, reconciliation status | §18 Week 9 p43 | admin, reconciliation | Report tests | Not started |

---

## 10. Security, privacy and compliance

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| SEC-01 | Strong authentication: OTP at signup; short-lived access tokens; refresh-token rotation; withdrawal PIN separate from login and never sent by SMS; lockout after repeated failures | §15 p40 | auth, devices | Auth/session tests | Not started |
| SEC-02 | Hash passwords with Argon2id or bcrypt (min length); never log or email passwords | §15 p40 | auth | Hashing tests | Not started |
| SEC-03 | HTTPS everywhere; encrypt sensitive fields (ID numbers, tokens) at rest; keep keys outside code | §15 p40 | api, infra | Config/crypto tests | Not started |
| SEC-04 | No secrets in repository; environment variables or secret manager; rotate keys; separate sandbox and production keys | §15 p40 | infra, api | Secret scan in CI | Not started |
| SEC-05 | API protection: input validation, per-endpoint rate limiting (auth, OTP, funding, withdrawal, callbacks, sensitive admin), CORS rules, injection protection, OWASP API Security Top 10 review | §15 p40; Guide §12 | api | Security test suite | Not started |
| SEC-06 | Object-level authorisation with shared ownership check; other users' records return 404; automated ID-swap tests with two users | §15 p40 | api | ID-swap tests | Not started |
| SEC-07 | Webhook security: secret in callback path, approved source IPs, strict body checks, verify signatures where offered, confirm Daraja callbacks by status query before crediting, compare amount/phone/reference | §15 p40; §9.2 pp24–25 | payments | Callback security tests | Not started |
| SEC-08 | Mobile security: tokens in platform secure storage (Keystore/Keychain); optional biometric lock; rooted-device detection for high-risk actions | §15 pp40–41 | mobile | Mobile security tests | Not started |
| SEC-09 | SIM-swap controls: withdrawals only to verified registered number; lower limits and 24-hour delay after new device, changed number or PIN reset; alert on every withdrawal | §15 p41; §18 p44 | auth, devices, payments | Cooling-off tests | Open: starting value |
| SEC-10 | Access control: role-based, least privilege, admin strong 2FA, separate staff/customer environments, two-person approval above limit | §15 p41 | admin, api | RBAC tests | Not started |
| SEC-11 | Immutable audit log of admin and money actions with before/after values; avoid personal data in application logs | §15 p41 | admin, api | Audit tests; log redaction tests | In progress (foundation: request/error log redaction tests; immutable admin/money audit log not started) |
| SEC-12 | Daily automated database backups; test restore at least monthly; document recovery time | §15 p41 | infra | Restore test record | Not started |
| SEC-13 | Dependency scanning, code review of money paths, ID-swap tests, independent penetration test before public launch | §15 p41 | CI, process | CI config; pre-launch report | Not started |
| SEC-14 | Incident response plan (detect, contain, investigate, notify, learn) | §15 p41 | ops | Runbook | Not started |
| SEC-15 | Privacy by design: collect only what is needed, explain why, allow view/delete where law allows, set retention periods | §15 p41 | users, ops | Policy + API tests | Not started |
| SEC-16 | Transaction monitoring: sanctions screening `[VERIFY]`, suspicious-activity detection via risk rules with human review, record retention per law `[VERIFY]` | §14.3a p40 | risk, ops | Review records | Not started |

---

## 11. Delivery, operations and release gates

| ID | Requirement | V2.6 reference | Modules | Required evidence | Status |
|---|---|---|---|---|---|
| DEL-01 | Weeks 0–1: repo, CI, PostgreSQL, migrations, register/login, OTP via SMS provider, JWT + refresh tokens, English/Swahili text files, `devices` and `auth_events` tables | §18 p43 | api, mobile | Scaffold, auth tests, env docs | In progress (repo scaffold, requirements map, backend foundation: workspace, CI workflow, env validation, health, logging, errors, OpenAPI, tests, docs; PostgreSQL migrations, auth, OTP, JWT, devices/auth_events and i18n files pending) |
| DEL-02 | Week 2: ledger core — accounts incl. payout_pending/suspense/fee accounts, account_balances, ledger_transactions, ledger_entries, `postTransaction()` with balance check + locking, per-user idempotency keys with request hash | §18 p43 | ledger | Unit/integration tests | Not started |
| DEL-03 | Week 3: wallet — auto-create at signup, balance and statement endpoints, monthly income/spending summary, wallet-to-wallet transfer with limits, wallet screens | §18 p43 | wallet, mobile | Statement/limit/ownership tests | Not started |
| DEL-04 | Week 4: jobs and profiles — post, browse/filter, apply, select hustler, profiles, `job_state_history`, KYC vendor choice | §18 p43 | jobs, users | Lifecycle tests | Not started |
| DEL-05 | Week 5: escrow engine — state machine, timers, capped revisions, mutual cancellation, split resolution, disputes from three states, fund from wallet, release, refund, fee rule | §18 p43 | escrow, scheduler, ledger | Allowed/forbidden transition tests | Not started |
| DEL-06 | Week 6: M-Pesa in (sandbox) — STK Push, callback pipeline, payments table, sweeper, late-payment/suspense rule | §18 p43 | payments, scheduler | Sandbox callback tests | Not started |
| DEL-07 | Week 7: M-Pesa out + reconciliation — B2C with payout_pending, result/timeout callbacks, reversal, reconciliation v2, solvency, circuit breaker | §18 p43 | payments, reconciliation | Payout/reconciliation tests | Not started |
| DEL-08 | Week 8: ratings, notifications, risk rules v1 (new-account limits, velocity, failed PIN, shared device), name confirmation and scam warnings | §18 p43 | jobs, notifications, risk | Rule + notification tests | Not started |
| DEL-09 | Week 9: admin dashboard and disputes — user/job management, flagged items, dispute resolution with two-person approval and audit log, basic finance report | §18 p43 | admin | Admin tests | Not started |
| DEL-10 | Week 10: hardening — OWASP API Top 10, ID-swap tests, SIM-swap controls, rate limits, backups + restore test, error monitoring, performance, KYC Tier 2 if vendor ready | §18 p43 | all | Checklist + restore evidence | Not started |
| DEL-11 | Week 11: closed beta readiness — 20–30 invited users, low limits, daily manual monitoring, only after legal go-ahead and approved production credentials; target 30+ funded jobs and zero unexplained ledger differences | §18 p43 | ops | Go/no-go evidence | Not started |
| DEL-12 | Week 12: learn and decide; weeks 13–14 buffer for verified badge, provider-cost detail, KYC Tier 2 | §18 pp43–44 | — | Written decision | Not started |
| GATE-01 | Pre-beta gates: production credentials approved for STK Push and B2C; written legal go-ahead; zero unexplained ledger differences across sandbox runs with circuit breaker tested; restore test passed and ID-swap tests green | §18 p44 | ops, legal | Gate checklist signed | Not started |
| GATE-02 | Launch gates per Playbook: partner/production approvals, legal/regulatory sign-off, financial controls, independent security review, beta controls | Playbook p9 | ops | Evidence file | Not started |
| OPS-01 | Observability: structured logs, Sentry, uptime checks, queue depth, callback failures, reconciliation alerts | §7.1 p20; Guide §18 | infra | Monitoring configured + alerts tested | In progress (foundation: structured Pino JSON logs with request IDs + redaction, health probes; Sentry, uptime checks, queue/callback/reconciliation alerts pending) |
| OPS-02 | Runbooks: local development, migrations, queue recovery, payment sandbox troubleshooting, reconciliation, incident escalation | Guide §18 | docs | Runbooks committed | Not started (local run/test instructions now in README; operational runbooks pending) |
| OPS-03 | Documentation: README, ADRs, env var reference, API docs, test commands, decision log | Guide §18 | docs | Docs audit | In progress (README how-to-run, ADRs incl. foundation notes, `.env.example` active/reserved vars, OpenAPI docs, test commands; module docs and runbooks pending) |
| DEV-01 | OpenCode workflow: one bounded task at a time; plan + assumptions before code; tests, migrations, docs and diff summary with every feature; human review of money paths | Guide §20; Playbook p7 | process | PR history | In progress (bounded backend-foundation task with tests, docs and diff summary on `main`; branch protection/PR review not yet enabled on the remote) |

### 11.1 Weeks 0–1 external approvals (tracked separately)

| ID | Requirement | V2.6 reference | Status |
|---|---|---|---|
| APR-01 | Business registration, paybill/till, Daraja production request including B2C, KYC vendor shortlist, lawyer consultation — applications submitted; status checked weekly | §18 p43; Playbook p9 | Not started (owner/external) |
| APR-02 | Written legal go-ahead before any live-money beta | §18 p44 | Not started (owner/external) |

---

## 12. Deferred stages (do not build in the MVP)

| Stage | Capabilities | V2.6 reference | Status |
|---|---|---|---|
| Stage 2 | Bank deposits/payouts through partners, personal and business expense/revenue tracking, budgets, statement import, savings goals (no interest), chama tools, payment links/QR, auto-split to goals, proof-of-income statements, repeat bookings, crew jobs, financial education, safer deals, family wallets, split bills, referral rewards, low-data mode, shop QR, spending insights, KYC Tier 3 | §4.1 p15; §11 p29; §19 p45 | Deferred |
| Stage 3 | More Kenyan cities and selected African markets, business accounts, licensed partner products, invoices, accountant access, bank data aggregation, micro-loans, interest-bearing savings via licensed partner, **X-Airtime pilot** (own gates: signed telecom/payment partner, legal approval, transparent valuation, full records, fraud controls) | §4.1 p15; §19 p45; §25 p49+ | Deferred (X-Airtime Stage 3 only) |
| Stage 4 | Multi-currency, international transfers, cards, virtual IBANs/SWIFT, digital assets, developer APIs, enterprise | §4.1 p15; §19 p45; §26 p57 | Deferred |

---

## 13. Open decisions and `[VERIFY]` register

| ID | Item | V2.6 starting value / status | Owner | Needed by |
|---|---|---|---|---|
| DEC-01 | Funding window | 24 hours (starting value) | Owner | Before Week 5 |
| DEC-02 | Auto-release period | 3 days (test 3–7) | Owner | Before Week 5 |
| DEC-03 | Revision cap | 2 | Owner | Before Week 5 |
| DEC-04 | Refund fee | No fee on full refund | Owner | Before Week 5 |
| DEC-05 | Split fee | Fee on released share only | Owner | Before Week 5 |
| DEC-06 | Platform fee % | Illustrative 5–10%, to be tested | Owner | Before Week 5 / escrow |
| DEC-07 | Fee rounding | Whole shilling, half up, remainder to hustler `[VERIFY]` M-Pesa whole-shilling rule | Owner + provider check | Before Week 2 fee tests |
| DEC-08 | Two-person approval limit | Owner's choice | Owner | Before Week 9 |
| DEC-09 | Cooling-off after device/number change | 24 hours with lower limits | Owner | Before Week 10 |
| DEC-10 | Circuit-breaker threshold | Owner's choice | Owner | Before Week 7 |
| DEC-11 | Idempotency key retention | 24–48 hours | Owner | Before Week 2 |
| DEC-12 | KYC vendor (Tier 2) | Shortlist Weeks 0–1; decide before Week 5 | Owner | Week 5 |
| DEC-13 | Team roles, repo owner, reviewers / CODEOWNERS | Not yet decided | Owner | Before second contributor |
| VER-01 | Whether Daraja callbacks are signed and published source IPs; STK Push expiry and result codes | `[VERIFY]` | Owner / provider docs | Before Week 6 |
| VER-02 | Whether M-Pesa amounts must be whole shillings and per-transaction limits | `[VERIFY]` | Owner / provider docs | Before ledger fee tests |
| VER-03 | B2C eligibility, approval path, result and timeout behaviour, tariffs | `[VERIFY]` | Owner / provider docs | Before Week 7 |
| VER-04 | Whether holding customer balances needs CBK authorisation or a licensed partner | `[VERIFY]` | Owner + lawyer | Before beta |
| VER-05 | Kenya Data Protection Act cross-border transfer conditions for Frankfurt/EU hosting | `[VERIFY]` | Owner + lawyer | Before real customer data |
| VER-06 | All X-Airtime legal, telecom-partner and tax points (Stage 3 only) | `[VERIFY]` | Owner | Not in MVP |

---

## 14. Source document alignment

- Product-derived requirements: MoneyHub X Project Documentation & Execution Plan **v2.6** —
  product scope (§4), roles (§5), flows (§6), architecture (§7), database/ledger (§8), payments,
  escrow and disputes (§9), risk rules (§10), money rails (§12), compliance/KYC (§14), security and
  privacy (§15), revenue (§16), KPIs (§17), 12-week plan and gates (§18), roadmap (§19), partners and
  costs (§20), X-Airtime (§25), global vision (§26).
- Implementation guidance (prompt workflow, repo layout, stack recommendations, PR habits) comes
  from the OpenCode Project Guide and Development Playbook; these are guidance, not mandatory V2.6
  requirements. Recorded technology choices live in `docs/architecture/decisions.md`.
- This map does not authorise handling real customer funds, live provider credentials or production
  data. Sandbox/synthetic data only until the V2.6 launch gates are independently satisfied.
