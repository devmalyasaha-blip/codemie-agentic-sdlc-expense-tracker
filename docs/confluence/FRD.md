---
title: "FRD: Personal Expense Tracker"
space: "mm-learning-group-1"
parent: "Home"
status: "Approved scope (built)"
last_updated: "2026-11-30"
source_paths:
  - "docs/analysis/baseline.md"
  - "README.md"
  - "docs/requirements/stories/EXP-S1-filter-search-expenses.md"
  - "docs/requirements/stories/EXP-S2-expense-totals.md"
  - "docs/requirements/stories/EXP-S3-validation-per-field-errors.md"
  - "docs/tests/reports/test-report.md"
---

# Functional Requirements Document (FRD) - Personal Expense Tracker

## 1. Purpose
Define the functional requirements for the built Personal Expense Tracker features only, and provide traceability to approved user stories/baseline behaviors and to the executed automated tests.

## 2. Scope

### 2.1 In scope (built)
- Baseline behaviors:
  - B-1 Add expense
  - B-2 List expenses newest-first
  - B-3 JSON file persistence with atomic writes and corrupt-file safety
  - B-4 Server-side validation
- EXP-S1 Filter and search expenses
- EXP-S2 Show totals for the current view
- EXP-S3 Stronger validation with per-field errors

### 2.2 Out of scope (explicitly not built)
- Multi-user, authentication, multiple currencies, bank sync, receipts, mobile apps, edit, delete, export, charts.

## 3. Definitions and conventions (as implemented)
- Money:
  - Input `amount` is a JSON string (e.g. "12.34"); stored as integer paise in `amountCents`.
  - Totals are integer sums in `totalCents`.
  - Display formatting: INR with rupee symbol and lakh/crore grouping (e.g. "₹12,34,567.89").
- Dates:
  - Expense dates and filter dates are strings formatted `YYYY-MM-DD` and validated as real calendar dates.
- Data file:
  - JSON object `{ version: 1, nextId, expenses: [...] }` persisted in a single file.

## 4. Functional Requirements (FR)

Each FR is (a) built, (b) traced to a story or baseline item, and (c) traced to automated test coverage per the test report.

### FR-1 Add an expense (create)
**Requirement.** The system shall allow the user to add an expense with:
- required fields: amount, date, category
- optional field: description  
and shall persist the expense.

**Trace to scope.** Baseline B-1.

**Trace to tests.**
- Covered by: E2E add expense flows and API add tests (see Test Report; scenarios under EXP-S3 for valid/invalid add also exercise add).
- Related coverage items: EXP-S3 AC3 "decimal 12.34 is stored as 1234..." (API), plus E2E "add valid" (referenced in Test Report summary lines under EXP-S3 and B-3).

**Notes / clarifications.**
- On success, the API returns `201` with the stored expense including assigned `id` and normalized `description` (empty string when absent).

---

### FR-2 List expenses newest date first
**Requirement.** The system shall provide an expense list ordered by:
1) `date` descending (newest first), and
2) for equal dates, `id` descending.

**Trace to scope.** Baseline B-2.

**Trace to tests.**
- Test Report: EXP-S1 AC5 "Ordering stays newest first" (E2E + unit + API).
- Test Report: API test "GET orders newest date first with id descending tie-break."

---

### FR-3 Persist expenses in a single JSON data file with atomic writes
**Requirement.** The system shall store all expenses in a single JSON file and perform saves using an atomic write pattern (write temp file then rename), such that a successful write fully replaces the prior file content.

**Trace to scope.** Baseline B-3.

**Trace to tests.**
- Test Report: B-3 "Corrupt file banner, never overwritten, recovers" (E2E + unit/store tests); `test/store.test.js` "a failed write leaves state and file unchanged..." and "rename is retried on EPERM and then succeeds".
- Test Report: Store tests include "round trip: add then list" and "concurrent adds get unique sequential ids and leave no temp files."

**Notes / clarifications.**
- The data file shape is `{ "version": 1, "nextId": N, "expenses": [...] }`.
- The data file is created on the first successful save if missing.

---

### FR-4 Handle missing data file as empty tracker
**Requirement.** If the data file does not exist, the system shall treat the tracker as empty (no expenses) and shall not error.

**Trace to scope.** Baseline B-3.

