#!/usr/bin/env bash
# Usage: PSQL="psql -h host -p port -U postgres" ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
$PSQL -q -c "drop database if exists rm_test" -c "create database rm_test"
P="$PSQL -q -v ON_ERROR_STOP=1 -d rm_test"
$P -f tests/supabase_shim.sql
for f in migrations/*.sql; do echo "-> $f"; $P -f "$f"; done
$P -f seed.sql
$P -f tests/flow_test.sql
