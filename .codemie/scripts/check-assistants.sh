#!/usr/bin/env bash
# Compare the CodeMie assistants on the platform with the registry in .codemie/assistants.conf:
# the desired model and toolkits, and markers that show each prompt was saved completely and is not stale.
# The prompts themselves are not kept in this repo; they live only on the platform.
#
#   bash .codemie/scripts/check-assistants.sh              exit 1 when anything differs
#   bash .codemie/scripts/check-assistants.sh --markers    print start/end/minLength markers of the live prompts
#                                                          (to refresh assistants.conf after a deliberate prompt change)
#
# Run it after editing an assistant in the CodeMie UI. It only reads from the platform.
# Needs: bash, grep, sed, sort, paste (all in Git Bash) and the codemie CLI. No other language.
set -u
cd "$(dirname "$0")/../.." || exit 1
command -v codemie >/dev/null 2>&1 || { echo "codemie CLI not found on PATH" >&2; exit 1; }
conf=.codemie/assistants.conf
[ -f "$conf" ] || { echo "missing $conf" >&2; exit 1; }

markers=0
[ "${1:-}" = "--markers" ] && markers=1

# Fetch the assistant as JSON and pull out the top-level fields. The JSON is pretty-printed: top-level keys
# have a 2-space indent, and the prompt is one line (newlines are written as \n, quotes as \").
fetch() { codemie sdk assistants get "$1" --json 2>/dev/null | tr -d '\r'; }
model_of()    { printf '%s\n' "$1" | grep -m1 '^  "llm_model_type": "' | sed -E 's/^[^:]*: "(.*)",?$/\1/'; }
toolkits_of() { printf '%s\n' "$1" | grep '^ *"toolkit": "' | sed -E 's/^[^:]*: "(.*)",?$/\1/' | sort | paste -sd, -; }
prompt_of()   { printf '%s\n' "$1" | grep -m1 '^  "system_prompt": "' | sed -E 's/^  "system_prompt": "(.*)",?$/\1/'; }

sorted() { printf '%s' "$1" | tr ',' '\n' | grep -v '^-$' | sort | paste -sd, -; }

problems=0
forbid=(); require=()
while IFS=$'\t' read -r key f2 f3 f4 f5 f6 f7; do
  case "$key" in ''|'#'*) continue ;; forbid) forbid+=("$f2"); continue ;; require) require+=("$f2"); continue ;; esac
  id=$f2; want_model=$f3; want_tools=$(sorted "$f4"); min=$f5; start=$f6; end=$f7
  json=$(fetch "$id")
  if [ -z "$json" ]; then echo "$key  ERROR  cannot read the assistant from the platform"; problems=$((problems+1)); continue; fi
  model=$(model_of "$json"); tools=$(toolkits_of "$json"); prompt=$(prompt_of "$json")

  if [ "$markers" -eq 1 ]; then
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$key" "$id" "$model" "${tools:--}" "$(( ${#prompt} * 9 / 10 ))" "${prompt:0:30}" "${prompt: -30}"
    continue
  fi

  issues=()
  [ "$model" = "$want_model" ] || issues+=("model is $model, expected $want_model")
  [ "$tools" = "$want_tools" ] || issues+=("toolkits are [${tools:-none}], expected [${want_tools:-none}]")
  [ "${#prompt}" -ge "$min" ] || issues+=("prompt is ${#prompt} chars, expected at least $min (truncated?)")
  [[ "$prompt" == "$start"* ]] || issues+=("prompt does not start with \"$start\"")
  [[ "$prompt" == *"$end" ]] || issues+=("prompt does not end with \"$end\"")
  for s in "${require[@]+"${require[@]}"}"; do [[ "$prompt" == *"$s"* ]] || issues+=("prompt lacks \"$s\""); done
  for s in "${forbid[@]+"${forbid[@]}"}"; do [[ "$prompt" != *"$s"* ]] || issues+=("prompt still contains \"$s\""); done

  if [ ${#issues[@]} -gt 0 ]; then
    problems=$((problems + ${#issues[@]}))
    printf '%-13s DIFF   %s\n' "$key" "$(printf '%s; ' "${issues[@]}")"
  else
    printf '%-13s OK     %s, %s, prompt %s chars\n' "$key" "$model" "${tools:-no toolkit}" "${#prompt}"
  fi
done < <(tr -d '\r' < "$conf" | grep -v '^[[:space:]]*$')

[ "$markers" -eq 1 ] && exit 0

# every assistant_id in the workflow YAML must be a registered assistant
known=$(tr -d '\r' < "$conf" | grep -v '^#' | cut -f2)
for f in .codemie/workflows/*.yaml; do
  for id in $(grep -o 'assistant_id: *[0-9a-f-]\{36\}' "$f" | sed -E 's/.*: *//'); do
    printf '%s\n' "$known" | grep -q "^$id$" || { echo "workflow $(basename "$f"): assistant_id $id is not in assistants.conf"; problems=$((problems+1)); }
  done
done

if [ "$problems" -gt 0 ]; then echo; echo "$problems difference(s) found."; exit 1; fi
echo; echo "All assistants match the registry."
