#!/usr/bin/env bash
# Run a whole workflow from the shell by calling its assistants in order. Same order as the YAML in
# .codemie/workflows/. Each step receives the original input plus ALL earlier replies, labelled.
#
#   bash .codemie/scripts/run-pipeline.sh <flow> <input-file> [task-id] [--from <step>] [--approved <file>]
#
#   plan-to-brief      : requirements -> planning -> design -> dev-brief
#   review-and-release : code-review -> (only if VERDICT: CLEAN) test -> deploy -> docs
#   open-pr            : pr (drafts title and body only; run after Gate 3, Claude then runs gh pr create)
#
#   --from <step>      : start at that step. Needed after Gate 1 so the approved requirements are not
#                        regenerated, e.g. --from planning --approved drafts/requirements/approved.md
#   --approved <file>  : text that stands in for the skipped earlier steps (added as "Approved input")
#
# Prints one line per step. Full replies are in drafts/<flow>/<step>-<task-id>.md.
# Exit code: 0 all steps ran, 1 a step failed, 2 usage error,
#            3 review verdict was not CLEAN (CHANGES_REQUESTED or CONTEXT_NEEDED; later steps skipped).
set -u

usage() { echo "usage: $0 <plan-to-brief|review-and-release|open-pr> <input-file> [task-id] [--from <step>] [--approved <file>]" >&2; exit 2; }

from=""
approved=""
pos=()
while [ $# -gt 0 ]; do
  case "$1" in
    --from)     [ $# -ge 2 ] || usage; from=$2; shift 2 ;;
    --approved) [ $# -ge 2 ] || usage; approved=$2; shift 2 ;;
    *)          pos+=("$1"); shift ;;
  esac
done
[ ${#pos[@]} -ge 2 ] || usage

flow=${pos[0]}
input=${pos[1]}
task_id=${pos[2]:-$(date +%Y%m%d-%H%M%S)}
here=$(cd "$(dirname "$0")" && pwd)
run="$here/run-assistant.sh"

case "$flow" in
  plan-to-brief)      steps="requirements planning design dev-brief" ;;
  review-and-release) steps="code-review test deploy docs" ;;
  open-pr)            steps="pr" ;;
  *) echo "unknown workflow: $flow" >&2; usage ;;
esac
[ -f "$input" ] || { echo "input file not found: $input" >&2; exit 1; }

first=${steps%% *}
if [ -n "$from" ]; then
  case " $steps " in
    *" $from "*) ;;
    *) echo "--from $from is not a step of $flow ($steps)" >&2; exit 2 ;;
  esac
  if [ "$from" != "$first" ] && [ -z "$approved" ]; then
    echo "--from $from needs --approved <file> with the output of the earlier steps" >&2; exit 2
  fi
fi
if [ -n "$approved" ] && [ ! -f "$approved" ]; then
  echo "approved file not found: $approved" >&2; exit 1
fi

work="drafts/$flow"
mkdir -p "$work"
replies=()          # "step:path" of every reply of this run
started=0
[ -z "$from" ] && started=1

for step in $steps; do
  if [ "$started" -eq 0 ]; then
    [ "$step" = "$from" ] && started=1 || continue
  fi

  msg="$work/in-$step-$task_id.md"
  cp "$input" "$msg"
  if [ -n "$approved" ]; then
    { printf '\n\n---\n## Approved input (from the earlier steps)\n\n'; cat "$approved"; } >> "$msg"
  fi
  for r in "${replies[@]+"${replies[@]}"}"; do
    name=${r%%:*}; path=${r#*:}
    { printf '\n\n---\n## Output of the %s step\n\n' "$name"; cat "$path"; } >> "$msg"
  done

  line=$(bash "$run" "$step" "$msg" "$flow" "$task_id") || { echo "$line"; echo "stopped at step: $step"; exit 1; }
  echo "$line"
  out="$work/$step-$task_id.md"
  replies+=("$step:$out")

  if [ "$step" = "code-review" ]; then
    # The last non-empty line of the review must be the verdict: CLEAN, CHANGES_REQUESTED or CONTEXT_NEEDED.
    verdict=$(grep -E 'VERDICT: (CLEAN|CHANGES_REQUESTED|CONTEXT_NEEDED)' "$out" | tail -n 1)
    echo "review ${verdict:-VERDICT missing}"
    case "$verdict" in
      *"VERDICT: CLEAN"*) ;;
      *) echo "skipped: test deploy docs (review not CLEAN)"; exit 3 ;;
    esac
  fi
done
echo "DONE flow=$flow task=$task_id"
