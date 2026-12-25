#!/usr/bin/env bash
set -euo pipefail
project=${1:?project name}
sha=${2:?full commit}
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "the commit must have 40 characters" >&2; exit 1; }
: "${VERCEL_API_TOKEN:?set VERCEL_API_TOKEN}" "${GITHUB_REPOSITORY_ID:?set GITHUB_REPOSITORY_ID}"
q="x=1${VERCEL_TEAM_ID:+&teamId=$VERCEL_TEAM_ID}"
auth="Authorization: Bearer $VERCEL_API_TOKEN"
api="https://api.vercel.com"
id=$(curl -fsS --max-time 60 -X POST -H "$auth" -H 'Content-Type: application/json' "$api/v13/deployments?forceNew=1&$q" \
  -d "$(jq -n --arg n "$project" --arg s "$sha" --arg i "$GITHUB_REPOSITORY_ID" \
    '{name:$n, project:$n, target:"production", gitSource:{type:"github", ref:"main", sha:$s, repoId:($i|tonumber)}}')" | jq -er .id)
state=""
for _ in $(seq 1 90); do
  d=$(curl -fsS --retry 5 --retry-all-errors --max-time 30 -H "$auth" "$api/v13/deployments/$id?$q")
  state=$(jq -r '[.readyState, .readySubstate // empty] | join(" ")' <<<"$d")
  echo "$project ${sha:0:9} deployment $id: $state"
  case "$state" in
    "READY PROMOTED") echo "live: https://$(jq -r .url <<<"$d")"; exit 0 ;;
    ERROR*|CANCELED*) echo "the build failed: $(jq -r .inspectorUrl <<<"$d")" >&2; exit 1 ;;
  esac
  sleep 10
done
case "$state" in
  READY*) echo "$project is built but not live after 15 minutes: see \"Built but not live\" in docs/runbooks/release.md" >&2 ;;
  *) echo "$project is not built after 15 minutes: $(jq -r .inspectorUrl <<<"$d")" >&2 ;;
esac
exit 1
