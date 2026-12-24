#!/usr/bin/env bash
set -euo pipefail

: "${PING_URL:?}"
if [[ "$(curl -fsS --max-time 10 --retry 5 "$PING_URL")" != OK ]]; then
  echo 'The ping did not count: the check is missing, or its address is wrong' >&2
  exit 1
fi
