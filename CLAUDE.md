# Claude Code Orchestration Rules — Personal Expense Tracker

## Registered assistants (CodeMie)
- @expense-tracker-gap-analysis-assistant
- @expense-tracker-requirements-assistant
- @expense-tracker-planning-assistant
- @expense-tracker-design-assistant
- @expense-tracker-dev-brief-assistant
- @expense-tracker-code-review-assistant
- @expense-tracker-pr-assistant
- @expense-tracker-test-assistant
- @expense-tracker-deploy-assistant
- @expense-tracker-docs-assistant

## Tracking tools
Jira and Confluence are NOT connected. Markdown files stand in for them (group: mm-learning-group-1):
- Jira stand-in: docs/requirements/epics/, docs/requirements/stories/, docs/jira/tasks/
- Confluence stand-in: docs/confluence/
See docs/SDLC-PIPELINE.md for the full flow, including gap analysis, test, deploy and docs stages.
The app is built from scratch by this pipeline. Do not copy code from the reference project.

## Source-of-truth files (do not guess if missing)
- docs/analysis/gap-analysis.md
- docs/requirements/ (stories once approved)
- docs/plan/implementation-plan.md
- docs/architecture/architecture.md
- docs/design/HLD.md
- docs/design/LLD.md
- docs/design/wireframes.md
- docs/plan/dev-brief.md

If any are missing, stop and ask the user to provide them.

## Global constraints
- Stack: Node.js 20+, Express 5, JSON file storage (atomic writes: temp file, then rename), plain HTML/CSS/JS; tests with built-in node:test. Add a dependency only when the architecture requires it.
- Money stored as integer cents. Dates ISO YYYY-MM-DD. Month YYYY-MM.
- Currency: INR (₹), lakh/crore digit grouping, integer-only formatting. Stored as integer minor units (paise); single currency, config constant for symbol/grouping.
- No new endpoints/data collections beyond LLD.
- Never commit secrets, .env files, node_modules/, *.tmp, or the real data file under data/.

## Development loop (P0..P5)
For each phase Pn:

1. Branch from the previous phase branch. PRs are deferred until the whole app is done, so earlier phases are not on main yet:
   - P0: git checkout main ; git pull
   - P1..P5: git checkout feature/p(n-1)-<short-name>
   - git checkout -b feature/pn-<short-name>

2. Implement the phase (follow docs/plan/dev-brief.md + docs/design/LLD.md).

3. Run tests:
   - npm test
   If failing: fix until pass.

4. Diff-based code review (no PR needed yet):
   - git diff <previous phase branch, or main for P0> > drafts/review/Pn.diff   (scratch folder, git-ignored; create it if missing)
   - Call @expense-tracker-code-review-assistant with:
     * the diff contents
     * changed file list
     * story/task IDs for this phase
     * LLD excerpts if needed
   - If verdict != CLEAN: fix and repeat steps 3–4 (max 3 iterations).

5. HITL gate:
   Ask the user: "Tests pass and review verdict is CLEAN. Reply APPROVE to commit+push." (PRs are deferred to the end.)

6. After APPROVE only:
   - git add -A
   - git commit -m "<commit message from dev brief>"
   - git push -u origin feature/pn-<short-name>
   - Do NOT open a PR now. After all phases are pushed, the phase branches are combined into one branch (the last phase branch already contains the earlier ones) and @expense-tracker-pr-assistant opens ONE pull request into main (PHASE: ALL), providing branch, title, story/task IDs, npm test and E2E summaries and verdict CLEAN. The PR assistant's GitHub tool needs a human approval click, so run it in the CodeMie web chat, not the CLI. The user merges it with a normal merge commit so every phase commit stays in history, then deletes the merged branches.

Stop after pushing the branch. Do not start the next phase until the user says so.