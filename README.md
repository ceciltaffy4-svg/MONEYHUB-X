# MoneyHub X

**Building Possibilities Beyond Borders.**

MoneyHub X is a financial platform that will let people earn, hold, save and move money. Its first
product is **HustlePay**: a gig marketplace where a client posts a job, selects a worker, funds
escrow, the worker completes the job and submits proof, the client confirms, and funds are released
to the worker's wallet (less the platform fee) and can be withdrawn to M-Pesa. M-Pesa is the initial
money rail.

Source: `docs/product-specification/MoneyHubX_Project_V2.6.pdf` (sections 1.1, 2, 6.2, 6.3, 9.2).

> **Status: backend foundation only.** `apps/api` contains the backend foundation (validated
> configuration, health endpoints, structured logging with redaction, request validation, error
> handling, OpenAPI docs, database connection pool and tests). **No payment, wallet, ledger or
> authentication behaviour exists yet.** Stage 1 (HustlePay MVP) is the only authorised scope.
> Stage 2–4 capabilities — bank deposits/payouts through partners, budgets, savings goals, chama
> tools, regional expansion, business accounts, **X-Airtime** (Stage 3 only), multi-currency, cards,
> digital assets and public APIs — are deferred until their gates are met and the project owner
> explicitly authorises them. Do not describe planned capabilities as available.

## Source documents

| Document | Path | Role |
|---|---|---|
| MoneyHub X Project Documentation & Execution Plan v2.6 | `docs/product-specification/MoneyHubX_Project_V2.6.pdf` | **Authoritative** source of truth for scope, roles, state machines, ledger rules, fees, security and roadmap gates |
| OpenCode Project Development Guide | `docs/implementation/MoneyHubX_OpenCode_Project_Guide.pdf` | Implementation workflow, prompt library and definition of done |
| Development Playbook | `docs/implementation/MoneyHubX_Development_Playbook.pdf` | Practical companion for the two-person founding team |

If implementation guidance or a prompt conflicts with V2.6, **stop and ask for clarification**
rather than silently changing product behaviour.

These documents are confidential project material. Do not share them outside people authorised by
the project owner. Do not paste secrets, identity documents, customer records or production
credentials into prompts, issues, pull requests or commits.

## Repository layout

```
moneyhub/
├── apps/
│   ├── api/            NestJS 12 backend (modular monolith, TypeScript 6 strict, PostgreSQL 18)
│   ├── mobile/         React Native + Expo (SDK 58) app, Android-first
│   └── admin/          React 19 + Vite + Tailwind CSS 4 admin dashboard (static SPA)
├── packages/
│   └── shared/         Shared TypeScript types and validation schemas (only if genuinely needed)
├── docs/
│   ├── product-specification/   V2.6 specification (authoritative)
│   ├── implementation/          OpenCode guide, playbook, implementation notes
│   ├── architecture/            Architecture decision records (see decisions.md)
│   └── runbooks/                Operational runbooks (added as features land)
├── infra/              Deployment configuration and environment templates (later)
├── .github/            Pull-request template, issue templates, CI workflow (ci.yml)
├── package.json        npm workspaces root + aggregate scripts
├── package-lock.json   Single committed lockfile
├── .env.example        Placeholder environment variable names only — no real credentials
├── README.md
└── CONTRIBUTING.md
```

Planned backend modules (V2.6 sections 7.2 and 7.4): `auth`, `users`, `devices`, `ledger`, `wallet`,
`jobs`, `escrow`, `scheduler`, `payments` (M-Pesa adapter), `reconciliation`, `risk`,
`notifications`, `admin`. Each module exposes a small internal interface; modules never write to
another module's tables directly. One deployable backend — no microservices in the MVP.

## Technology choices

See `docs/architecture/decisions.md` for status and rationale.

