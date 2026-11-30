# Implementation Plan: Personal Expense Tracker

Group: mm-learning-group-1 | Status: Approved by human
Source: docs/analysis/gap-analysis.md, docs/requirements/ (EXP-E1, EXP-E2, EXP-S1..S3)

## Decisions recorded
- Currency: INR (₹) with lakh/crore grouping (e.g. ₹12,34,567.89). One currency only. Storage in integer paise (the code may still say cents). Display via an integer-only `formatMoney` helper (no Intl.NumberFormat, no float division); symbol and grouping in one config constant. Affects P1-T7 (list display), P4-T2 (total display), tests, README examples.
- Amount input: decimal, at most 2 decimals, converted to integer minor units (EXP-S3).
- Max amount default 1,000,000.00 (10 lakh), TBD confirm; may be low for large purchases.
- Source of this draft: CodeMie Planning Assistant, run chat-only; saved locally, not committed.

## 1. Stories found
- Epics: EXP-E1 (Explore expenses), EXP-E2 (Input quality)
- Stories: **EXP-S1** (filter and search, EXP-E1), **EXP-S2** (totals, EXP-E1), **EXP-S3** (per-field validation, EXP-E2)
- Baseline features B-1..B-4 have no story IDs. Their tasks are labelled "Baseline B-1..B-4".

I skipped the clarifying questions because you fixed the stack.

## 2. Scope summary
**In scope**
- Foundation: add expense, list newest first, JSON persistence with atomic writes, basic validation (Baseline B-1..B-4).
- EXP-S3: strict per-field validation. The amount is parsed from a decimal string into integer cents without floats. Date, category and description are checked. The server returns `{ fieldErrors }`.
- EXP-S1: server-side filters on date range, category and text. A clear-filters action. Newest-first order is kept.
- EXP-S2: a total for the current view, returned in the same response as the list. Formatted like the list amounts.
- Hardening: Playwright E2E tests, a build/start script, and docs.

**Out of scope**
- Multi-user, auth, multiple currencies, bank sync, receipts, mobile.
- Edit and delete, category management, export, charts and reports. These are not in the approved stories.
- An "Overall total" value. It is optional in EXP-S2 and marked TBD, so it is excluded by default.

## 3. Tech stack (fixed)
| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js 20+ | Fixed. Has built-in `node:test`. |
| Server | Express 5 (the only runtime dependency) | Fixed. |
| Storage | One JSON file, atomic write (temp file, then rename). A corrupt file is never overwritten. | Fixed. |
| Frontend | Plain HTML/CSS/JS | Fixed. No build step needed. |
| Unit and API tests | `node:test` | Fixed. No extra dependency. |
| E2E | Playwright (dev dependency) | Fixed. |
| Money and dates | Integer cents, `YYYY-MM-DD`, `YYYY-MM` | Fixed. |
| OS | Windows, run locally | Fixed. |

## 4. Delivery phases
I kept your suggested P0..P5 order. The only change is that the amount parser is written in P1 as a small, tested pure function (`parseAmountToCents`). P2 then extends it, which avoids rework.

**Why P2 (EXP-S3) comes before P3 and P4:** Validation is the foundation for trusted data. Filters and totals work on stored data, so they should only see data that has been validated.

| Phase | Name | Covers |
|---|---|---|
| P0 | Scaffolding | None. Tasks are labelled "Setup (no story)". |
| P1 | Baseline | Baseline B-1..B-4 |
| P2 | Strong validation | EXP-S3 |
| P3 | Filter and search | EXP-S1 |
| P4 | Totals | EXP-S2 |
| P5 | Hardening, E2E, build, docs | EXP-S1, EXP-S2, EXP-S3 (E2E verification) |

Every task needs a story ID, and P0 has none. P0 tasks are therefore labelled "Setup (no story)", and I have not invented IDs for them. If you want a stricter reading of the rule, merge P0 into P1 and label the tasks "Baseline B-1..B-4".

## 5. Task breakdown

### P0 Scaffolding
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P0-T1 | `package.json` with `express` as the only runtime dependency, Node `engines >=20`, and scripts `start` and `test`. | Setup (no story) | S | none |
| P0-T2 | Folder layout: `src/` (app, routes, storage, validation), `public/`, `test/`, `data/`. Add `.gitignore` with `data/*.json` and `node_modules`. | Setup (no story) | S | P0-T1 |
| P0-T3 | Minimal Express 5 app factory that takes a data file path, plus a server entry point. | Setup (no story) | S | P0-T2 |
| P0-T4 | A smoke test using `node:test` that `npm test` runs. | Setup (no story) | S | P0-T3 |

