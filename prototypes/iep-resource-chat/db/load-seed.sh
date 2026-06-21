#!/bin/sh
# Reassemble db/seed.sql.gz.part-* and load into Postgres.
# Runs once on first container init via /docker-entrypoint-initdb.d/.
set -eu

SEED_DIR=/seed

if ! ls "$SEED_DIR"/seed.sql.gz.part-* >/dev/null 2>&1; then
  echo "load-seed: no seed parts at $SEED_DIR — skipping"
  exit 0
fi

echo "load-seed: streaming $(ls "$SEED_DIR"/seed.sql.gz.part-* | wc -l) seed part(s) into psql"
cat "$SEED_DIR"/seed.sql.gz.part-* \
  | gunzip -c \
  | psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB"
echo "load-seed: done"
