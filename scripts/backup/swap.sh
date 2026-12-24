#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}"

sql() { psql -X --quiet --set=ON_ERROR_STOP=1 "$@"; }

sql --dbname=gymos_restored --single-transaction \
  --command='UPDATE public.sessions SET revoked_at = now() WHERE revoked_at IS NULL' \
  --file="$(dirname "$0")/grants.sql"
sql --dbname=gymos_restored --command='DROP DATABASE IF EXISTS rename_helper' \
  --command='CREATE DATABASE rename_helper'

sql --dbname=rename_helper --file=- > /dev/null <<'SQL'
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
  WHERE datname IN ('gymos', 'gymos_restored') AND usename IS NOT NULL;
ALTER DATABASE gymos RENAME TO gymos_damaged;
ALTER DATABASE gymos_restored RENAME TO gymos;
SQL

sql --dbname=gymos --command='DROP DATABASE rename_helper'
echo 'gymos is now the restored database. The damaged one is gymos_damaged and takes no connections.'
