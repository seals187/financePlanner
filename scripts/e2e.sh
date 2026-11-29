#!/usr/bin/env bash
# UI checks against the local test instance (docker compose service
# financeplanner-test on :3001, see docker-compose.override.yml):
#   1. jsdom smoke test of the real frontend (tools/e2e/smoke.js)
#   2. screenshots desktop + mobile and a touch drag (tools/e2e/screens.js),
#      pictures in tools/out/
# The sample data is reset before each part. Exit code 1 on any problem.
set -euo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1
ROOT="$(pwd -W 2>/dev/null || pwd)"
IMAGE=mcr.microsoft.com/playwright:v1.49.0-jammy

docker compose up -d financeplanner-test >/dev/null
for i in $(seq 1 30); do
    curl -sf -o /dev/null http://localhost:3001/login.html && break
    sleep 1
done
reset() { docker compose exec -T financeplanner-test node seed.js >/dev/null; }
run() { docker run --rm -v "$ROOT:/w" -w /w/tools -e BASE=http://host.docker.internal:3001 -e TZ=Europe/Zurich "$IMAGE" sh -c "$1"; }

run '[ -d node_modules ] || npm ci --no-audit --no-fund >/dev/null'
status=0
reset; run 'node e2e/smoke.js' || status=1
reset; run 'node e2e/screens.js' || status=1
reset
exit $status
