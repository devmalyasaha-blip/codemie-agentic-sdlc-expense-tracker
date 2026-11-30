# Test Report: Personal Expense Tracker

Scenarios were drafted by `@expense-tracker-test-assistant`, then corrected against the real element ids and messages. The automated tests already existed from phases P1 to P5.

| Item | Value |
|---|---|
| Date | 2026-11-30 |
| Commit | 1e1162f (`feature/p5-hardening`) |
| Node | v22.18.0 |
| OS | Windows 11 |
| Browser (E2E) | Chromium (Playwright) |

## Summary

| Suite | Command | Total | Passed | Failed |
|---|---|---|---|---|
| Unit and API (`node:test`) | `npm test` | 84 | 84 | 0 |
| Browser (Playwright) | `npm run test:e2e` | 16 | 16 | 0 |

The browser tests start their own server on a free port with a temporary data file; `data/expenses.json` is never touched.

## Traceability: acceptance criterion, Gherkin scenario, automated test

Gherkin files are in `docs/tests/features/`. Scenarios tagged `@api` cannot be typed into a browser date control and are covered at API level.

| Story / AC | Gherkin scenario | Automated coverage | Result |
|---|---|---|---|
| EXP-S1 AC1 | Date range includes start and end | `e2e/filter-total.spec.js` "a date range is inclusive..."; `test/filter.test.js` "date range is inclusive on both bounds" | Pass |
| EXP-S1 AC1 | Reversed range shows error, keeps view | `e2e/filter-total.spec.js` "a reversed range shows an error under To..."; `test/api.test.js` "start after end is 400 on endDate" | Pass |
| EXP-S1 AC2 | Category is case-insensitive exact match | `e2e/filter-total.spec.js` "the category filter is a case-insensitive exact match..."; `test/filter.test.js` | Pass |
| EXP-S1 AC2 | Blank category ignored | `test/filter.test.js` "empty and whitespace-only filters are ignored" | Pass |
| EXP-S1 AC3 | Search matches category or description | `e2e/filter-total.spec.js` "search matches category or description..."; `test/filter.test.js` | Pass |
| EXP-S1 AC3 | Blank search ignored | `test/filter.test.js` "empty and whitespace-only filters are ignored" | Pass |
| EXP-S1 AC4 | Clear restores full list | `e2e/filter-total.spec.js` "no match shows ... Clear filters button", "Clear restores the full list..." | Pass |
| EXP-S1 AC5 | Ordering stays newest first | `e2e/filter-total.spec.js` "filters combine, and ordering stays newest first"; `test/filter.test.js` "ordering after filtering..."; `test/api.test.js` | Pass |
| EXP-S2 AC1 | Total on load equals sum | `e2e/filter-total.spec.js` "the full list is newest date first and the total is the sum..."; `test/api.test.js` "no filters -> totalCents equals the sum..." | Pass |
| EXP-S2 AC2 | Total follows filters | `e2e/filter-total.spec.js` (date, category, search tests); `test/api.test.js` "each filter changes the total..." | Pass |
| EXP-S2 AC3 | Empty view shows ₹0.00 | `e2e/filter-total.spec.js` "no match shows the empty-view message, a zero total..."; `test/api.test.js` "a no-match filter gives a zero total" | Pass |
| EXP-S2 AC4 | Integer paise, same formatting as rows | `test/money.test.js`; `test/filter.test.js` "sumCents ..."; `test/api.test.js` "the total is exact for ten expenses of 0.10"; `e2e/add-expense.spec.js` "lakh grouping..." | Pass |
| EXP-S2 AC5 | Apply and clear without reload | `e2e/filter-total.spec.js` "Clear restores the full list and total without a page reload" | Pass |
| EXP-S3 AC1 | Per-field errors, nothing saved | `e2e/add-expense.spec.js` "an invalid add shows an error next to every bad field..."; `test/api.test.js` "all invalid fields return exact messages at once..." | Pass |
| EXP-S3 AC2 | Amount errors | `test/validation.test.js`; `e2e/add-expense.spec.js` "a zero amount and a text amount are rejected" | Pass |
| EXP-S3 AC3 | 12.34 stored as 1234 | `test/api.test.js` "decimal 12.34 is stored as 1234..."; `test/validation.test.js` | Pass |
| EXP-S3 AC4 | Date missing or invalid | `test/validation.test.js`; `test/api.test.js` "too-large amount and a leap-day date"; `e2e/add-expense.spec.js` (empty date) | Pass |
| EXP-S3 AC5 | Category missing or too long | `test/validation.test.js`; `e2e/add-expense.spec.js` | Pass |
| EXP-S3 AC6 | Description too long | `test/validation.test.js`; `e2e/add-expense.spec.js` | Pass |
| B-3 | Corrupt file banner, never overwritten, recovers | `e2e/add-expense.spec.js` "corrupt data file (B-3)"; `test/corrupt-file.test.js`; `test/store.test.js` | Pass |

## Known gaps

- The Gherkin files are specifications and are not executed by a Gherkin runner. The automated tests above are what run.
- Typing impossible dates (`2025-02-30`) in a browser is not possible with `<input type="date">`; covered at API level.
- The manual Windows checklist (P5-T7) has not been recorded here.

## Defects

None open.