**Trace to tests.**
- Test Report: Store tests include "missing file lists as empty and is created on first write."

---

### FR-5 Detect corrupt data file and fail safely without overwriting
**Requirement.** If the data file is unreadable (bad JSON, wrong shape, or wrong version), the system shall:
- refuse to overwrite the file, and
- return an error response indicating the data file is unreadable for both listing and adding.

**Trace to scope.** Baseline B-3.

**Trace to tests.**
- Test Report: B-3 "Corrupt file banner, never overwritten, recovers" (E2E + `test/corrupt-file.test.js` + `test/store.test.js`).

**Notes / clarifications.**
- Recovery is supported without server restart after the file is fixed/restored (validated in store behavior and tests per design/test report).

---

### FR-6 Validate add-expense inputs and return per-field errors
**Requirement.** When the user submits an add-expense request with invalid inputs, the system shall:
- validate each field (amount, date, category, description) on the server,
- return a structured response `{ "fieldErrors": { ... } }` containing errors for all invalid fields at once (only including keys that have errors), and
- not save any expense.

**Trace to scope.** EXP-S3 (and baseline B-4).

**Trace to tests.**
- Test Report: EXP-S3 AC1 "Per-field errors, nothing saved" (E2E + API).
- Test Report: API tests "all invalid fields return exact messages at once..."

---

### FR-7 Parse and store amount from a decimal string into integer paise
**Requirement.** For valid expenses, the system shall:
- accept `amount` as a decimal string with at most 2 decimal places,
- convert it to integer paise (`amountCents`) using string logic (no floating-point arithmetic on the raw input),
- reject non-string amounts (e.g., JSON numbers) and invalid formats.

**Trace to scope.** EXP-S3 (AC2/AC3) and baseline B-4.

**Trace to tests.**
- Test Report: EXP-S3 AC2 "Amount errors" (unit + E2E).
- Test Report: EXP-S3 AC3 "12.34 stored as 1234" (API + unit).

**Notes / clarifications.**
- Amount must be > 0 and not exceed the configured maximum (implemented; see assumptions).

---

### FR-8 Validate dates as real calendar dates in `YYYY-MM-DD`
**Requirement.** The system shall validate that:
- required expense `date` is present and is a real calendar date in `YYYY-MM-DD`, and
- filter dates (startDate/endDate) if provided are real calendar dates in `YYYY-MM-DD`.

**Trace to scope.** EXP-S3 (AC4) and EXP-S1 (date filter), plus baseline B-4.

**Trace to tests.**
- Test Report: EXP-S3 AC4 "Date missing or invalid" (unit + API + E2E for empty date).
- Test Report: EXP-S1 AC1 "Date range includes start and end" (E2E + unit).

---

### FR-9 Validate category and description lengths and types
**Requirement.** The system shall validate:
- category is required, trimmed, and within maximum length
- description is optional; when present must be text and within maximum length
and shall return per-field errors when invalid.

**Trace to scope.** EXP-S3 (AC5, AC6) and baseline B-4.

**Trace to tests.**
- Test Report: EXP-S3 AC5 "Category missing or too long" (unit + E2E).
- Test Report: EXP-S3 AC6 "Description too long" (unit + E2E).

---

### FR-10 Filter expenses by inclusive date range
**Requirement.** The system shall allow the user to filter the expense list by:
- optional `startDate` and/or `endDate`, inclusive of both bounds when provided.

**Trace to scope.** EXP-S1 (AC1).

**Trace to tests.**
- Test Report: EXP-S1 AC1 "Date range includes start and end" (E2E + unit).

---

### FR-11 Reject reversed date ranges with a field error and keep last successful view
**Requirement.** If both `startDate` and `endDate` are provided and `startDate` is after `endDate`, the system shall:
- reject the request with a structured field error on the end date field, and
- in the UI, keep displaying the last successful list/total (no partial update).

**Trace to scope.** EXP-S1 (reversed range behavior implied by AC and implemented) and wireframe state E; also described in design.

**Trace to tests.**
- Test Report: EXP-S1 AC1 "Reversed range shows error, keeps view" (E2E + API).

---

### FR-12 Filter expenses by category (case-insensitive exact match)
**Requirement.** The system shall allow filtering by category such that:
- a non-empty category filter matches expenses whose category equals the filter using case-insensitive exact match.

