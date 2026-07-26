#!/usr/bin/env bash
#
# Backs up the daamtavre database from the running Compose stack to ./backups on the host.
# The database is the one irreplaceable thing here, so run this on a schedule and copy the
# result off the server (see the cron example at the bottom).
#
#   ./backup.sh
#
# Restore is deliberately not automated - it's a rare, careful operation. See DEPLOY.md.

set -euo pipefail
cd "$(dirname "$0")"

DB_NAME="daamtavre"
STAMP="$(date +%Y%m%d-%H%M%S)"
BAK_IN_CONTAINER="/var/opt/mssql/backup/${DB_NAME}-${STAMP}.bak"
HOST_DIR="./backups"
RETENTION_DAYS=14

mkdir -p "$HOST_DIR"

echo "[backup] BACKUP DATABASE ${DB_NAME} ..."
# The SA password is read from the container's own environment, so it never appears here or
# in the process list. -C trusts the server's self-signed certificate.
docker compose exec -T db bash -c "
  mkdir -p /var/opt/mssql/backup &&
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P \"\$MSSQL_SA_PASSWORD\" -C -b -Q \"
    BACKUP DATABASE [${DB_NAME}] TO DISK = N'${BAK_IN_CONTAINER}'
    WITH FORMAT, INIT, COMPRESSION, NAME = N'${DB_NAME} full backup';\"
"

echo "[backup] copying to host ${HOST_DIR}/ ..."
docker compose cp "db:${BAK_IN_CONTAINER}" "${HOST_DIR}/${DB_NAME}-${STAMP}.bak"

# Remove the in-container copy so backups don't pile up inside the data volume.
docker compose exec -T db rm -f "${BAK_IN_CONTAINER}"

# Prune old host backups.
find "$HOST_DIR" -name "${DB_NAME}-*.bak" -type f -mtime +${RETENTION_DAYS} -delete 2>/dev/null || true

echo "[backup] done: ${HOST_DIR}/${DB_NAME}-${STAMP}.bak"
echo "[backup] REMEMBER: copy backups off this server (another host, S3, etc.) - a backup"
echo "         that only lives on the same machine as the database doesn't survive losing it."

# ---------------------------------------------------------------------------
# Schedule it (run `crontab -e` on the server), e.g. nightly at 03:00:
#   0 3 * * * /path/to/daamtavre-api/backup.sh >> /var/log/daamtavre-backup.log 2>&1
#
# And test a restore at least once - an untested backup is not a backup.
# ---------------------------------------------------------------------------
