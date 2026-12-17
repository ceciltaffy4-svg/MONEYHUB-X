---
name: Task / feature
about: One bounded, approved implementation task with acceptance criteria
title: "[Task] "
labels: task
assignees: ""
---

## TASK

<!-- One feature or fix only. -->

## SOURCE REQUIREMENTS

<!-- Relevant V2.6 sections/pages and approved architecture decisions. -->

- V2.6 reference:
- Decision record:
- Stage: (MVP / later — later-stage work needs explicit owner authorisation)

## CONTEXT

<!-- Existing modules/files and current behaviour. -->

## ACCEPTANCE CRITERIA

1. Observable result:
2. Permission and validation behaviour:
3. Failure and retry behaviour:
4. Audit/history requirements:
5. Tests required:

## CONSTRAINTS

- [ ] Do not change unrelated modules.
- [ ] Do not invent product requirements.
- [ ] No secrets, real personal data or real payment data.
- [ ] Sandbox / mock providers only — no production services.
- [ ] Do not bypass ledger, escrow or permission boundaries.
- [ ] Any irreversible or architecture-changing decision needs owner approval first.

## WORKFLOW

1. Inspect relevant files and summarise current behaviour.
2. Propose a short implementation plan and list assumptions.
3. Wait for approval.
4. Implement the smallest complete change.
5. Run relevant tests and report exact results.
6. Show changed files and explain the diff.
7. Update docs and identify follow-up tasks.

## RISK AREA

- [ ] Ledger / escrow / payments / auth / permissions / security (requires explicit human review)
