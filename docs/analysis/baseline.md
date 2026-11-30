# Baseline: Personal Expense Tracker (as-is)

Group: mm-learning-group-1
Status: Draft, awaiting human review
Purpose: input for the gap-analysis stage. Describes the existing app with limited features. The gap-analysis assistant finds gaps and enhancements against this document.

## Summary
A small single-user web app for recording personal expenses and viewing them in a list. It runs locally. There is no login, no network access at runtime and no external services.

## Stack (fixed by CLAUDE.md)
Node.js 20+, Express 5, one JSON data file with atomic writes, plain HTML/CSS/JS, tests with `node:test`.

## Current features
| ID | Feature | Behaviour today |
|---|---|---|
| B-1 | Add expense | A form takes amount, date and a free-text category. The expense is saved to the data file. |
| B-2 | List expenses | One page shows all expenses in a table, newest date first, with the amount shown as currency. |
| B-3 | Persistence | Data is kept in one JSON file and survives restarts. |
| B-4 | Basic validation | The amount must be a positive number. The date must be present. |

## Data and formats
- Money is stored as integer cents. Dates are ISO `YYYY-MM-DD`. Months are `YYYY-MM`.
- One collection: expenses (id, amount in cents, date, category, optional description).

## Known limitations (facts, not yet analysed)
- Expenses cannot be edited or deleted after they are saved.
- Categories are free text, so the same category can be spelled differently.
- The list cannot be filtered or searched, and has no totals.
- There are no summaries, charts or reports.
- Data cannot be exported.
- Validation is minimal: no maximum amount, no length limits, no strict date check, and no clear per-field error messages.
- There are no automated end-to-end tests, no build script and no documentation beyond a short README.

## Out of scope for the whole project
Multi-user support, authentication, multiple currencies, bank sync, receipts and mobile apps.

## Delivery note
No application code exists in this repository yet. This document describes the app as it should exist before enhancement. The pipeline builds the baseline features (B-1 to B-4) and the approved enhancements together, from scratch. The reference project is not copied.

## Constraints for the gap-analysis stage
- Propose enhancements that fit the stack and the out-of-scope list.
- Prioritise (Must, Should, Could) and keep the build small: aim for 2 to 3 enhancements for the demo.
- Each enhancement needs a short rationale, so it can become a story.
