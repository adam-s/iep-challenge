#!/bin/sh
# Maintainer-only: regenerate db/seed.sql.gz.part-* from the running Postgres.
# Run after a fresh `npm run wwc:ingest` or whenever the corpus changes.
#
#   ./scripts/dump-seed.sh
#
# Override container name with SEED_CONTAINER=... if you renamed the service.
set -eu

HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$HERE/db"
CONTAINER="${SEED_CONTAINER:-iep-resource-chat-postgres-1}"

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "dump-seed: container '$CONTAINER' is not running" >&2
  echo "  start it with: docker compose up -d" >&2
  exit 1
fi

mkdir -p "$OUT"
rm -f "$OUT"/seed.sql "$OUT"/seed.sql.gz "$OUT"/seed.sql.gz.part-*

echo "dump-seed: pg_dump -> $OUT/seed.sql"
docker exec "$CONTAINER" pg_dump -U postgres -d iep_resource_chat \
  --data-only --no-owner --no-privileges \
  -t sources -t document_pages -t chunks > "$OUT/seed.sql"

echo "dump-seed: gzip -9"
gzip -9 "$OUT/seed.sql"

echo "dump-seed: split -b 35m"
split -b 35m "$OUT/seed.sql.gz" "$OUT/seed.sql.gz.part-"
rm "$OUT/seed.sql.gz"

ls -lah "$OUT"/seed.sql.gz.part-*
echo "dump-seed: commit these to ship the corpus."