| Layer | Choice | Status |
|---|---|---|
| Runtime / language | Node.js 24 LTS + TypeScript 6.0 (strict) — not TypeScript 7 yet (NestJS 12 / Swagger 12 / ts-jest compatibility) | Accepted |
| Backend | NestJS 12 (ESM, Express adapter), Zod 4 validation via built-in Standard Schema pipe, Pino logging with redaction | Accepted |
| Tooling | npm workspaces, TypeScript 6.0 strict, oxlint + Prettier, Jest 30 + ts-jest (ESM), supertest | Accepted |
| Database | PostgreSQL 18 managed; Drizzle ORM 0.45 + drizzle-kit SQL migrations; `SELECT … FOR UPDATE`, constraints, append-only triggers | Accepted |
| Queue / cache | Managed Redis/Valkey 8 + BullMQ 6 (`@nestjs/bullmq`, `noeviction`, private network) | Accepted |
| Mobile | React Native 0.89 + Expo SDK 58, Android-first; Expo Router, TanStack Query, Expo SecureStore, i18next (English/Swahili) | Accepted |
| Admin web | React 19 + Vite 8 + Tailwind CSS 4 + shadcn/ui + TanStack Query; static SPA | Accepted |
| Auth | Short-lived JWT access + hashed rotating refresh tokens; Argon2id (`@node-rs/argon2`); separate withdrawal PIN; 2FA for admins | Accepted |
| Hosting | Render (Frankfurt): Web Service + Background Worker + Managed PostgreSQL 18 + Key Value; static admin site | Accepted for MVP |
| Monitoring | Sentry with PII scrubbing, uptime checks, structured Pino logs with redaction | Accepted |

Full rationale, verified versions and alternatives are in `docs/architecture/decisions.md`.

## Prerequisites

- Node.js 24 LTS (`>=24.21 <25`, see `.nvmrc`), npm 11.x
- PostgreSQL 18 for running the API against a database and for the optional real-database
  integration test (local install, container, or the CI service container)
- Git
- Python 3.x is only used for reading the PDF documentation; it is not a runtime dependency

Redis/Valkey, Docker, and the mobile/admin toolchains are **not** needed for the backend
foundation.

## Getting started

```bash
# 1. Install all workspace dependencies from the lockfile
npm ci

# 2. Create your local environment file (never commit it)
cp .env.example .env
# Edit .env: set DATABASE_URL to your local PostgreSQL 18 database.

# 3. Start the API in watch mode (http://localhost:3000)
npm run dev:api

# Or build and run the compiled server
npm run build
npm run start:prod
```

Configuration is validated at startup by `@nestjs/config` with a Zod schema
(`apps/api/src/config/env.ts`). A missing or invalid variable stops the process before it serves
traffic (fail fast). Environment files are read from the API folder first, then the repository
root (`apps/api/.env.local`, `apps/api/.env`, `.env.local`, `.env`); real process environment
variables always win over files.

### Environment variables (active in the backend foundation)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `test` \| `production` |
| `PORT` | no | `3000` | 1–65535 |
| `LOG_LEVEL` | no | `info` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` \| `silent` |
| `DATABASE_URL` | **yes** | — | `postgres://` or `postgresql://` URL |
| `DATABASE_SSL` | no | `disable` | `disable` \| `require` \| `verify-full`; `disable` is rejected in production |
| `DB_POOL_MAX` | no | `10` | 1–50 |
| `DB_CONNECTION_TIMEOUT_MS` | no | `5000` | 100–60000 |
| `DB_IDLE_TIMEOUT_MS` | no | `30000` | 1000–600000 |
| `DB_HEALTH_TIMEOUT_MS` | no | `2000` | 100–10000; bounds the readiness probe |
| `CORS_ORIGINS` | no | empty | Comma-separated `http(s)` origins; empty disables browser cross-origin access |

Other variables in `.env.example` (Redis, JWT secrets, SMS, M-Pesa, Sentry) are **reserved
placeholders** for modules that do not exist yet and are ignored until those modules are built.

### Endpoints available now