### P1 Baseline
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P1-T1 | Storage module. It loads the JSON file, and if the file is missing it starts empty. If the file is corrupt it throws a clear error and never overwrites it. It writes atomically (temp file in the same directory, then rename). It also handles Windows rename errors (retry on EPERM/EBUSY). | Baseline B-3 | M | P0-T3 |
| P1-T2 | Storage tests: round trip, corrupt file left untouched, no leftover temp files, and writes serialised. | Baseline B-3 | M | P1-T1 |
| P1-T3 | Pure helper `parseAmountToCents(string)`. It is string-based and has no floating-point arithmetic. | Baseline B-4 | S | P0-T2 |
| P1-T4 | Basic validation: amount > 0 and date present, with a minimal date check. | Baseline B-4 | S | P1-T3 |
| P1-T5 | `POST /expenses` creates an expense (id, amountCents, date, category, optional description). | Baseline B-1 | M | P1-T1, P1-T4 |
| P1-T6 | `GET /expenses` returns all expenses, newest date first. It uses a stable tie-break such as the id or creation order. | Baseline B-2 | S | P1-T1 |
| P1-T7 | Frontend page: add form and expenses table. Amounts are formatted as currency from cents using a shared `formatCents` helper (integer math only). | Baseline B-1, B-2 | M | P1-T5, P1-T6 |
| P1-T8 | API tests for add and list: ordering, persistence across an app restart, and invalid input is not saved. | Baseline B-1..B-4 | M | P1-T5, P1-T6 |

### P2 EXP-S3 Validation
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P2-T1 | Amount rules: missing, non-numeric, zero, negative, more than 2 decimals, and above the maximum. The maximum defaults to 100000000 cents, TBD confirm. Strict regex, no `Number()` or `parseFloat`. `12.34` becomes `1234`. | EXP-S3 | M | P1-T3 |
| P2-T2 | Strict date check: the `YYYY-MM-DD` format plus a real calendar date. This covers leap years and rejects 2025-02-30, and it does not use lenient `Date.parse`. No range limit by default, TBD. | EXP-S3 | M | P1-T4 |
| P2-T3 | Category: required and trimmed, max 50 characters (TBD confirm). Description: optional, max 200 characters (TBD confirm). | EXP-S3 | S | P1-T4 |
| P2-T4 | The validator collects all field errors at once. The API returns 400 with `{ fieldErrors: {...} }` and saves nothing. Error copy is short and human-friendly, exact wording TBD. | EXP-S3 | M | P2-T1, P2-T2, P2-T3 |
| P2-T5 | The form shows each error next to its field (`aria-describedby`) and keeps the user's input. | EXP-S3 | M | P2-T4 |
| P2-T6 | Unit tests: table-driven for amount and date edge cases, including `0.1+0.2`-type values, `1e3`, `.5`, `12.345`, `-1`, and `2024-02-29` vs `2023-02-29`. API tests for the response shape and for no write on failure. | EXP-S3 | M | P2-T4 |

### P3 EXP-S1 Filter and search
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P3-T1 | A pure `filterExpenses(list, filters)` function. The date range is inclusive. Category is a case-insensitive exact match (TBD confirm). `q` is a case-insensitive substring of category or description (TBD confirm). Filters combine with AND. | EXP-S1 | M | P1-T6 |
| P3-T2 | `GET /expenses` reads `startDate`, `endDate`, `category` and `q` from the query string. It reads them without mutating `req.query`, because that is read-only in Express 5. Invalid filter dates return 400 with a field error. `startDate` after `endDate` is rejected, and the exact behaviour is TBD. | EXP-S1 | M | P3-T1, P2-T2 |
| P3-T3 | Ordering stays newest first after filtering. | EXP-S1 | S | P3-T1 |
| P3-T4 | Filter form (start, end, category, search) with Apply and Clear. Clear restores the full list. | EXP-S1 | M | P3-T2 |
| P3-T5 | Unit and API tests: each filter on its own, combinations, inclusive boundaries, no matches, case handling, and ordering. | EXP-S1 | M | P3-T2 |

### P4 EXP-S2 Totals
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P4-T1 | `GET /expenses` returns `{ expenses, totalCents }`. The total is computed server-side from the filtered list, with integer sums only. | EXP-S2 | M | P3-T2 |
| P4-T2 | UI shows "Total (current view)" using the same `formatCents` as the list. An empty view shows zero in currency format. The total updates on add, apply and clear without a page reload. | EXP-S2 | M | P4-T1, P3-T4 |
| P4-T3 | Tests: no filters, filtered, empty result is 0, and cent-exact sums (for example 10 × 0.10 equals 1.00). | EXP-S2 | S | P4-T1 |
| P4-T4 | The "Overall total" is not built. It is optional and TBD, and I will only add it if you confirm. | EXP-S2 | S (conditional) | P4-T1 |

