#!/usr/bin/env bash
# Clones every game in games.json into games/<slug> at its ref (or the refs_override value).
set -euo pipefail
: "${GAMES_READ_PAT:?GAMES_READ_PAT not set}"
AUTH=$(printf 'x-access-token:%s' "$GAMES_READ_PAT" | base64 | tr -d '\n')
echo "::add-mask::$AUTH"
OVR="${REFS_OVERRIDE:-}"; [ -z "$OVR" ] && OVR='{}'
jq -e . >/dev/null <<<"$OVR" || { echo "refs_override is not valid JSON"; exit 1; }
mkdir -p games
echo "| game | ref | commit |" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
echo "|---|---|---|"          >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
jq -c '.[]' games.json | while read -r g; do
  slug=$(jq -r .slug <<<"$g"); repo=$(jq -r .repo <<<"$g")
  ref=$(jq -r --arg s "$slug" '.[$s] // empty' <<<"$OVR"); [ -z "$ref" ] && ref=$(jq -r '.ref // "main"' <<<"$g")
  rm -rf "games/$slug"; git init -q "games/$slug"
  git -C "games/$slug" -c http.extraheader="AUTHORIZATION: basic $AUTH" \
      fetch -q --depth 1 "https://github.com/$repo.git" "$ref"
  git -C "games/$slug" checkout -q FETCH_HEAD
  echo "| $slug | $ref | $(git -C "games/$slug" rev-parse --short HEAD) |" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
done
