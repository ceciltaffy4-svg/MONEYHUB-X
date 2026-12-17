## Summary

<!-- What changed and why, in plain language. -->

Closes #

## Source requirements

<!-- Link the issue and the V2.6 section(s) / approved decision record this implements. -->

- Requirement:
- Spec reference (V2.6 section / page):
- Decision record (if any):

## What changed

<!-- Bullet list of the meaningful changes. -->

-

## How it was verified

<!-- Exact commands and results. Real evidence only — do not claim a task is complete without it. -->

| Check | Command | Result |
|---|---|---|
| Unit tests | | |
| Integration tests | | |
| Lint / typecheck | | |

Manual test / demo notes:

## Migrations

- [ ] No database migration in this change
- [ ] Migration included and documented below (repeatable, reversible where practical)

<!-- Migration notes: -->

## Risk area checklist

- [ ] Touches ledger / posting rules — written accounting example and failure-case tests attached or linked
- [ ] Touches escrow state machine / timers
- [ ] Touches payments / M-Pesa / callbacks
- [ ] Touches auth, permissions, admin actions or security controls
- [ ] Touches database schema or constraints

For any box ticked above, name the human reviewer required and confirm the change was reviewed:

## Definition of done

- [ ] Matches an approved requirement with explicit acceptance criteria
- [ ] Authorisation, validation, error handling and edge cases covered
- [ ] Automated tests added and passing locally
- [ ] Logs/metrics are useful and contain no secrets or sensitive data
- [ ] Docs and `.env.example` updated where behaviour or configuration changed
- [ ] No unrelated changes or generated secrets in the diff
- [ ] Known limitations / follow-up tasks recorded

## Screenshots / evidence

<!-- UI changes: include before/after screenshots or recordings. -->

## Follow-ups

<!-- Known limitations and suggested follow-up issues. -->
