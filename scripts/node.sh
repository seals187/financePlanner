#!/usr/bin/env bash
# Runs a node/npm command in Docker from the repo root, no local Node needed:
#   scripts/node.sh npm test
#   scripts/node.sh npm run lint
#   scripts/node.sh node -e "console.log(1)"
set -euo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1
ROOT="$(pwd -W 2>/dev/null || pwd)"
exec docker run --rm -i -v "$ROOT:/w" -w /w -e TZ=Europe/Zurich node:20-alpine "$@"
