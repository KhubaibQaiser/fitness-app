#!/usr/bin/env bash
set -euo pipefail

copy="${1:?usage: restore.sh <copy.dump.age> <private-key-file>}"
key="${2:?usage: restore.sh <copy.dump.age> <private-key-file>}"
: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"

tables=$(psql -XAt --set=ON_ERROR_STOP=1 --command="SELECT count(*) FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind IN ('r', 'p') AND n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg\_%'")
if [[ "$tables" != 0 ]]; then
  echo "Database $PGDATABASE already has $tables tables: restore into an empty one" >&2
  exit 1
fi

age --decrypt --identity "$key" "$copy" \
  | pg_restore --no-owner --no-acl --exit-on-error --single-transaction --dbname="$PGDATABASE"

psql -X --set=ON_ERROR_STOP=1 --file="$(dirname "$0")/counts.sql"
echo "Restored into $PGDATABASE in $SECONDS seconds"
