# Gap Analysis: Personal Expense Tracker
Group: mm-learning-group-1 | Status: Approved by human

## Baseline summary

### Current features
- B-1 Add expense: form captures amount, date, free-text category; saves to JSON file.
- B-2 List expenses: table of all expenses, sorted newest date first; amount formatted as currency.
- B-3 Persistence: single JSON file with atomic writes; survives restarts.
- B-4 Basic validation: amount must be positive; date must be present.

### Stated limitations
- No edit or delete for expenses.
- Categories are free text (inconsistent spelling).
- No filtering/search; no totals.
- No summaries/charts/reports.
- No export.
- Validation is minimal (no max amount, length limits, strict date check, clear per-field error messages).
- No automated end-to-end tests, no build script, minimal documentation.

## Gaps (table: ID, gap, baseline limitation it traces to)

| ID | Gap | Baseline limitation it traces to |
|---|---|---|
| ENH-1 | Users cannot correct mistakes because expenses are not editable | "Expenses cannot be edited or deleted after they are saved." |
| ENH-2 | Users cannot remove wrong/duplicate entries | "Expenses cannot be edited or deleted after they are saved." |
| ENH-3 | Categories become messy over time due to inconsistent free-text entries | "Categories are free text, so the same category can be spelled differently." |
| ENH-4 | Users cannot quickly find subsets (by date range/category/text) | "The list cannot be filtered or searched..." |
| ENH-5 | Users cannot see spending totals (overall or for filtered set) | "...and has no totals." |
| ENH-6 | No at-a-glance view of spending trends by month/category | "There are no summaries, charts or reports." |
| ENH-7 | Users cannot export data for backup or spreadsheets | "Data cannot be exported." |
| ENH-8 | Bad inputs can slip in; errors are unclear and slow to fix | "Validation is minimal..." |
| ENH-9 | Quality and repeatability gaps: no E2E tests/build script/docs beyond README | "There are no automated end-to-end tests, no build script and no documentation beyond a short README." |

## Enhancements (table: ID, title, rationale, priority, size, candidate story)

| ID | Title | Rationale (single local user) | Priority | Size | Candidate story |
|---|---|---|---|---|---|
| ENH-1 | Edit an existing expense | Fix typos/wrong amounts/dates without re-entering data; improves trust in the tracker | Must | M | EXP-E1 Expense CRUD / EXP-S1 Edit expense |
| ENH-2 | Delete an expense (with confirmation) | Remove duplicates or mistaken entries to keep totals accurate | Should | S | EXP-E1 Expense CRUD / EXP-S2 Delete expense |
| ENH-3 | Standardize categories (managed list + select) | Prevents category drift ("groceries" vs "Grocery"); enables cleaner filtering/summaries | Should | M | EXP-E2 Categories / EXP-S3 Manage categories and select on entry |
| ENH-4 | Filter/search expenses (date range, category, text) | Quickly answer "what did I spend on X last month" without scrolling | Must | M | EXP-E3 Explore list / EXP-S4 Filter and search expenses |
| ENH-5 | Show totals (overall and for current filter) | Immediate feedback on spending; makes the list page more useful | Must | S | EXP-E3 Explore list / EXP-S5 Totals row/summary |
| ENH-6 | Simple summaries (monthly totals and/or by-category totals) | Gives a basic "report" view without charts; supports budgeting habits | Could | M | EXP-E4 Reporting / EXP-S6 Summary view (month/category) |
| ENH-7 | Export expenses to CSV | Backup/share with spreadsheet tools; avoids lock-in to the JSON file | Should | S | EXP-E5 Data portability / EXP-S7 CSV export |
| ENH-8 | Improve validation and per-field error messages | Prevent invalid dates/huge amounts/overlong fields; faster correction with clear messages | Must | S | EXP-E6 Input quality / EXP-S8 Stronger validation + inline errors |
| ENH-9 | Add minimal E2E-style coverage + basic docs/build notes | Reduces regressions; helps the user (and future maintainers) run/verify locally | Could | M | EXP-E7 Quality / EXP-S9 Smoke test + expanded README |

## New ideas (not in the baseline) - only if any
None. (All items above trace directly to stated baseline limitations.)

## Recommended demo scope (2-3 items, with reasons)

1) ENH-4 Filter/search expenses (Must, M)
- Why: big usability win; exercises UI (filter controls), API (query params), and data handling (sorting/filtering).
- Leaves out: reporting/export for now.

2) ENH-5 Totals (Must, S)
- Why: small but high value; pairs naturally with filtering (totals for current result set).
- Leaves out: fuller summaries/charts.

3) ENH-8 Improved validation + per-field errors (Must, S)
- Why: improves correctness from day 1; exercises UI (inline messages), API/server validation, and tests.

Not chosen for the first demo: ENH-1/ENH-2 (CRUD adds complexity to UI flows), ENH-3 (category management UI), ENH-7 (export), ENH-6 (summary pages), ENH-9 (quality/docs) - all useful but secondary for a small demo.

## Risks and open questions

- Filtering definition: Which filters are required for demo (date range, category exact match, text search across category/description)?
- Totals: Should totals reflect the current filtered list only, or also show an overall total?
- Validation specifics: confirm constraints (max amount in cents, allowed date range, max lengths for category/description) and exact error copy.
- Data size/performance: expected number of expenses (hundreds vs tens of thousands) affects whether to filter server-side only, client-side only, or both (stack allows either).
- Data compatibility: confirm expense schema fields are fixed as (id, amountCents, date, category, description?) and whether description is shown in the list.

