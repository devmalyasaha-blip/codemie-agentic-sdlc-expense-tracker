# Agentic SDLC Pipeline — Personal Expense Tracker

## Goal
Build the expense tracker from scratch with an AI-driven SDLC. Every phase is run by a CodeMie assistant, with a Human-in-the-Loop (HITL) gate after each one. Capstone project group: `mm-learning-group-1`.

The reference project (`claude-agentic-sdlc-expense-tracker`) is used only for conventions. Its code is NOT copied. The pipeline produces this app itself.

## Orchestrator
Claude Code (codemie-claude) is the runtime orchestrator. It calls CodeMie assistants as subagents. Claude reads orchestration rules from `CLAUDE.md`.

### Assistants
| Stage | Assistant | Status |
|---|---|---|
| Gap analysis | @expense-tracker-gap-analysis-assistant | exists (v2, ID 0f3deda9-814d-4bd8-96eb-fe4f8a5850fc) |
| Requirements | @expense-tracker-requirements-assistant | exists |
| Planning | @expense-tracker-planning-assistant | exists |
| Design | @expense-tracker-design-assistant | exists |
| Dev brief | @expense-tracker-dev-brief-assistant | exists |
| Development | Claude Code CLI via CodeMie (human runs the prompts) | n/a |
| Code review | @expense-tracker-code-review-assistant | exists |
| PR | @expense-tracker-pr-assistant | exists |
| Test (Gherkin + Playwright) | @expense-tracker-test-assistant | exists (v3, ID e144210b-40c0-4122-a6ed-80a98ce786e3), tested 17/17 |
| Build + local deploy | @expense-tracker-deploy-assistant | exists (v3, ID dbeab9c7-8f3b-4aab-b9a0-e78d806941f6), tested 17/17 |
| Documentation | @expense-tracker-docs-assistant | exists (v2, ID 426938d5-4d19-4381-aebd-f728e32245ce), tested 16/16 |

## Tracking tools (Jira and Confluence are NOT connected)
Markdown files stand in for both. Each file names the group `mm-learning-group-1` in its header.
- Jira stand-in: epics in `docs/requirements/epics/`, stories in `docs/requirements/stories/` (use `TEMPLATE-story.md`), tasks in `docs/jira/tasks/`.
- Confluence stand-in: pages in `docs/confluence/` (FRD, architecture, HLD, LLD, wireframes, test report, deployment notes).

## Repo artifact locations
- Gap analysis: `docs/analysis/gap-analysis.md`
- Requirements (Jira stand-in): `docs/requirements/`, tasks in `docs/jira/tasks/`
- Plan: `docs/plan/implementation-plan.md`
- Architecture: `docs/architecture/architecture.md`
- Design: `docs/design/HLD.md`, `docs/design/LLD.md`, `docs/design/wireframes.md`
- Confluence stand-in pages: `docs/confluence/`
- Dev brief / prompts: `docs/plan/dev-brief.md`
- Scratch work (git-ignored, local only): `drafts/` (assistant drafts, review diffs)
- App code: `server.js`, `src/`, `public/`
- Automated tests: `test/` (unit and API, `node:test`), `test-support/` (helpers), `e2e/` (Playwright)
- Gherkin test cases: `docs/tests/features/*.feature`
- Test reports: `docs/tests/reports/`
- Build scripts and artefact: `scripts/build/`, `dist/` (artefact is not committed)
- README: `README.md` (part of the code base)

## Stack
Node.js 20+, Express 5, JSON file storage with atomic writes, plain HTML/CSS/JS, `node:test`, Playwright for end-to-end tests. See `CLAUDE.md` for the binding rules.

## HITL gates (mandatory)
1. Gap analysis approved
2. Requirements (epics, stories, tasks) approved before commit
3. Plan approved before commit
4. Design approved before commit
5. Dev brief approved before starting coding
6. For each phase P0..P5:
   - `npm test` passes
   - Code review verdict = CLEAN
   - Human approves commit + push (the PR is opened once, at the end)
7. Test cases (Gherkin) and Playwright results reviewed
8. Build artefact and local deployment reviewed
9. Documentation reviewed
10. Human merges the single PR to main

## End-to-end execution checklist
### A) Gap analysis
- Run the gap-analysis assistant on the app idea or baseline. Output: gaps and enhancements in `docs/analysis/gap-analysis.md`.
- Human reviews and picks the enhancements to build.

### B) Requirements
- Run @expense-tracker-requirements-assistant. Output: epics, stories and tasks as markdown (Jira stand-in).
- Human reviews; when ready, approve commit.

### C) Planning
- Run @expense-tracker-planning-assistant using the approved stories.
- Human reviews; approve commit to `docs/plan/implementation-plan.md`.

### D) Design
- Run @expense-tracker-design-assistant using stories + plan.
- Output: architecture, HLD, LLD, wireframes, mirrored in `docs/confluence/`.
- Human reviews; approve commit.

### E) Dev brief
- Run @expense-tracker-dev-brief-assistant using plan + design.
- Save the approved output to `docs/plan/dev-brief.md`.

### F) Development + review loop (Claude Code via CodeMie)
For each phase (P0..P5), follow `CLAUDE.md`:
- branch from the previous phase branch → implement → `npm test` → diff review → fix loop → approval → commit/push (no PR yet)
- Phase branches are stacked; at the end the last branch (which contains every phase) goes into one PR

### G) Testing
- Test assistant writes Gherkin cases to `docs/tests/features/`; the Playwright scripts in `e2e/` are written during phase P5.
- Run the Playwright suite; store the report in `docs/tests/reports/`.
- Human reviews results.

### H) Build and local deployment
- Deploy assistant writes build scripts to `scripts/build/`, builds the deployable artefact, and deploys it locally.
- Human reviews.

### I) Documentation
- Docs assistant updates `README.md` and the `docs/confluence/` pages.
- Human reviews.

### J) PR and merge
- One PR (`PHASE: ALL`) is opened by @expense-tracker-pr-assistant, from the CodeMie web chat because its GitHub tool needs a human approval click. The GitHub token behind the integration needs Pull requests: Read and write.
- Human reviews in GitHub and merges with a normal merge commit, then deletes the merged branches.

## Notes
- Workflows in CodeMie may be used to demonstrate Requirements/Plan/Design/DevBrief sequencing, but development is executed in Claude Code CLI.
- The test tool is Playwright, as listed in the capstone deliverables. The demo-flow text mentions Selenium and JUnit; confirm with the instructors if needed.
