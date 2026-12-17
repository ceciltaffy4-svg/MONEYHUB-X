# Architecture decision log

This file records the team's final technology and architecture choices, as required by the
OpenCode Project Guide (Section 3) and the Development Playbook ("agree and record the final
choices before scaffolding").

V2.6 is the source of truth for product scope, state transitions, financial rules and roadmap gates.
Recommendations in the guide and playbook are development guidance, not mandatory V2.6 requirements.

**Status values:** `Accepted` (owner-approved) · `Proposed` (awaiting owner confirmation) · `Open`
(not yet decided) · `Superseded`

**Version and compatibility evidence:** package versions and engine/peer ranges below were checked
directly against the npm registry and provider documentation on **17 December 2026**. Pin exact
versions in the lockfile when the first application task is implemented; re-check ranges when
upgrading.

---

## ADR-001 — Architecture style: modular monolith

- **Status:** **Accepted** (confirms the V2.6 section 7.2 recommendation)
- **Date:** 2026-12-17
- **Source:** V2.6 sections 7.2, 7.4; Guide section 3
- **Decision:** One backend deployment with strict internal module boundaries. No microservices in
  the MVP.
- **Modules:** `auth`, `users`, `devices`, `ledger`, `wallet`, `jobs`, `escrow`, `scheduler`,
  `payments` (M-Pesa adapter), `reconciliation`, `risk`, `notifications`, `admin`.
- **Rules:** Each module exposes a small internal interface. Modules never write to another module's
  tables directly. Ledger postings, escrow transitions and state history are written in one database
  transaction.
- **Scaling path:** Scale the single API horizontally (stateless, shared state only in PostgreSQL and
  Redis), run the BullMQ worker as a separate process, then scale PostgreSQL vertically and add read
  replicas for reporting. Extract a module into its own service only when evidence justifies it.
- **Deferred:** `xairtime` is Stage 3 only and must not be built in the MVP.

---

## ADR-002 — Backend runtime, language and core libraries

- **Status:** **Accepted** (NestJS confirmed by owner; supporting library choices selected by
  OpenCode for compatibility, scaling and security on 17 December 2026)
- **Source:** V2.6 sections 7.1, 7.3, 7.4, 8, 15; Guide sections 3, 5, 7, 12

| Concern | Choice | Verified version | Why this option |
|---|---|---|---|
| Runtime | **Node.js 24 LTS** ("Krypton"), pinned to `>=24.21 <25` | 24.21.0 installed locally; 24.24.0 current 24 LTS | Supported by every chosen tool, already installed. Node 26 LTS exists but is not required. |
| Language | **TypeScript 6.0.x** (strict mode), pinned `~6.0` | 6.0.x; latest overall is 7.0.2 | **Do not jump to TypeScript 7 yet:** `@nestjs/swagger@12` peers `^5.5 \|\| ^6`, `ts-jest@29` peers `<7`, and `@nestjs/cli@12` bundles `typescript@~6.0.2`. TS 6 is the highest version compatible with the whole toolchain. |
| Framework | **NestJS 12** (ESM), Express adapter | `@nestjs/core` 12.7.2, `@nestjs/platform-express` 12.7.2 | Owner-selected. v12 is ESM and requires Node >= 20. Express is the default adapter with the widest ecosystem compatibility. |
| Package manager | **npm workspaces**, single lockfile | npm 11.19.0 | Already installed; avoids pnpm/yarn symlink and hoisting friction with Metro/Expo on Windows. |
| Validation + shared contracts | **Zod 4** in `packages/shared`, used through NestJS 12's built-in `StandardSchemaValidationPipe` and `@nestjs/swagger`'s Standard Schema OpenAPI converter | `zod` 4.6.7, `@nestjs/common` 12.7.2, `@nestjs/swagger` 12.1.3 | NestJS 12 validates Standard Schema natively, so Zod schemas produce both runtime validation and OpenAPI docs **and** are reusable by the mobile and admin apps. Do **not** use `nestjs-zod@5.6`: its peer range stops at NestJS/common 11 and swagger 11. |
| Database | **PostgreSQL 18** (managed), integer minor units, `BIGINT` for amounts | Render default 18 | ACID transactions, `SELECT … FOR UPDATE`, CHECK / UNIQUE / deferred constraints, triggers to block UPDATE/DELETE on ledger entries. |
| DB access + migrations | **Drizzle ORM 0.45** + **drizzle-kit 0.31** + `pg` (node-postgres) 8.23, with **plain SQL migration files committed and human-reviewed** | `drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11, `pg` 8.23.1 | Explicit SQL semantics, `.for('update')` row locks for ledger posting, parameterised queries by default, no native/query-engine binary. All constraints and append-only triggers are written in reviewable SQL. Ledger queries may use raw SQL via `sql` templates. **Backend foundation note:** only `pg` is installed now for the connection pool (`DatabaseService`); Drizzle ORM and drizzle-kit are added in the schema-map/migrations task so the lockfile reflects only what is actually used. |
| Auth tokens | `@nestjs/jwt` 12 access tokens (short-lived); opaque refresh tokens stored **hashed** in PostgreSQL with rotation, reuse detection and revocation | `@nestjs/jwt` 12.0.5 | Refresh tokens can be revoked server-side; access tokens stay stateless for horizontal scaling. |
| Password / PIN / OTP hashing | **Argon2id** via `@node-rs/argon2` (prebuilt binaries for win32-x64 and linux-x64-gnu) | 2.2.2 | Memory-hard and OWASP-recommended; no node-gyp build step on Windows. Withdrawal PIN is a separate Argon2id hash, never sent by SMS. OTPs stored hashed with expiry and attempt limits. |
| Config | `@nestjs/config` 12 + Zod schema validated at bootstrap (fail fast) | 12.1.1 | Invalid or missing configuration stops the app before serving traffic. |
| Logging | `nestjs-pino` 5.3 + `pino` 10.4 with request IDs and redaction paths | 5.3.2 / 10.4.0 | Structured JSON logs, low overhead, explicit redaction of secrets, tokens, PINs, OTPs and payment payload fields. |
| Rate limiting | `@nestjs/throttler` 6.8 with Redis-backed storage | 6.8.0 | Shared counters work across multiple API instances; per-endpoint limits for auth, OTP, funding, withdrawals, callbacks and sensitive admin actions. |
| API docs | `@nestjs/swagger` 12.1 → OpenAPI 3 document; non-production UI or auth-gated | 12.1.3 | Documented contracts for mobile, admin and the admin client generator. |
| Queue / delayed jobs | `@nestjs/bullmq` 12 + `bullmq` 6.7 + `ioredis` 6.2 on managed Redis/Valkey with **`maxmemory-policy noeviction`**, private network + TLS | 12.0.2 / 6.7.15 / 6.2.0 | Delayed escrow timers, callback processing, status sweeper, retries with backoff. Persistent TCP connection is required; do not use request-billed serverless Redis for BullMQ. |
| Tests | **Jest 30 + ts-jest 29.4** + `supertest` 7.3; real-PostgreSQL tests gated by `TEST_DATABASE_URL` (CI service container) | 30.5.2 / 29.4.15 / 7.3.2 | ts-jest supports TypeScript 6 and emits decorator metadata that NestJS DI needs (Vitest would need extra SWC wiring). Jest runs in ESM mode via Node `--experimental-vm-modules`. CI uses a `postgres:18` GitHub Actions service container rather than Testcontainers, so no Docker daemon is required on the runner or local machine; `@testcontainers/postgresql` is not installed. Real PostgreSQL tests cover row-locking, constraints and rollback from the ledger task onward. |
| Lint / format | **oxlint 1.98** + **Prettier 3.10** (no ESLint, no Biome) | 1.98.0 / 3.10.3 | oxlint is fast, zero-config-ish and covers TypeScript, unicorn, import, node, promise and jest rules; correctness = error, suspicious = warn, with two narrow rule options (decorated empty Nest modules, `reflect-metadata` side-effect import). Prettier gives one deterministic format (`singleQuote`, `trailingComma: all`, `printWidth: 100`, LF) with Markdown excluded. ESLint's plugin ecosystem was not needed for this codebase; Biome's rule coverage for the chosen plugins is narrower. |

- **Prisma not chosen:** its npm `latest` tag currently points to an 8.0 release candidate while the
  stable client line is 7.10.x; release-candidate churn is undesirable on money paths, and its
  generated-client/engine workflow is heavier than Drizzle's committed SQL migrations for a ledger
  that must be reviewed line by line.
- **TypeORM not chosen:** less predictable migration review and locking semantics than explicit SQL
  migrations for ledger-critical tables.
- **ORM boundary rule (non-negotiable):** the ledger module owns all writes to ledger tables.
  Database constraints and triggers — not application code alone — enforce balanced transactions and
  append-only entries.
- **Still to confirm when implementing auth:** exact Argon2id parameters calibrated on the hosting
  CPU and refresh-token lifetime. (Lint/format was decided with the backend foundation: oxlint +
  Prettier — see the table above.)

### Backend foundation notes (implemented 17 December 2026)

- **Installed API dependencies (exact versions):** `@nestjs/common`/`core`/`platform-express` 12.7.2,
  `@nestjs/config` 12.1.1, `@nestjs/swagger` 12.1.3, `nestjs-pino` 5.3.2, `pino` 10.4.0,
  `pino-http` 11.0.0, `pg` 8.23.1, `zod` 4.6.7, `@standard-schema/spec` 1.1.0, `reflect-metadata`
  0.2.2, `rxjs` 7.8.2. Dev: `@nestjs/cli` 12.0.15, `@nestjs/schematics` 12.0.17, `@nestjs/testing`
  12.7.2, `typescript` 6.0.3, `jest` 30.5.2, `ts-jest` 29.4.15, `supertest` 7.3.2, `oxlint` 1.98.0,
  `prettier` 3.10.3 (root), `@types/*` as pinned in `apps/api/package.json`.
- **Not installed yet (deferred to their tasks):** Drizzle ORM/drizzle-kit, BullMQ/ioredis,
  `@nestjs/jwt`, `@node-rs/argon2`, `@nestjs/throttler`, Sentry, Jest coverage thresholds and
  `@testcontainers/postgresql`.
- **Configuration:** one Zod schema (`apps/api/src/config/env.ts`) validates the environment through
  `@nestjs/config`'s native Standard Schema support before the app serves traffic. `DATABASE_URL`
  must be a `postgres(ql)://` URL; `DATABASE_SSL=disable` is rejected when `NODE_ENV=production`.
  Env files are read from `apps/api/.env.local`, `apps/api/.env`, then the repo root `.env.local`,
  `.env`; process environment always takes precedence.
- **Logging:** `nestjs-pino` with request ids (`X-Request-Id` reused when 8–128 URL-safe chars, else
  UUID), JSON output, `/v1/health/live` excluded from access logs, 4xx logged at `warn` and 5xx at
  `error`. Redaction is case-sensitive and covers sensitive headers at `headers.*`/`req.headers.*`/
  `res.headers.*` and sensitive field names at the top level and up to three levels deep. New
  sensitive field names must be added to `SENSITIVE_FIELDS` and use those exact camelCase keys.
- **Errors:** every failure returns `{ error: { code, message, details?, requestId } }`. Zod
  validation failures return `400 VALIDATION_ERROR` with up to 20 `{ path, message }` details.
  Unexpected errors and 5xx messages are replaced with generic text. Requests that fail before the
  logger middleware (e.g. malformed JSON) still get a request id and matching `X-Request-Id` header.
- **Database:** `DatabaseService` owns one lazy `pg.Pool` (`application_name=moneyhubx-api`, idle
  error listener, bounded `SELECT 1` readiness probe with `DB_HEALTH_TIMEOUT_MS`, closed once on
  shutdown). `GET /v1/health/live` is liveness; `GET /v1/health/ready` returns `200`/`503`.
- **OpenAPI:** generated by `@nestjs/swagger` from Zod Standard Schema decorators and served only
  outside production at `/docs` and `/docs/openapi.json`. Public routes are under the `/v1` prefix.
- **CORS:** disabled unless `CORS_ORIGINS` lists allowed `http(s)` origins; allowed headers include
  `Authorization`, `Content-Type`, `Idempotency-Key`, `X-Request-Id`; exposed headers
  `X-Request-Id`, `Retry-After`.
- **No money or identity behaviour:** there are no auth, wallet, ledger, job, escrow or payment
  endpoints or tables in this task.

---

## ADR-003 — Mobile app: React Native + Expo (Android-first)

- **Status:** **Accepted** (selected by OpenCode for compatibility, scaling and security on
  17 December 2026; owner may still override to Flutter before the mobile task starts)
- **Source:** V2.6 section 7.1 (Flutter or React Native, "choose the one you already know best"),
  section 15 (mobile security), section 6.5 (design rules); Playbook recommendation

| Concern | Choice | Verified version |
|---|---|---|
| Framework | **Expo SDK 58** (React Native 0.89, React 19.3, Hermes, New Architecture) | `expo` 58.1.4, `react-native` 0.89.1, `react` 19.3.1 |
| Routing | Expo Router (file-based) | `expo-router` 58.1.1 |
| Server state / cache | TanStack Query 5 | 5.108.7 |
| Validation / types | Zod 4 schemas shared from `packages/shared` | 4.6.7 |
| Localisation | i18next + react-i18next + expo-localization; English and Swahili string files from day one | 27.2.13 / 18.0.3 / 58.0.5 |
| Secure token storage | `expo-secure-store` (Android Keystore / iOS Keychain); refresh token only in secure storage, access token in memory | 58.0.4 |
| Biometric / PIN confirmation | `expo-local-authentication` + server-verified withdrawal PIN | 58.0.3 |
| Builds | EAS Build (Android-first, AAB for Play); development builds for testing — not Expo Go for security-sensitive flows | — |

- **Why React Native + Expo over Flutter:** one TypeScript codebase for API, mobile, admin and shared
  Zod contracts (no duplicated validation rules); Expo SDK 58 explicitly supports Node 24; EAS
  Build/Update and config plugins cover native needs (including Android network-security config and
  Play Integrity attestation); the two-person team can move fastest in one language.
- **Trade-off accepted:** Flutter has a modest edge in rendering consistency on the very lowest-end
  Android devices; Hermes plus the New Architecture, small dependency set and the V2.6 design rules
  (single primary action, large tap targets, low-data usage) keep React Native acceptable. Revisit
  only if device testing shows real problems on target phones.
- **Security baseline:** TLS only (cleartext disabled), tokens never in AsyncStorage, withdrawal PIN
  never stored on device, device/session records registered on login, biometric lock optional,
  no authoritative balance or payment-status decisions in the app (server is the source of truth),
  idempotency keys generated and persisted on device **before** sending a money request.
- **Scaling note:** mobile releases move through EAS + Play Store; OTA JS updates (if enabled) must
  be code-signed and never bypass money-safety fixes; API is versioned (`/v1`).

---

## ADR-004 — Admin web application: React + Vite + Tailwind (static SPA)

- **Status:** **Accepted** (selected 17 December 2026)
- **Source:** V2.6 section 7.1; Guide section 14; Playbook recommendation

| Concern | Choice | Verified version |
|---|---|---|
| UI | React 19 + TypeScript 6 + Vite 8 | `react` 19.3.1, `vite` 8.4.4 |
| Styling | Tailwind CSS 4 with `@tailwindcss/vite` | `tailwindcss` 4.3.5 |
| Components | shadcn/ui (Radix primitives) — accessible, copied into the repo, no runtime lock-in | `shadcn` 4.24.1 |
| Data fetching | TanStack Query 5 | 5.108.7 |
| Forms | React Hook Form + Zod 4 resolver (shared schemas where practical) | 7.93.0 / 7.0.22 |
| API client | Typed client generated from the API OpenAPI document | `orval` 8.53.0 / `openapi-typescript` 7.13.0 |

- **Why Vite SPA over Next.js:** the admin dashboard is authenticated internal tooling with no SEO
  or SSR requirement. A static SPA has no Node server to patch or secure, scales trivially from a
  CDN/static host, and keeps the whole app on one TypeScript version.
- **Security baseline:** no secrets or privileged logic in the bundle; server enforces RBAC, least
  privilege and two-person approvals on every request; admin accounts use strong 2FA; strict CSP,
  HSTS and secure headers on the static host; short-lived sessions; no direct balance-edit or
  ledger-mutation controls.

---

## ADR-005 — Repository layout and monorepo tooling

- **Status:** **Accepted**
- **Date:** 2026-12-17
- **Source:** Playbook suggested layout; Guide section 4
- **Decision:** `apps/api/` (NestJS), `apps/mobile/` (Expo), `apps/admin/` (React + Vite),
  `packages/shared/` (Zod schemas/types only when genuinely shared), `docs/`, `infra/`, `.github/`.
- **Monorepo tooling:** **npm workspaces** with a root `package.json` and one committed
  `package-lock.json` (added in the backend-foundation task, not in the scaffold). No Nx/Turborepo
  in the MVP; add Turborepo later only if CI time becomes a problem.
- **Why:** matches the Playbook, keeps one lockfile and one TypeScript/toolchain version across
  apps, and avoids workspace symlink issues with React Native/Metro on Windows.

---

## ADR-006 — Hosting, data services and environments

- **Status:** **Accepted for the MVP** (selected 17 December 2026); production launch still requires
  V2.6 gates and legal `[VERIFY]` on data location
- **Source:** V2.6 section 7.1 (Render or Railway; managed PostgreSQL with backups; check data
  location); Playbook launch gates

| Component | Choice | Notes |
|---|---|---|
| API + BullMQ worker | **Render Web Service + Render Background Worker**, **Frankfurt** region | Stateless API scales horizontally; worker runs the scheduler/sweeper queues. Same region = private network to Postgres and Key Value. |
| Database | **Render Managed PostgreSQL 18** (paid plan), same region | Point-in-time recovery on paid plans (3 days Hobby, 7 days Pro); read replicas and High Availability available as the scaling/DR path; reachable over the internal private-network URL. |
| Queue / cache | **Render Key Value** (Valkey 8, Redis-compatible), paid disk-backed plan, same region | Private network only; configure `maxmemory-policy noeviction` for BullMQ. |
| Admin web | Render Static Site (or equivalent CDN static hosting) | Static SPA, no server-side secrets, global CDN. |
| Error monitoring | Sentry (API + admin + mobile builds) with PII scrubbing | Pair with structured Pino logs, uptime checks and alerts on callback failures, queue depth and reconciliation mismatch. |
| Source, CI, security scanning | Private GitHub repository + GitHub Actions; branch protection, Dependabot, CodeQL, secret scanning/push protection | CI added with the backend foundation (`.github/workflows/ci.yml`): `npm ci`, format check, lint, typecheck, unit tests with a `postgres:18` service container (`TEST_DATABASE_URL`), e2e tests, build, `npm audit --omit=dev`. Branch protection, Dependabot, CodeQL and secret scanning are still to be enabled on GitHub. |

- **Why Render over Railway:** Render's Frankfurt region is its closest to Nairobi (Railway's
  closest is Amsterdam), and Render documents paid Postgres PITR, HA/read replicas, private
  networking and both managed Postgres and Key Value in the same region — matching V2.6's
  "Render or Railway + managed PostgreSQL" recommendation with the least operational work.
- **Why not Fly.io Johannesburg now:** `jnb` is geographically closest to Nairobi, but Fly does not
  offer Managed Postgres there (managed regions are Europe/US/Asia), which would leave a two-person
  team operating PostgreSQL. Revisit when scale or latency data justifies AWS `af-south-1` /
  Fly with a managed-Postgres region plus replication.
- **Data location `[VERIFY]`:** Frankfurt is an EU region. Confirm Kenya Data Protection Act
  cross-border transfer conditions and any sector requirements with the Kenyan lawyer before real
  customer data is processed. Development, test and sandbox environments never hold live customer
  funds or live provider credentials.
- **Scaling path:** API instances → separate worker replicas → Postgres compute upgrade → read
  replica for reporting/statements → table partitioning for `ledger_entries` if volume requires.
  Idempotency, locks and limits live in PostgreSQL/Redis, never in process memory.

---

## ADR-007 — Security and supply-chain baseline

- **Status:** **Accepted** (baseline; detailed security work happens in the hardening week)
- **Source:** V2.6 section 15; Guide section 12; Playbook security baseline
- **Decision:**
  - GitHub private repo with branch protection; PR review required; humans review ledger, escrow,
    auth, permissions and payment code.
  - CI uses `npm ci` with the committed lockfile; Dependabot updates; CodeQL and
    `npm audit --omit=dev` gates; secret scanning/push protection enabled.
  - Secrets only in host secret stores / local `.env`; encrypted application fields (ID numbers,
    payout phone details where required) use authenticated encryption with keys held outside the DB.
  - Separate database roles for runtime vs migrations; the runtime role has no UPDATE/DELETE on
    `ledger_entries` (append-only enforced in the database).
  - Admin accounts require 2FA; admin actions carry reason codes and immutable audit entries;
    decisions above the owner-configured threshold require two-person approval.
  - Daily automated backups and a scheduled restore test; Sentry with PII redaction.

---

## Open product and configuration decisions

From V2.6 section 18 ("Decisions to confirm before Week 5") and Guide Appendix C. These are starting
values only — do not treat them as agreed configuration until recorded here.

| Decision | V2.6 suggested starting value | Status |
|---|---|---|
| Escrow funding window | 24 hours | Open |
| Auto-release period | 3 days (test 3 to 7) | Open |
| Revision cap | 2 | Open |
| Refund fee | No fee on a full refund | Open |
| Split fee | Fee on the released share only | Open |
| Platform fee percentage | Illustrative 5–10% (to be tested) | Open |
| Fee rounding | Whole shilling, half up, remainder to the hustler `[VERIFY]` | Open |
| Two-person approval limit | Owner's choice | Open |
| Cooling-off after device/number change | 24 hours with lower limits | Open |
| Circuit-breaker threshold | Owner's choice | Open |
| Idempotency key retention | 24 to 48 hours | Open |
| KYC vendor (Tier 2) | Shortlist during Weeks 0–1; decide before Week 5 | Open |
| Provider contract details (Daraja callback signing, source IPs, STK/B2C limits, whole-shilling rule) | `[VERIFY]` against provider documentation | Open |
| Data location / cross-border transfer (Kenya DPA) | `[VERIFY]` with Kenyan lawyer before production | Open |
| Team roles, repository owner, reviewers / CODEOWNERS for ledger, escrow, payments, auth and security | — | Open (owner: "not yet decided") |

## Deferred capabilities (not in the MVP)

Stage 2–4 items from V2.6 sections 4 and 19 remain deferred until their gates are met and the owner
authorises them: bank deposits/payouts through partners, expense/revenue tracking, budgets,
statement imports, savings goals, chama tools, regional expansion, business accounts, licensed
partner products, **X-Airtime (Stage 3 only)**, multi-currency, international transfers, cards,
digital assets and public APIs.