### P5 Hardening, E2E, build, docs
| Task ID | Description | Story ID | Est. | Depends on |
|---|---|---|---|---|
| P5-T1 | Playwright setup (dev dependency). It uses a temporary data file per run and works on Windows. | EXP-S1, EXP-S2, EXP-S3 | M | P4-T2 |
| P5-T2 | E2E: add a valid expense. Submit invalid input and see per-field errors with nothing saved. | EXP-S3 | M | P5-T1 |
| P5-T3 | E2E: apply and clear filters, check the order, and check that the total changes live. | EXP-S1, EXP-S2 | M | P5-T1 |
| P5-T4 | Corrupt data file behaviour: the app reports a clear error, does not overwrite the file, and a test covers it. | Baseline B-3 | S | P1-T2 |
| P5-T5 | Build/start scripts (`npm start`, `npm run test:e2e`) that work on Windows. | Setup (no story) | S | P5-T1 |
| P5-T6 | README: setup, run, test, data file location, API notes, and the TBD decisions taken. | EXP-S1, EXP-S2, EXP-S3 | S | P5-T3 |
| P5-T7 | Final regression run, a manual Windows check, and a review of the TBD items. | EXP-S1, EXP-S2, EXP-S3 | S | P5-T6 |

## 6. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Float rounding in money | Parse amounts as strings into integer cents. Never use `parseFloat` or `Number` on money. Sum integers only. Format by integer division and modulo. Test tricky values. |
| Lenient date parsing (`Date.parse` accepts 2025-02-30 or other formats) | Check with a regex, then check the year, month and day against a real calendar. Use the same function for the form and the filters. Test leap years. |
| Atomic writes on Windows (rename onto an existing file can fail with EPERM/EBUSY because of antivirus or locks) | Write the temp file in the same directory, flush it, then rename. Retry briefly on EPERM/EBUSY. Serialise writes in-process. Test on Windows. |
| Corrupt data file | On a parse error, fail loudly and never overwrite. Return a clear error and leave the file as it is. A missing file is treated as empty, but a corrupt one is not. Add a test. |
| Express 5 `req.query` is read-only | Read values from `req.query` into a new object. Never assign to or mutate `req.query`. Add an API test that exercises the filters. |
| Unconfirmed TBD defaults (matching rules, length limits, max amount, date range, error copy) | Keep the defaults in one config module, list them in the README, and confirm them before P5. |
| Playwright on Windows (browser install, port clashes) | Use a random port and a temporary data file. Document the `npx playwright install` step. |
| Scope creep from one developer working alone | Keep the phases small and do not add unapproved features such as edit, delete or export. |

## 7. Definition of done
**Per phase (P0..P5), all three required:**
1. `npm test` passes.
2. Code review verdict is **CLEAN**.
3. Human approval is given before the next phase starts.

**Task level**
- **Code:** matches the stack. `express` is the only runtime dependency. Money is integer cents. There is no float arithmetic on money. Dates and months follow their formats. Validation is on the server.
- **Tests:** new behaviour has `node:test` tests, including the failure paths. P5 adds the Playwright E2E tests.
- **Review:** the acceptance criteria of the covered story are checked one by one.
- **Docs:** the README and the TBD decisions are updated when behaviour changes.

## 8. Traceability table
| Story ID | Task IDs |
|---|---|
| EXP-S3 | P2-T1, P2-T2, P2-T3, P2-T4, P2-T5, P2-T6, P5-T1, P5-T2, P5-T6, P5-T7 |
| EXP-S1 | P3-T1, P3-T2, P3-T3, P3-T4, P3-T5, P5-T1, P5-T3, P5-T6, P5-T7 |
| EXP-S2 | P4-T1, P4-T2, P4-T3, P4-T4 (conditional), P5-T1, P5-T3, P5-T6, P5-T7 |
| Baseline B-1..B-4 (no story ID) | P1-T1..P1-T8, P5-T4 |
| Setup (no story) | P0-T1..P0-T4, P5-T5 |

## 9. Open TBD items
- Category filter is a case-insensitive exact match, and `q` is a case-insensitive substring.
- Max amount is 100000000 cents. Category max is 50 characters and description max is 200.
- There is no date range limit.
- Behaviour when `startDate` is after `endDate` is TBD. I suggest a 400 field error.
- Exact error copy is TBD.
- The "Overall total" is not built unless you ask for it.
