#!/usr/bin/env bash
set -euo pipefail
origin=${1:?https origin of the API}
rc=0
check() {
  got=$(curl -sS --max-time 30 -o /dev/null -w '%{http_code}' "$origin$1") || got="no answer"
  if [ "$got" = "$2" ]; then echo "ok $1 -> $got"; else echo "FAIL $1 -> $got (want $2)"; rc=1; fi
}
check /health/live 200
check /health/ready 200
check /internal/cron/nightly 401
exit "$rc"
