#!/usr/bin/env bash
# Run on an isolated PostgreSQL host. Supply DATABASE_URL for the source and
# PGHOST/PGUSER/PGPASSWORD for the disposable target cluster.
set -euo pipefail
umask 077
: "${DATABASE_URL:?Missing source}"
dir=$(mktemp -d "${BACKUP_DIR:-${TMPDIR:-/tmp}}/interior.XXXXXXXX")
dump="$dir/data.dump"
db="restore_$(date +%s)_$RANDOM"
start=$SECONDS
pg_dump --no-owner -Fc -f "$dump" "$DATABASE_URL"
pg_restore --list "$dump" >/dev/null
(cd "$dir" && sha256sum data.dump > data.sha256 && sha256sum -c data.sha256)
createdb "$db"
trap 'dropdb "$db"' EXIT
pg_restore -e -x -O -d "$db" "$dump"
psql -X -v ON_ERROR_STOP=1 -d "$db" -c "SELECT (SELECT count(*) FROM schema_versions) migrations,
 (SELECT count(*) FROM bank_references) bank_refs,(SELECT count(*) FROM cancellation_events) cancellations,
 (SELECT count(*) FROM orders) orders,(SELECT count(*) FROM invoices) invoices,
 (SELECT count(*) FROM project_photos) photos,(SELECT count(*) FROM tender_files) attachments,
 (SELECT count(*) FROM uploads WHERE bytes IS NOT NULL) embedded,
 (SELECT count(*) FROM uploads WHERE object_key IS NOT NULL) external_objects"
if [[ -n "${BACKUP_DIR:-}" ]]; then
  date -u > "$dir/restored-at"
  cp "$dir/restored-at" "$BACKUP_DIR/.restore-ok"
fi
echo "Restore completed in $((SECONDS-start)) seconds. Archive $dump"
