#!/usr/bin/env bash
# Call one CodeMie assistant from the shell (CodeMie workflows cannot be run from the CLI).
#
#   bash .codemie/scripts/run-assistant.sh [--interactive] <assistant> <input-file> [stage] [task-id]
#
#   --interactive: send the file as it is. Without it, the message starts with "AUTOMATED RUN",
#                  so the assistant asks no questions and prints no approval line.
#   assistant    : gap-analysis|requirements|planning|design|dev-brief|code-review|pr|test|deploy|docs
#   input-file   : file whose contents are sent as the message (see make-input.sh)
#   stage        : output folder name under drafts/ (default: the assistant name)
#   task-id      : suffix for the output file (default: timestamp)
#
# Prints one status line ("OK ... output=<path>" or "FAILED ...") so the caller's context stays small.
# Needs: bash, the `codemie` CLI (logged in). Works on Linux, macOS and Git Bash on Windows.
set -u

usage() { echo "usage: $0 [--interactive] <assistant> <input-file> [stage] [task-id]" >&2; exit 2; }

interactive=0
if [ "${1:-}" = "--interactive" ]; then interactive=1; shift; fi
[ $# -ge 2 ] || usage

assistant=$1
input=$2
stage=${3:-$assistant}
task_id=${4:-$(date +%Y%m%d-%H%M%S)}

case "$assistant" in
  gap-analysis) id=0f3deda9-814d-4bd8-96eb-fe4f8a5850fc ;;
  requirements) id=3a4d4930-8bbe-45eb-abce-fdbc098415a3 ;;
  planning)     id=15e53f0b-0b44-481e-988e-be0a9a39bda6 ;;
  design)       id=e95b7557-6128-4c78-860a-28dc2afaae4d ;;
  dev-brief)    id=3557ea9b-4bdf-42ae-b9f6-936bbc951390 ;;
  code-review)  id=196a2543-5b7a-49fa-b0da-d9c32dd59a4e ;;
  pr)           id=9c2080dd-a0fd-4d68-be53-eba8142e1e48 ;;
  test)         id=e144210b-40c0-4122-a6ed-80a98ce786e3 ;;
  deploy)       id=dbeab9c7-8f3b-4aab-b9a0-e78d806941f6 ;;
  docs)         id=426938d5-4d19-4381-aebd-f728e32245ce ;;
  *) echo "unknown assistant: $assistant" >&2; usage ;;
esac

[ -f "$input" ] || { echo "input file not found: $input" >&2; exit 1; }
command -v codemie >/dev/null 2>&1 || { echo "codemie CLI not found on PATH" >&2; exit 1; }

out_dir="drafts/$stage"
out_file="$out_dir/$assistant-$task_id.md"
mkdir -p "$out_dir"

message=$(cat "$input")
if [ "$interactive" -eq 0 ]; then
  case "$message" in
    "AUTOMATED RUN"*) ;;
    *) message=$(printf 'AUTOMATED RUN\n\n%s' "$message") ;;
  esac
fi

# 'sdk assistants chat' is stateless and works with any assistant ID.
if ! result=$(codemie sdk assistants chat "$id" "$message" --timeout 600); then
  echo "FAILED assistant=$assistant (codemie exited non-zero)"
  exit 1
fi
if [ -z "$(printf '%s' "$result" | tr -d '[:space:]')" ]; then
  echo "FAILED assistant=$assistant (empty reply)"
  exit 1
fi

printf '%s\n' "$result" > "$out_file"
echo "OK assistant=$assistant output=$out_file chars=${#result}"
