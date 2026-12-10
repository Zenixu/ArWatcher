#!/usr/bin/env bash
# Backup PostgreSQL ArWatcher via docker exec. Tanpa kredensial di script:
# pg_dump berjalan di dalam container arwatcher-db memakai user DB container.
# Output gzip bertimestamp di ~/backups/arwatcher (di luar repo), retensi
# 14 hari. Gagal = exit non-zero dan file parsial dihapus.
set -euo pipefail
umask 077
BACKUP_DIR="${ARWATCHER_BACKUP_DIR:-$HOME/backups/arwatcher}"
RETENTION_DAYS="${ARWATCHER_BACKUP_RETENTION_DAYS:-14}"
CONTAINER="${ARWATCHER_DB_CONTAINER:-arwatcher-db}"
DB_USER="${ARWATCHER_DB_USER:-arwatcher}"
DB_NAME="${ARWATCHER_DB_NAME:-arwatcher}"
mkdir -p "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M%S)"
out="$BACKUP_DIR/arwatcher-$stamp.sql.gz"
tmp="$out.tmp"
# pipefail membuat kegagalan pg_dump ikut menggagalkan pipeline ini.
if ! docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" | gzip > "$tmp"; then
  echo "backup gagal: pg_dump error" >&2
  rm -f "$tmp"
  exit 1
fi
mv "$tmp" "$out"
find "$BACKUP_DIR" -name 'arwatcher-*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
echo "backup ok: $out"
