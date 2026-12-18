#!/usr/bin/env bash
# Builds a throwaway local Postgres from supabase/migrations and runs the
# E2E probes against it. This is the staging layer used when no Supabase
# branch is available. Requires PostgreSQL 15+ binaries (initdb, pg_ctl).
#
#   scripts/e2e/local-staging.sh            build + run every probe
#   KEEP=1 scripts/e2e/local-staging.sh     leave the server running
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(command -v initdb || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
PORT="${STAGING_PGPORT:-54329}"
WORK="${STAGING_DIR:-$(mktemp -d)}"
DATA="$WORK/data"
RUNAS=()
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$WORK"; chmod 755 "$WORK"
  RUNAS=(runuser -u postgres --)
fi
pg() { "${RUNAS[@]}" "$PGBIN/$1" "${@:2}"; }
sql() { "${RUNAS[@]}" psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -d staging "$@"; }

cleanup() { [ -n "${KEEP:-}" ] || { pg pg_ctl -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }; }
trap cleanup EXIT

pg initdb -D "$DATA" -A trust -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
pg pg_ctl -D "$DATA" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/pg.log" -w start >/dev/null
"${RUNAS[@]}" psql -X -q -h "$WORK" -p "$PORT" -U postgres -d postgres -c 'CREATE DATABASE staging'
sql -U postgres -f "$ROOT/scripts/e2e/supabase-shim.sql"

failed=0
for migration in "$ROOT"/supabase/migrations/*.sql; do
  # pg_cron / pg_net are platform extensions; the shim provides stand-ins.
  if ! out=$(sed -E '/^[[:space:]]*CREATE EXTENSION IF NOT EXISTS "?(pg_cron|pg_net)"?/Id' "$migration" | sql -U postgres -f - 2>&1); then
    echo "MIGRATION FAILED: $(basename "$migration")"; echo "$out" | head -5; failed=1; break
  fi
done
[ "$failed" = 0 ] || exit 1
echo "migrations applied: $(ls "$ROOT"/supabase/migrations/*.sql | wc -l)"

status=0
for probe in "$ROOT"/scripts/e2e/probe-*.sql; do
  out=$("${RUNAS[@]}" psql -X -q -h "$WORK" -p "$PORT" -U postgres -d staging -f "$probe" 2>&1 || true)
  verdict=$(echo "$out" | grep -o 'PROBE_\(PASS\|FAIL\).*' | head -1 || true)
  if [[ "$verdict" == PROBE_PASS* ]]; then
    echo "$(basename "$probe"): $verdict"
  else
    echo "$(basename "$probe"): ${verdict:-SCRIPT ERROR}"; echo "$out" | head -8; status=1
  fi
done

# Every probe aborts its own transaction; prove nothing leaked.
residue=$(sql -U postgres -At -c "SELECT (SELECT count(*) FROM auth.users) + (SELECT count(*) FROM public.campaigns) + (SELECT count(*) FROM public.automation_rules) + (SELECT count(*) FROM public.signature_variants) + (SELECT count(*) FROM public.banners) + (SELECT count(*) FROM public.notifications)")
if [ "$residue" = "0" ]; then echo "residue check: 0 rows left behind"; else echo "RESIDUE: $residue rows left behind"; status=1; fi
exit $status
