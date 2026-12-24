#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}"

stop() {
  echo "$1. Nothing was changed." >&2
  exit 1
}

direction="${1:-forward}"
named="${2:-}"
if (($# > 2)) || { (($# > 0)) && [[ "$direction" != back ]]; }; then
  stop 'usage: swap.sh, or swap.sh back [name of the damaged database]'
fi

if [[ "$(tr '[:upper:]' '[:lower:]' <<< "$PGHOST")" == *-pooler* ]]; then
  stop 'PGHOST is a pooled address: the swap needs the direct one'
fi

if [[ "$direction" == back ]]; then
  echo 'This makes the damaged database live again.'
else
  echo 'This makes gymos_restored the live database.'
fi
typed=''
read -r -p "Check that Neon's Connect window shows the branch you mean, then type the host from it: " typed || true
if [[ "$typed" != "$PGHOST" ]]; then
  stop "PGHOST is $PGHOST, not the host you typed"
fi

sql() { psql -X --quiet --set=ON_ERROR_STOP=1 "$@"; }

list="SELECT datname || ' ' || datallowconn FROM pg_database
  WHERE datname IN ('gymos', 'gymos_restored', 'rename_helper') OR datname LIKE 'gymos\_damaged%' ORDER BY 1"
databases=''
errors=''
for via in gymos gymos_restored rename_helper; do
  if answer=$(sql --dbname="$via" --no-align --tuples-only --command="$list" 2>&1); then
    databases="$answer"
    break
  fi
  errors+="$answer"$'\n'
done
if [[ -z "$databases" ]]; then
  printf '%s' "$errors" >&2
  stop 'No database could be reached'
fi

is_open() { grep -qxF "$1 true" <<< "$databases"; }
exists() { grep -qxF -e "$1 true" -e "$1 false" <<< "$databases"; }

in_helper() {
  if ! exists rename_helper; then
    sql --dbname="$via" --command='CREATE DATABASE rename_helper'
  fi
  sql --dbname=rename_helper --file=- "$@" > /dev/null
}

finish() {
  sql --dbname=gymos --command='DROP DATABASE rename_helper'
  echo "Done on $PGHOST: $1"
}

if [[ "$direction" == forward ]]; then
  is_open gymos_restored || stop 'There is no usable gymos_restored: find your case in the table of step 5'
  if ! exists gymos; then
    exists gymos_damaged || stop 'There is no gymos'
    in_helper <<'SQL'
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
  WHERE datname = 'gymos_restored' AND usename IS NOT NULL;
ALTER DATABASE gymos_restored RENAME TO gymos;
SQL
  else
    ! exists gymos_damaged || stop 'gymos_damaged already exists: give it a dated name first, see the runbook'
    sql --dbname=gymos_restored --single-transaction \
      --command='UPDATE public.sessions SET revoked_at = now() WHERE revoked_at IS NULL' \
      --file="$(dirname "$0")/grants.sql"
    in_helper <<'SQL'
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
  WHERE datname IN ('gymos', 'gymos_restored') AND usename IS NOT NULL;
ALTER DATABASE gymos RENAME TO gymos_damaged;
ALTER DATABASE gymos_restored RENAME TO gymos;
SQL
  fi
  finish 'gymos is the restored database. The damaged one is gymos_damaged and takes no connections.'
  exit
fi

if exists gymos && exists gymos_restored; then
  ! is_open gymos || stop 'There is no swap to undo: gymos is live and gymos_restored is not in use'
  in_helper <<< 'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true;'
  finish 'gymos is open again, with the data it had.'
  exit
fi

damaged=$(grep '^gymos_damaged' <<< "$databases" | cut -d ' ' -f 1 || true)
if [[ -z "$damaged" ]]; then
  stop 'There is no swap to undo: no gymos_damaged database exists'
fi
old="${named:-$damaged}"
if [[ -z "$named" && "$damaged" != gymos_damaged ]]; then
  printf '%s\n' "$damaged" >&2
  stop 'Several or dated names: name the one to go back to, from the list above: swap.sh back <name>'
fi
grep -qxF "$old" <<< "$damaged" || stop "There is no database $old among the damaged ones"

live=false
! exists gymos || live=true
in_helper --set=old="$old" --set=live="$live" <<'SQL'
ALTER DATABASE :"old" WITH ALLOW_CONNECTIONS false;
\if :live
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false;
\endif
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
  WHERE datname IN ('gymos', :'old') AND usename IS NOT NULL;
\if :live
ALTER DATABASE gymos RENAME TO gymos_restored;
\endif
ALTER DATABASE :"old" RENAME TO gymos;
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true;
SQL
finish "gymos is $old again. The other one is gymos_restored."
