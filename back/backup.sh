#!/usr/bin/env bash
#
# Backs up the daasrule database from the running Compose stack to ./backups on the host.
# The database is the one irreplaceable thing here, so run this on a schedule and copy the
# result off the server (see the cron example at the bottom).
#
#   ./backup.sh
#
# Restore is deliberately not automated - it's a rare, careful operation. See DEPLOY.md.

set -euo pipefail
cd "$(dirname "$0")"

DB_NAME="daasrule"
STAMP="$(date +%Y%m%d-%H%M%S)"
HOST_DIR="./backups"
TARGET="${HOST_DIR}/${DB_NAME}-${STAMP}.dump"
RETENTION_DAYS=14

mkdir -p "$HOST_DIR"

echo "[backup] pg_dump ${DB_NAME} ..."
# Runs inside the db container over its local socket, so no password is passed here or shows
# up in the process list. Custom format (-Fc) is compressed and lets pg_restore pick objects.
# Written to a temporary name first so a failed dump never looks like a good backup.
docker compose exec -T db pg_dump -U postgres -Fc "$DB_NAME" > "${TARGET}.partial"
mv "${TARGET}.partial" "$TARGET"

# Prune old host backups.
find "$HOST_DIR" -name "${DB_NAME}-*.dump" -type f -mtime +${RETENTION_DAYS} -delete 2>/dev/null || true

echo "[backup] done: ${TARGET}"
echo "[backup] REMEMBER: copy backups off this server (another host, S3, etc.) - a backup"
echo "         that only lives on the same machine as the database doesn't survive losing it."

# ---------------------------------------------------------------------------
# Schedule it (run `crontab -e` on the server), e.g. nightly at 03:00:
#   0 3 * * * /path/to/daasrule/back/backup.sh >> /var/log/daasrule-backup.log 2>&1
#
# And test a restore at least once - an untested backup is not a backup.
# ---------------------------------------------------------------------------
