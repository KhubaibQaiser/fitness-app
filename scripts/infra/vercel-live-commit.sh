#!/usr/bin/env bash
set -euo pipefail
host=${1:?hostname without https://}
: "${VERCEL_API_TOKEN:?set VERCEL_API_TOKEN}"
q="${VERCEL_TEAM_ID:+&teamId=$VERCEL_TEAM_ID}"
auth="Authorization: Bearer $VERCEL_API_TOKEN"
api="https://api.vercel.com"
none() { echo "no live commit found for $host" >&2; exit 1; }
id=$(curl -fsS -H "$auth" "$api/v4/aliases/$host?x=1$q" | jq -er .deploymentId) || none
sha=$(curl -fsS -H "$auth" "$api/v13/deployments/$id?withGitRepoInfo=true$q" | jq -er .gitSource.sha) || none
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || none
echo "$sha"
