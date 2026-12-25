#!/usr/bin/env bash
set -euo pipefail

usage='usage: restore.sh <copy.dump.age> <private-key-file> <sha256 from the run log>'
copy="${1:?$usage}"
key="${2:?$usage}"
sha256="${3:?$usage}"
: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"

if [[ "$(shasum -a 256 < "$copy" | cut -d ' ' -f 1)" != "$sha256" ]]; then
  echo "$copy is not the file the backup run stored: its sha256 differs" >&2
  exit 1
fi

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
