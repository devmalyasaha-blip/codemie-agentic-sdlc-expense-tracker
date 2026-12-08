#!/usr/bin/env bash
# Run a whole workflow from the shell by calling its assistants in order, feeding each the
# original input plus the previous step's reply. Same order as the YAML in .codemie/workflows/.
#
#   bash .codemie/scripts/run-pipeline.sh <plan-to-brief|review-and-release|open-pr> <input-file> [task-id]
#
#   plan-to-brief      : requirements -> planning -> design -> dev-brief
#   review-and-release : code-review -> (only if VERDICT: CLEAN) test -> deploy -> docs
#   open-pr            : pr (drafts title and body only; run after Gate 3, Claude then runs gh pr create)
#
# Prints one line per step. Full replies are in drafts/<flow>/<step>-<task-id>.md.
# Exit code: 0 all steps ran, 1 a step failed, 3 review verdict was not CLEAN (later steps skipped).
set -u

usage() { echo "usage: $0 <plan-to-brief|review-and-release|open-pr> <input-file> [task-id]" >&2; exit 2; }
[ $# -ge 2 ] || usage

flow=$1
input=$2
task_id=${3:-$(date +%Y%m%d-%H%M%S)}
here=$(cd "$(dirname "$0")" && pwd)
run="$here/run-assistant.sh"

case "$flow" in
  plan-to-brief)      steps="requirements planning design dev-brief" ;;
  review-and-release) steps="code-review test deploy docs" ;;
  open-pr)            steps="pr" ;;
  *) echo "unknown workflow: $flow" >&2; usage ;;
esac
[ -f "$input" ] || { echo "input file not found: $input" >&2; exit 1; }

work="drafts/$flow"
mkdir -p "$work"
prev=""
for step in $steps; do
  msg="$work/in-$step-$task_id.md"
  cp "$input" "$msg"
  if [ -n "$prev" ]; then
    {
      printf '\n\n---\nReply of the previous step:\n\n'
      cat "$prev"
    } >> "$msg"
  fi

  line=$(bash "$run" "$step" "$msg" "$flow" "$task_id") || { echo "$line"; echo "stopped at step: $step"; exit 1; }
  echo "$line"
  prev="$work/$step-$task_id.md"

  if [ "$step" = "code-review" ]; then
    # The last non-empty line of the review must be the verdict.
    verdict=$(grep -E 'VERDICT: (CLEAN|CHANGES_REQUESTED)' "$prev" | tail -n 1)
    echo "review ${verdict:-VERDICT missing}"
    case "$verdict" in
      *"VERDICT: CLEAN"*) ;;
      *) echo "skipped: test deploy docs (review not CLEAN)"; exit 3 ;;
    esac
  fi
done
echo "DONE flow=$flow task=$task_id"
