# .codemie/

Everything that belongs to the CodeMie platform side of the pipeline. Project: `<codemie-project>`. Jira `KAN`, Confluence `EXPTRK`.

| Path | What it is |
|---|---|
| `workflows/plan-to-brief.yaml` | Workflow `expense-tracker-plan-to-brief` (id `a905d02e-2391-49ea-9c49-4a30af373965`): requirements, plan, design, dev brief. |
| `workflows/review-and-release.yaml` | Workflow `expense-tracker-review-and-release`: code review, tests, deploy plan, docs. Stops after the review unless the verdict is CLEAN. |
| `scripts/run-assistant.sh` | Call one assistant by name (`codemie sdk assistants chat`). Sends `AUTOMATED RUN` first unless `--interactive`. |
| `scripts/run-pipeline.sh` | Call a workflow's assistants in order from the shell. Each step gets the input plus all earlier replies. `--from <step> --approved <file>` skips approved steps. |
| `scripts/make-input.sh` | Build the input file for a stage: story, project rules, repo file list, extra files, optional diff and results; `open-pr KEY=VALUE` builds the PR request. |
| `assistants.conf` | The registry of the 10 assistants (tab separated): key, platform ID, desired model and toolkits, and markers that detect a truncated or stale prompt. The prompts themselves live only on the platform. |
| `scripts/check-assistants.sh` | Compares the live assistants with `assistants.conf` (model, toolkits, prompt markers) and the YAML IDs. Run it after editing an assistant in the CodeMie UI. Pure bash. |
| `rules/project-rules.md` | The project rules block that `make-input.sh` adds to every input. |
| `workflows/open-pr.yaml` | Workflow `expense-tracker-open-pr`: the PR assistant drafts (web UI: opens) the single PR after Gate 3. Create it on the platform with the command in the YAML header, then add its ID here. |
| `sdlc-flow.md` | The story-to-PR flow with 3 human gates. |

The scripts need bash 4 or newer (macOS ships 3.2: `brew install bash`) plus awk, sed and grep. The scripts are plain bash: they run on Linux, macOS and Git Bash on Windows. The only requirement is the `codemie` CLI on PATH and logged in.

## Assistants
| Name | ID |
|---|---|
| gap-analysis | 0f3deda9-814d-4bd8-96eb-fe4f8a5850fc |
| requirements | 3a4d4930-8bbe-45eb-abce-fdbc098415a3 |
| planning | 15e53f0b-0b44-481e-988e-be0a9a39bda6 |
| design | e95b7557-6128-4c78-860a-28dc2afaae4d |
| dev-brief | 3557ea9b-4bdf-42ae-b9f6-936bbc951390 |
| code-review | 196a2543-5b7a-49fa-b0da-d9c32dd59a4e |
| pr | 9c2080dd-a0fd-4d68-be53-eba8142e1e48 |
| test | e144210b-40c0-4122-a6ed-80a98ce786e3 |
| deploy | dbeab9c7-8f3b-4aab-b9a0-e78d806941f6 |
| docs | 426938d5-4d19-4381-aebd-f728e32245ce |

If an assistant is recreated, update its row in `assistants.conf` and the `assistant_id` lines in the three YAML files; `check-assistants.sh` flags any YAML ID that is not in the registry.

## Usage
```bash
# build the input, then call one assistant
in=$(bash .codemie/scripts/make-input.sh requirements drafts/stories/KAN-3.md)
bash .codemie/scripts/run-assistant.sh requirements "$in" requirements

# a whole workflow; after Gate 1 start at planning with the approved requirements
bash .codemie/scripts/run-pipeline.sh plan-to-brief "$in" --from planning --approved drafts/requirements/approved.md
bash .codemie/scripts/run-pipeline.sh review-and-release "$in"

# PR draft after Gate 3 (gh pr create opens it)
in=$(bash .codemie/scripts/make-input.sh open-pr BRANCH=story/KAN-3-x TITLE="KAN-3: x" JIRA=KAN-3 SUMMARY="..." NPM_TEST="96 passed, 0 failed" E2E="9 passed, 0 failed" REVIEW_FILE=drafts/review-and-release/code-review-<task>.md HUMAN_APPROVED_PR=YES)
bash .codemie/scripts/run-pipeline.sh open-pr "$in"
```
Each step's full reply is saved under `drafts/<flow>/`; only a one-line status is printed. `run-pipeline.sh` exits 3 when the review verdict is not CLEAN.

## Notes
- The `codemie` CLI cannot run workflows. The shell runner replays the same assistants in the same order instead, so it needs no SDK internals.
- The assistants have no GitHub tool: the input must contain everything they need (story key, changed files, diff, test results).
- Integrations (`expense-tracker-jira`, `expense-tracker-confluence`, `expense-tracker-git`) live on the platform. Tokens are never stored in this repo.