**Trace to scope.** EXP-S1 (AC2).

**Trace to tests.**
- Test Report: EXP-S1 AC2 "Category is case-insensitive exact match" (E2E + unit).
- Test Report: EXP-S1 AC2 "Blank category ignored" (unit).

---

### FR-13 Search expenses by text across category and description
**Requirement.** The system shall allow text search such that:
- a non-empty search term matches expenses whose category or description contains the term using case-insensitive substring match.

**Trace to scope.** EXP-S1 (AC3).

**Trace to tests.**
- Test Report: EXP-S1 AC3 "Search matches category or description" (E2E + unit).
- Test Report: EXP-S1 AC3 "Blank search ignored" (unit).

---

### FR-14 Combine filters using AND semantics and preserve ordering
**Requirement.** When multiple filters are active (date range, category, search), the system shall apply all of them (AND) and preserve the newest-first ordering.

**Trace to scope.** EXP-S1 (AC5 and combination behavior described).

**Trace to tests.**
- Test Report: EXP-S1 AC5 "filters combine, and ordering stays newest first" (E2E + unit).

---

### FR-15 Clear filters to restore the full list
**Requirement.** The UI shall provide a clear-filters action that restores the full expense list in newest-first order.

**Trace to scope.** EXP-S1 (AC4).

**Trace to tests.**
- Test Report: EXP-S1 AC4 "Clear restores full list" (E2E).

---

### FR-16 Provide "Total (current view)" equal to the sum of displayed rows
**Requirement.** The system shall compute and display a total amount for the current view such that:
- on initial load with no filters, total equals the sum of all listed expenses,
- when filters/search are applied, total equals the sum of the currently displayed (filtered) expenses,
- when there are zero expenses in view, total is zero in currency format.

**Trace to scope.** EXP-S2 (AC1-AC3) and wireframes (states A/B/C/H).

**Trace to tests.**
- Test Report: EXP-S2 AC1 "Total on load equals sum" (E2E + API).
- Test Report: EXP-S2 AC2 "Total follows filters" (E2E + API).
- Test Report: EXP-S2 AC3 "Empty view shows ₹0.00" (E2E + API).

---

### FR-17 Ensure totals and displayed amounts are consistent and based on integer paise
**Requirement.** The system shall:
- compute totals from integer paise values (no float math),
- format totals consistently with list amounts using the same formatting rules.

**Trace to scope.** EXP-S2 (AC4).

**Trace to tests.**
- Test Report: EXP-S2 AC4 "Integer paise, same formatting as rows" (unit + API + E2E).

---

### FR-18 Update list and total dynamically on apply/clear without page reload
**Requirement.** When applying or clearing filters, the system shall update the list and total without requiring a full page reload.

**Trace to scope.** EXP-S2 (AC5) and EXP-S1 interactions.

**Trace to tests.**
- Test Report: EXP-S2 AC5 "Apply and clear without reload" (E2E).

---

## 5. Non-functional requirements (only what sources state)
- NFR-1 The API shall enforce a JSON request body size limit of 10 KB for add-expense requests. (Design/README; implemented behavior includes 413 "Request body too large.")
- NFR-2 Error responses shall not include stack traces or file paths. (README/Architecture/LLD.)
- NFR-3 On Windows, the final rename during atomic write shall be retried up to 5 times on EPERM/EBUSY/EACCES. (README/LLD.)

## 6. Assumptions (implemented / confirmed by sources)
- A-1 After a successful add, the UI reloads the list with the current filters applied. (Architecture assumptions; also in HLD flow.)
- A-2 The system is single-user. (README, story phrasing.)
- A-3 Only one screen exists: the expenses page at `/`. (Wireframes.)
- A-4 "Overall total" is not built; only "Total (current view)" exists. (README/HLD/LLD.)

## 7. Open decisions / unclear items (flagged, not invented)
- OD-1 Exact error message wording is centralized and treated as fixed texts in implementation, but the requirements stories originally marked wording as "TBD". The built behavior and tests currently assert specific messages (see LLD section 6 and test report references). If requirements need formal sign-off on copy, treat the current messages as the de-facto accepted copy.
- OD-2 The baseline behaviours B-1..B-4 are defined in `docs/analysis/baseline.md`; this FRD restates only what the built app does.
