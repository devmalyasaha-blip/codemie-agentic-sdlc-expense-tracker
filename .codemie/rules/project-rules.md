## Project rules
- Stack: Node.js 20+, Express 5 (the only runtime dependency), one JSON data file with atomic writes (temp file, then rename), plain HTML/CSS/JS, tests with node:test (npm test), Playwright for end-to-end tests (npm run test:e2e). Add a dependency only when the architecture requires it.
- Money is stored as integer paise (field amountCents). Dates are ISO YYYY-MM-DD. Months are YYYY-MM.
- Currency is INR with lakh/crore digit grouping, integer-only formatting, one currency.
- No new endpoints or data collections beyond the approved LLD.
- Never commit secrets, .env files, node_modules/, *.tmp, or the real data file under data/.
- Out of scope unless a story says otherwise: multi-user, authentication, multiple currencies, bank sync, receipts, mobile apps.
