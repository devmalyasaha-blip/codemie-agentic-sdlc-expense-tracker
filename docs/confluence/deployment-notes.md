# Deployment Notes: Personal Expense Tracker (local Windows)

Scripts were drafted by `@expense-tracker-deploy-assistant` and then corrected and verified by running them (see "Verified").

## Build

```sh
npm run build
```

Runs `npm test` first (the build stops if it fails), then creates `dist/app/` with only `src/`, `public/`, `package.json`, `package-lock.json`, production `node_modules` (`npm ci --omit=dev`) and `BUILD-INFO.json`. It never includes `test/`, `e2e/`, `docs/`, `data/` or dev dependencies. `dist/` is git-ignored. Use `node scripts/build/build.js --skip-tests` to skip the test run.

## Deploy

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build\deploy-local.ps1
```

| Parameter | Default | Meaning |
|---|---|---|
| `-DeployRoot` | `C:\expense-tracker-local` | Where releases, data and runtime files live |
| `-Port` | `3000` | Port to listen on |
| `-Release` | (new build) | Name of an existing folder under `releases\` to start instead (rollback) |

Layout under the deploy root:

```
releases\<yyyyMMdd-HHmmss>\   one folder per deploy (kept, never edited)
data\expenses.json            the real data; outside every release, never copied over or deleted
runtime\app.pid               process id of the running app
runtime\current-release.txt   name of the release that is running
runtime\server.log, server.err.log
```

The script stops the running app (if any), copies `dist\app` into a new release folder, starts `node src\server.js` in the background with `PORT` and `DATA_FILE` set, and runs smoke checks: `GET /` returns 200, and `GET /expenses` returns 200 with `expenses` and `totalCents`. The smoke checks only read, so they never write to your data. If a smoke check fails, the new process is stopped and the data file is untouched.

## Stop

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build\stop-local.ps1
```

## Rollback

Every deploy keeps its release folder, so rolling back is a restart of an older one:

```powershell
Get-ChildItem C:\expense-tracker-local\releases
powershell -ExecutionPolicy Bypass -File scripts\build\deploy-local.ps1 -Release 20261130-120000
```

The data file is not touched. Delete old release folders by hand when you no longer need them.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "No build found. Run: npm run build" | Run `npm run build` from the repo root first |
| Smoke check fails or times out | Port in use: try `-Port 3001`. Read `runtime\server.err.log` |
| Script blocked by execution policy | Use `-ExecutionPolicy Bypass` as shown |
| Page shows "Data file is unreadable" | The data file is corrupt and is never overwritten. Fix or restore `data\expenses.json`; no restart is needed |

## Verified (2026-11-30, Windows 11, PowerShell 5.1, Node v22.18.0)

Run against a throwaway deploy root on port 3457: first deploy and smoke checks passed; an expense added through the API survived a redeploy; rollback to the first release started that release; stop ended the process and removed the PID file; the real `data/expenses.json` in the repo was never involved.