| Method | Path | Description |
|---|---|---|
| `GET` | `/v1/health/live` | Liveness probe — always `200` when the process is up. Not auto-logged. |
| `GET` | `/v1/health/ready` | Readiness probe — runs a bounded `SELECT 1` against PostgreSQL; `200` when up, `503` when down |
| `GET` | `/docs` | Swagger UI (non-production only) |
| `GET` | `/docs/openapi.json` | OpenAPI 3 document (non-production only) |

Successful requests echo `X-Request-Id` (a valid client-supplied id is reused, otherwise a UUID is
generated). Every error uses one envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "name", "message": "Too small: expected string to have >=1 characters" }],
    "requestId": "…"
  }
}
```

`details` is optional. Unexpected errors and 5xx responses never expose internal messages.
Logs are structured JSON (Pino) with redaction of sensitive headers and fields (authorization,
cookies, passwords, PINs, OTPs, tokens, phone numbers, ID numbers, card data, …).

### Scripts (run from the repository root)

| Command | What it does |
|---|---|
| `npm run dev:api` | Start the API in watch mode |
| `npm run build` | Compile `apps/api` to `apps/api/dist` |
| `npm run start:prod` | Run the compiled API (`node apps/api/dist/main.js`) |
| `npm run typecheck` | TypeScript strict typecheck (no emit) |
| `npm run lint` | oxlint (correctness = error, suspicious = warn) |
| `npm run format` / `npm run format:check` | Prettier write / check |
| `npm run test:unit` | Jest unit tests (`apps/api/src/**/*.spec.ts`) |
| `npm run test:e2e` | HTTP tests booting the real Nest app with supertest (`apps/api/test/**/*.e2e-spec.ts`) |
| `npm run test` | Unit tests, then e2e tests |
| `npm run ci` | `format:check` → `lint` → `typecheck` → `test` → `build` |

### Tests

- Unit and e2e tests need **no database** and no Docker; they set their own deterministic test
  environment (`apps/api/test/setup-env.ts`) and stub the database readiness probe in e2e.
- The real-PostgreSQL integration test (`apps/api/src/database/database.integration.spec.ts`) is
  skipped unless `TEST_DATABASE_URL` is set. To run it locally against PostgreSQL 18:

  ```bash
  TEST_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/moneyhubx_test npm run test:unit
  ```

  In CI, `.github/workflows/ci.yml` runs it against a `postgres:18` service container.
- Jest runs in ESM mode through `apps/api/scripts/run-jest.mjs` (Node `--experimental-vm-modules`),
  which is required by NestJS 12 + ts-jest.

The API has **no payment, wallet, ledger or authentication endpoints yet**; database schema
mapping and migrations (Drizzle ORM + SQL) begin in the next task. CI also runs
`npm audit --omit=dev`.

## Safety and scope rules

- Use synthetic test data and provider sandbox/mock credentials only. Never connect live M-Pesa
  credentials, initiate real payouts or handle real customer funds from a development environment.
- Never commit `.env` files, API keys, private keys or real identity/customer/payment data.
- PostgreSQL is the system of record. All value movement goes through the reviewed, append-only,
  double-entry ledger posting service. No feature may write directly to a balance field.
- Money is stored as integers in minor units — never floating point.
- Every money movement is balanced (debits = credits), atomic, row-locked where required and
  idempotent per user key + request-body hash.
- `jobs.status` is the single lifecycle state; every change writes `job_state_history`. Background
  timers and payment callbacks must be retry-safe and must never move money twice.
- Never trust a client-provided balance or payment-success flag, and never treat a payout timeout as
  proof of failure.
- AI / risk rules may flag and route for review; they never autonomously move money.

## Contributing

Read `CONTRIBUTING.md` before opening a branch or pull request.

## Documentation index

- `docs/product-specification/MoneyHubX_Project_V2.6.pdf` — product specification (authoritative)
- `docs/implementation/MoneyHubX_OpenCode_Project_Guide.pdf` — OpenCode working guide
- `docs/implementation/MoneyHubX_Development_Playbook.pdf` — development playbook
- `docs/architecture/decisions.md` — architecture decisions and open owner decisions
- `docs/implementation/requirements-map.md` — V2.6 requirements traced to modules, evidence and status
