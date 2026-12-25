#!/usr/bin/env bash
set -euo pipefail
name=${1:?environment name}
asks=$(gh api "repos/$GITHUB_REPOSITORY/environments/$name" --jq 'any(.protection_rules[]; (.reviewers // []) | length > 0)') || asks=unknown
[ "$asks" = true ] || { echo "$name has no required reviewer, or it could not be read" >&2; exit 1; }
