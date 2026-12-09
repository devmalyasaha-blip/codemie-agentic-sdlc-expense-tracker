#!/usr/bin/env bash
# Build the input file for an assistant, so every run gets the same pieces in the same order.
#
#   bash .codemie/scripts/make-input.sh <stage> <story-file> [--base <ref>] [--results <file>] [extra-file ...]
#   bash .codemie/scripts/make-input.sh open-pr KEY=VALUE ...
#
#   stage      : gap-analysis|requirements|planning|design|dev-brief|code-review|test|deploy|docs
#   story-file : the story or idea (for example drafts/stories/KAN-3.md)
#   --base     : add the changed-file list and the full diff against this ref (code-review, test, deploy, docs)
#   --results  : add a file with the npm test and e2e results
#   extra-file : earlier approved outputs (plan, design pages, current README or FRD, ...), each added
#                under its file name
#
#   open-pr KEY=VALUE: BRANCH TITLE JIRA SUMMARY NPM_TEST E2E HUMAN_APPROVED_PR REVIEW_FILE
#                      (optional: MODE TASKS LINKS BODY). REVIEW_FILE is the saved code-review reply; its last
#                      line becomes REVIEW_VERDICT. A missing key is left out, so the pr assistant blocks.
#
# Writes drafts/in/<stage>-<timestamp>.md and prints its path. The AUTOMATED RUN line is added by
# run-assistant.sh, not here.
set -u

usage() { sed -n '2,19p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }
[ $# -ge 1 ] || usage

root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root" || exit 1
stage=$1; shift
mkdir -p drafts/in
out="drafts/in/$stage-$(date +%Y%m%d-%H%M%S).md"

if [ "$stage" = "open-pr" ]; then
  declare -A kv
  for a in "$@"; do
    case "$a" in
      *=*) kv["${a%%=*}"]=${a#*=} ;;
      *) echo "open-pr expects KEY=VALUE, got: $a" >&2; exit 2 ;;
    esac
  done
  verdict=""
  if [ -n "${kv[REVIEW_FILE]:-}" ]; then
    [ -f "${kv[REVIEW_FILE]}" ] || { echo "review file not found: ${kv[REVIEW_FILE]}" >&2; exit 1; }
    last=$(grep -v '^[[:space:]]*$' "${kv[REVIEW_FILE]}" | tail -n 1)
    case "$last" in "VERDICT:"*) verdict=$last ;; *) verdict="VERDICT: MISSING" ;; esac
  fi
  {
    printf 'MODE: %s\n' "${kv[MODE]:-DRAFT_ONLY}"
    printf 'BASE: main\n'
    for k in BRANCH TITLE JIRA TASKS SUMMARY NPM_TEST E2E; do
      [ -n "${kv[$k]:-}" ] && printf '%s: %s\n' "$k" "${kv[$k]}"
    done
    [ -n "$verdict" ] && printf 'REVIEW_VERDICT: %s\n' "$verdict"
    for k in HUMAN_APPROVED_PR LINKS BODY; do
      [ -n "${kv[$k]:-}" ] && printf '%s: %s\n' "$k" "${kv[$k]}"
    done
  } > "$out"
  echo "$out"
  exit 0
fi

case "$stage" in
  gap-analysis|requirements|planning|design|dev-brief|code-review|test|deploy|docs) ;;
  *) echo "unknown stage: $stage" >&2; usage ;;
esac
[ $# -ge 1 ] || usage
story=$1; shift
[ -f "$story" ] || { echo "story file not found: $story" >&2; exit 1; }

base=""; results=""; extras=()
while [ $# -gt 0 ]; do
  case "$1" in
    --base)    [ $# -ge 2 ] || usage; base=$2; shift 2 ;;
    --results) [ $# -ge 2 ] || usage; results=$2; shift 2 ;;
    *)         [ -f "$1" ] || { echo "file not found: $1" >&2; exit 1; }; extras+=("$1"); shift ;;
  esac
done

{
  printf '## Story\n\n'
  cat "$story"
  printf '\n\n'
  cat .codemie/context/project-rules.md
  printf '\n## Repo files (git ls-files)\n\n'
  git ls-files src public test e2e scripts package.json | sed 's/^/- /'

  if [ "$stage" = "deploy" ]; then
    printf '\n## package.json scripts\n\n'
    node -e 'const p=require("./package.json");console.log(JSON.stringify(p.scripts,null,2))'
    printf '\n## Script headers (usage lines)\n'
    for f in scripts/*; do
      [ -f "$f" ] || continue
      printf '\n### %s\n\n' "$f"; head -n 12 "$f"
    done
  fi

  for f in "${extras[@]+"${extras[@]}"}"; do
    printf '\n\n---\n## %s\n\n' "$(basename "$f")"
    cat "$f"
  done

  if [ -n "$base" ]; then
    printf '\n\n---\n## Changed files (against %s)\n\n' "$base"
    git diff --name-status "$base" | sed 's/^/- /'
    printf '\n## Diff (against %s)\n\n```diff\n' "$base"
    git diff "$base" -- . ':(exclude)package-lock.json' ':(exclude)drafts'
    printf '```\n'
  fi

  if [ -n "$results" ]; then
    [ -f "$results" ] || { echo "results file not found: $results" >&2; exit 1; }
    printf '\n\n---\n## Test results\n\n'
    cat "$results"
  fi
} > "$out"

echo "$out"
