# Contributing to MoneyHub X

This repository is private and under active development. Keep changes small, reviewable and
traceable to an approved requirement in V2.6 (`docs/product-specification/MoneyHubX_Project_V2.6.pdf`).

## Ground rules

1. **V2.6 is the source of truth.** Do not invent requirements or pull Stage 2–4 features into the
   MVP. If a task conflicts with V2.6 or is ambiguous, stop and ask the project owner.
2. **One bounded task per branch and pull request.** No unrelated drive-by changes.
3. **No secrets, production data or real personal/payment data** in commits, branches, issues, pull
   requests or prompts. `.env.example` contains placeholder names only.
4. **Sandbox and synthetic data only.** Never connect production services or live payment
   credentials from a development environment.
5. **Human review is mandatory for money paths.** Never merge a generated migration, ledger posting
   rule, escrow transition or payment callback implementation without human review.

## Branches

| Branch | Purpose |
|---|---|
| `main` | Protected, stable integration branch. Do not commit directly to it once branch protection is enabled on the remote. |
| `feature/<short-name>` | One feature or fix per branch, linked to an issue |
| `fix/<short-name>` | Focused bug fixes, linked to an issue |

Create your branch from an up-to-date `main`, push it, and open a pull request.

## Commits

- Keep commits small and focused.
- Write meaningful messages in the imperative mood; explain **what** changed and **why** when it is
  not obvious from the diff.
- Do not mix formatting-only churn with behaviour changes.

## Issues

- Every task starts as an issue with a clear outcome and observable acceptance criteria.
- Use the issue templates in `.github/ISSUE_TEMPLATE/`:
  - **Task / feature** — implementation work with acceptance criteria and constraints
  - **Decision needed** — product or architecture choices that require the owner's approval
  - **Bug report** — defects with reproduction steps and expected behaviour
- Link the pull request to the issue it resolves (for example `Closes #12`).

## Pull requests

Use `.github/pull_request_template.md`. A pull request is ready for review only when:

- It links the issue and the relevant V2.6 section(s) / approved decision record.
- The description explains the change and how it was verified.
- New or changed behaviour has automated tests; the exact test commands and results are reported.
- Database migrations are included and documented (reversible where practical).
- Documentation and `.env.example` are updated when behaviour or configuration changes.
- The risk-area checklist is completed honestly.

**Merge requirements (once the remote and CI are set up):** at least one approving review, passing
CI and tests, and no unresolved review comments. Changes touching **ledger, escrow, payments/M-Pesa,
auth, permissions or security** need explicit reviewer sign-off and, for money movement, a written
accounting example plus failure-case tests before implementation.

CODEOWNERS / named reviewers for high-risk modules are **not yet assigned** — the project owner
will record them once responsibilities are agreed in writing.

## Definition of done

A change is done only when:

- [ ] It matches an approved requirement with explicit acceptance criteria.
- [ ] Authorisation, validation, error handling and edge cases are covered.
- [ ] Automated tests are added and pass locally (and in CI once configured).
- [ ] Migrations are repeatable, reviewed and reversible where practical.
- [ ] Logs and metrics are useful without exposing secrets or sensitive data.
- [ ] Documentation and environment examples are updated.
- [ ] The diff contains no unrelated changes or generated secrets.
- [ ] Known limitations and follow-up work are recorded.
- [ ] A human reviewer understands the change and approves the pull request.

## Security and data handling

- Report suspected vulnerabilities privately to the project owner; do not open a public issue.
- Hash passwords with Argon2 or bcrypt. Use short-lived access tokens and rotating refresh tokens.
- Enforce object-level authorisation on every endpoint that accepts an ID; other users' records
  return 404. Add ID-swap tests for new endpoints.
- Redact sensitive fields in logs. Never log secrets, tokens, passwords, full OTPs, PINs or full
  payment payloads.
- Least privilege for admin and support roles; sensitive admin decisions need reason codes, audit
  events and two-person approval above the configured limit.
- Keep personal data collection to the minimum required and follow the retention rules agreed with
  the project owner.

## Working with OpenCode (AI coding assistant)

- Give one bounded task at a time using the prompt template in the OpenCode guide (Section 20).
- Ask for a plan, assumptions and questions **before** code is written; approve small increments.
- Require tests, migration notes, error handling and documentation with every module.
- Use sandbox/mock payment outcomes. Do not paste production credentials, customer identity
  documents or real payment secrets into prompts.

## Current status

Repository scaffold only. See `README.md` and `docs/architecture/decisions.md`.
