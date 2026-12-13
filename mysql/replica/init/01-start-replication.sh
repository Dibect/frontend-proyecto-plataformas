#!/bin/bash
set -eu

case "${MYSQL_REPLICATION_USER}" in
  *[!A-Za-z0-9._-]*|'')
    echo "MYSQL_REPLICATION_USER contiene caracteres no permitidos." >&2
    exit 1
    ;;
esac
if [ "${#MYSQL_REPLICATION_USER}" -gt 32 ]; then
  echo "MYSQL_REPLICATION_USER no puede exceder 32 caracteres." >&2
  exit 1
fi

case "${MYSQL_REPLICATION_PASSWORD}" in
  *[!A-Za-z0-9._-]*|'')
    echo "MYSQL_REPLICATION_PASSWORD solo puede contener letras, números, punto, guion y guion bajo." >&2
    exit 1
    ;;
esac

case "${MYSQL_EXPORTER_PASSWORD:-}" in
  *[!A-Za-z0-9._-]*|'')
    echo "MYSQL_EXPORTER_PASSWORD contiene caracteres no permitidos o está vacío." >&2
    exit 1
    ;;
esac

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST='mysql_primary',
  SOURCE_PORT=3306,
  SOURCE_USER='${MYSQL_REPLICATION_USER}',
  SOURCE_PASSWORD='${MYSQL_REPLICATION_PASSWORD}',
  SOURCE_AUTO_POSITION=1;
START REPLICA;
SQL

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE USER IF NOT EXISTS 'dumbo_exporter'@'%' IDENTIFIED BY '${MYSQL_EXPORTER_PASSWORD}';
ALTER USER 'dumbo_exporter'@'%' IDENTIFIED BY '${MYSQL_EXPORTER_PASSWORD}';
GRANT PROCESS, REPLICATION CLIENT ON *.* TO 'dumbo_exporter'@'%';
SQL

for attempt in $(seq 1 30); do
  status="$(mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" -Nse \
    "SHOW REPLICA STATUS\G" | grep -E "Replica_(IO|SQL)_Running:" | awk '{print $2}' | paste -sd: -)"
  if [ "$status" = "Yes:Yes" ]; then
    mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" -e \
      "SET GLOBAL read_only = ON; SET GLOBAL super_read_only = ON;"
    exit 0
  fi
  sleep 2
done

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "SHOW REPLICA STATUS\G" >&2
echo "La réplica no inició ambos hilos de replicación." >&2
exit 1
