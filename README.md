# Personal Expense Tracker

A single-user personal expense tracker: a small HTML/CSS/JS page on top of an Express 5 API that keeps its data in one JSON file. Amounts are in INR (₹) with lakh/crore grouping, for example ₹12,34,567.89.

It was built from scratch by an AI-assisted SDLC pipeline (CodeMie assistants, with three human approval gates: requirements, plan and design, and final acceptance). Flow: [.codemie/sdlc-flow.md](.codemie/sdlc-flow.md).

## Setup

Requires Node.js 20 or newer.

```sh
npm install
npx playwright install chromium   # one-time, only needed for the browser tests
```

## Run

```sh
npm start
```

Then open the printed address (default http://localhost:3000).

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `DATA_FILE` | `data/expenses.json` | Where the data is stored (the file is git-ignored and created on the first save) |

## Test

```sh
npm test            # unit and API tests (node:test)
npm run test:e2e    # Playwright browser tests
```

The browser tests start their own copy of the server on a free port with a temporary data file, so your real data file is never touched.

## Build and deploy locally (Windows)

```sh
npm run build    # runs the tests, then creates dist/app (runtime files + production dependencies only)
powershell -ExecutionPolicy Bypass -File scripts/deploy-local.ps1
powershell -ExecutionPolicy Bypass -File scripts/stop-local.ps1
```

The deploy copies the build into `C:\expense-tracker-local\releases\<timestamp>`, keeps your data in `C:\expense-tracker-local\data` (never overwritten), starts the app and runs smoke checks. To roll back, pass `-Release <older folder name>`. Details: [Deployment Notes](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2195457/Expense+Tracker+Deployment+Notes). Other documents: see **Documentation** below.

## Features

- Add an expense (amount, date, category, optional description) with per-field error messages.
- List expenses, newest date first.
- Filter by date range, category and text, and clear the filters.
- A "Total (current view)" that always matches the rows on screen.

## API

Only these routes exist (plus `GET /`, which serves the page).

**`POST /expenses`** with `{ "amount": "12.34", "date": "2025-03-14", "category": "Food", "description": "Lunch" }`. The amount is a string and `description` is optional.
- `201` returns `{ id, amountCents, date, category, description }`.
- `400` returns `{ "fieldErrors": { "amount": "...", ... } }` with only the fields that have errors, all at once. Nothing is saved.
- `400 { "error": "Invalid request body." }` for malformed JSON, `413` for a body over 10 KB.

**`GET /expenses`** with optional `startDate`, `endDate`, `category` and `q`.
- `200` returns `{ expenses, totalCents }`: the filtered list, newest date first (ties: higher id first), and the integer sum of those rows (`0` when empty).
- `400 { "fieldErrors": { "startDate" | "endDate": "..." } }` for an invalid date or a reversed range. `400 { "error": "Invalid query parameters." }` for a repeated parameter.

Any other route returns `404 { "error": "Not found." }`. Error responses never contain stack traces or file paths.

## Data and money

- Money is stored as integer paise in `amountCents`. The amount you type is a decimal string, converted by string logic only, so there is no floating-point arithmetic on money.
- Dates are `YYYY-MM-DD`, validated as real calendar dates.
- The data file is `{ "version": 1, "nextId": N, "expenses": [ { id, amountCents, date, category, description } ] }`.
- Writes are atomic (temp file, then rename). A missing file means an empty tracker.
- A **corrupt** file (bad JSON, wrong shape or version) is never overwritten. Every request returns `500 { "error": "Data file is unreadable. Fix or restore it, then try again." }`, and once you fix or restore the file, the running app recovers without a restart.
- **Windows:** the final rename is retried up to 5 times on `EPERM`, `EBUSY` or `EACCES`, because antivirus and indexers can briefly lock a file.

## Decisions taken for each open question

| Question | Decision | Where |
|---|---|---|
| Maximum amount | 10,00,000.00 (100000000 paise) | `LIMITS.MAX_AMOUNT_CENTS` in `src/config.js` |
| Category and description length | 1 to 50 and 0 to 200 characters, trimmed, JavaScript string length | `LIMITS` in `src/config.js` |
| Category filter | Case-insensitive **exact** match (`foo` does not match `food`) | `src/filter.js` |
| Text search `q` | Case-insensitive substring of category or description | `src/filter.js` |
| Combined filters | All active filters apply (AND); date range is inclusive | `src/filter.js` |
| Date range limit | None | n/a |
| Reversed range (start after end) | `400`, error shown on the end date | `src/validation.js` |
| Error wording | Fixed texts, kept in one place | `MESSAGES` in `src/config.js` |
| Overall total | Not built; only the total for the current view | n/a |
| Port and variables | `PORT` 3000 and `DATA_FILE` are project choices | `src/server.js` |

## Project structure

```
src/         server.js (entry), app.js, routes/expenses.js, store.js, validation.js, filter.js, config.js
public/      index.html, app.js, money.js, styles.css
test/        unit and API tests          test-support/   shared test helpers
e2e/         Playwright specs and config
```

## Out of scope

Multi-user, authentication, multiple currencies, bank sync, receipts, mobile apps, edit, delete, export and charts.

## Documentation
Stories live in Jira project `KAN`. Approved documents live in Confluence space `EXPTRK`; the repo keeps no copy.

| Document | Page |
|---|---|
| FRD | [Expense Tracker FRD](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2129921/Expense+Tracker+FRD) |
| Gap analysis | [Expense Tracker Gap Analysis](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2359297/Expense+Tracker+Gap+Analysis) |
| Implementation plan | [Expense Tracker Implementation Plan](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2228225/Expense+Tracker+Implementation+Plan) |
| Dev brief | [Expense Tracker Dev Brief](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2424833/Expense+Tracker+Dev+Brief) |
| Architecture | [Expense Tracker Architecture](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2162689/Expense+Tracker+Architecture) |
| HLD | [Expense Tracker HLD](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2260993/Expense+Tracker+HLD) |
| LLD | [Expense Tracker LLD](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2392065/Expense+Tracker+LLD) |
| Wireframes | [Expense Tracker Wireframes](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2326529/Expense+Tracker+Wireframes) |
| Test report | [Expense Tracker Test Report](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2293761/Expense+Tracker+Test+Report) |
| Deployment notes | [Expense Tracker Deployment Notes](https://epam-team-m5vvdlaq.atlassian.net/wiki/spaces/EXPTRK/pages/2195457/Expense+Tracker+Deployment+Notes) |
