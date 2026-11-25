#!/usr/bin/env bash
set -euo pipefail

if [[ -n "${PG_BIN:-}" ]]; then
  postgres_bin="$PG_BIN"
elif command -v pg_config >/dev/null; then
  postgres_bin="$(pg_config --bindir)"
else
  postgres_bin=/Applications/Postgres.app/Contents/Versions/latest/bin
fi

root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d /tmp/sv-pg.XXXXXX)"
close_db() {
  "$postgres_bin/pg_ctl" -D "$work/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap close_db EXIT

export LC_ALL=C
"$postgres_bin/initdb" -D "$work/data" -A trust -U postgres --no-locale --encoding=UTF8 >/dev/null
"$postgres_bin/pg_ctl" -D "$work/data" -l "$work/postgres.log" \
  -o "-c listen_addresses='' -c unix_socket_directories=$work -c unix_socket_permissions=0700 -p 55432" -w start >/dev/null

psql_fixture() {
  "$postgres_bin/psql" -X -h "$work" -p 55432 -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"
}
psql_fixture -c 'CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;'
for migration in "$root"/database/migrations/*.sql; do psql_fixture -1 -f "$migration"; done
psql_fixture -c 'ALTER ROLE securevault_app LOGIN;'

export TEST_PG_SOCKET="$work"
cd "$root/backend"
if [[ "$#" -gt 0 ]]; then
  "$@"
else
  npm test
fi
