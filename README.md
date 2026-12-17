# MoneyHub X

**Building Possibilities Beyond Borders.**

MoneyHub X is a financial platform that will let people earn, hold, save and move money. Its first
product is **HustlePay**: a gig marketplace where a client posts a job, selects a worker, funds
escrow, the worker completes the job and submits proof, the client confirms, and funds are released
to the worker's wallet (less the platform fee) and can be withdrawn to M-Pesa. M-Pesa is the initial
money rail.

Source: `docs/product-specification/MoneyHubX_Project_V2.6.pdf` (sections 1.1, 2, 6.2, 6.3, 9.2).

> **Status: repository scaffold only.** No application code has been written yet. Stage 1
> (HustlePay MVP) is the only authorised scope. Stage 2–4 capabilities — bank deposits/payouts
> through partners, budgets, savings goals, chama tools, regional expansion, business accounts,
> **X-Airtime** (Stage 3 only), multi-currency, cards, digital assets and public APIs — are
> deferred until their gates are met and the project owner explicitly authorises them. Do not
> describe planned capabilities as available.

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
├── .github/            Pull-request template, issue templates, CI workflows (CI added with backend foundation)
├── README.md
├── CONTRIBUTING.md
├── .env.example        Placeholder environment variable names only — no real credentials
└── .gitignore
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
| Database | PostgreSQL 18 managed; Drizzle ORM 0.45 + drizzle-kit SQL migrations; `SELECT … FOR UPDATE`, constraints, append-only triggers | Accepted |
| Queue / cache | Managed Redis/Valkey 8 + BullMQ 6 (`@nestjs/bullmq`, `noeviction`, private network) | Accepted |
| Mobile | React Native 0.89 + Expo SDK 58, Android-first; Expo Router, TanStack Query, Expo SecureStore, i18next (English/Swahili) | Accepted |
| Admin web | React 19 + Vite 8 + Tailwind CSS 4 + shadcn/ui + TanStack Query; static SPA | Accepted |
| Auth | Short-lived JWT access + hashed rotating refresh tokens; Argon2id (`@node-rs/argon2`); separate withdrawal PIN; 2FA for admins | Accepted |
| Hosting | Render (Frankfurt): Web Service + Background Worker + Managed PostgreSQL 18 + Key Value; static admin site | Accepted for MVP |
| Monitoring | Sentry with PII scrubbing, uptime checks, structured Pino logs with redaction | Accepted |

Full rationale, verified versions and alternatives are in `docs/architecture/decisions.md`.

## Prerequisites

Observed on the current development machine:

- Node.js 24.21.x (target: Node.js 24 LTS, `>=24.21 <25`), npm 11.19.x
- Git 2.55.x
- Python 3.14.x (used only for reading the PDF documentation; not a runtime dependency of the MVP)

Planned but not yet installed/configured for this repository:

- Docker (for Testcontainers-based PostgreSQL integration tests) or a local PostgreSQL 18 instance
- PostgreSQL 18 and Redis/Valkey for local development (or containers)
- A root `package.json` with npm workspaces and pinned dependencies — added in the backend-foundation task

## Getting started

**Nothing to install or run yet.** This repository currently contains documentation, templates and
an empty folder skeleton only. Local setup instructions will be added with the backend foundation
task.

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
