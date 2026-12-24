#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"
: "${BACKUP_AGE_RECIPIENTS:?}" "${BACKUP_MIN_BYTES:?}" "${BACKUP_PREFIX:?}"
: "${R2_ENDPOINT:?}" "${R2_BUCKET:?}"

if [[ "$PGHOST" == *-pooler* ]]; then
  echo 'PGHOST is a pooled address: pg_dump needs the direct one' >&2
  exit 1
fi

clients=$(psql -XAt --no-password --set=ON_ERROR_STOP=1 --command='SELECT count(*) FROM public.clients')
if [[ "$clients" == 0 ]]; then
  echo 'The clients table is empty: not stored as a backup' >&2
  exit 1
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/gymos-backup.XXXXXX")
trap 'rm -rf "$work"' EXIT
printf '%s\n' "$BACKUP_AGE_RECIPIENTS" > "$work/recipients"
copy="$work/dump.age"

pg_dump --format=custom --no-password --lock-wait-timeout=60s \
  | age --encrypt --recipients-file "$work/recipients" > "$copy"

if (($(wc -c < "$copy") < BACKUP_MIN_BYTES)); then
  echo "The copy is smaller than $BACKUP_MIN_BYTES bytes: not uploaded" >&2
  exit 1
fi

key="$BACKUP_PREFIX/$(date -u +%Y%m%dT%H%M%SZ).dump.age"
md5=$(openssl md5 -binary "$copy" | base64)
AWS_REQUEST_CHECKSUM_CALCULATION=WHEN_REQUIRED aws s3api put-object \
  --endpoint-url "$R2_ENDPOINT" --region auto \
  --bucket "$R2_BUCKET" --key "$key" --body "$copy" --content-md5 "$md5" > /dev/null
echo "Stored $key"
