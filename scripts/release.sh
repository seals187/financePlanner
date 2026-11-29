#!/usr/bin/env bash
# Release a version from main:
#   scripts/release.sh 0.0.11 notes.md "Commit message (incl. trailers)"
# notes.md: the release notes as an English bullet list. The title line, the
# upgrade block and the image line are added here, the GitHub workflow turns
# the tag into the release. Steps: lint + tests, bump package.json, commit all
# changes, annotated tag vX.Y.Z, push main and tag, then wait for the
# workflow runs of that commit and print their result (exit 1 if one fails).
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="${1:?version X.Y.Z}"
NOTES="${2:?notes file}"
MESSAGE="${3:?commit message}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "version must be X.Y.Z"; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo "not on main"; exit 1; }
[ -f "$NOTES" ] || { echo "notes file $NOTES not found"; exit 1; }
git rev-parse -q --verify "refs/tags/v$VERSION" >/dev/null && { echo "tag v$VERSION exists"; exit 1; }

scripts/node.sh sh -c "npm run lint --silent && npm test --silent >/dev/null" || { echo "lint or tests failed"; exit 1; }

sed -i -E "s/\"version\": \"[^\"]+\"/\"version\": \"$VERSION\"/" package.json
git add -A
git commit -q -m "$MESSAGE"
IMAGE="ghcr.io/$(git remote get-url origin | sed -E 's#.*github.com[:/]([^/]+)/.*#\1#' | tr 'A-Z' 'a-z')/financeplanner"
{
    echo "financePlanner $VERSION"
    echo
    cat "$NOTES"
    echo
    echo '```bash'
    echo 'docker compose pull'
    echo 'docker compose up -d'
    echo '```'
    echo "\`$IMAGE:latest\` or \`:$VERSION\`"
} | git tag -a "v$VERSION" -F -
git push -q origin main
git push -q origin "v$VERSION"
SHA="$(git rev-parse HEAD)"
echo "pushed $(git log --oneline -1) and v$VERSION"

# Wait for the workflow runs of this commit (public repo: no token needed)
REPO="$(git remote get-url origin | sed -E 's#.*github.com[:/]([^/]+/[^/.]+)(\.git)?$#\1#')"
for i in $(seq 1 30); do
    sleep 30
    RUNS="$(curl -sf "https://api.github.com/repos/$REPO/actions/runs?head_sha=$SHA" || true)"
    STATES="$(echo "$RUNS" | grep -oE '"(status|conclusion)": ?("[a-z_]+"|null)' | sed -E 's/"([a-z]+)": ?"?([a-z_]+)"?/\1=\2/' | paste -sd' ' - || true)"
    [ -z "$STATES" ] && continue
    if ! echo "$STATES" | grep -qE 'status=(queued|in_progress|waiting|requested|pending)'; then
        echo "workflow: $STATES"
        echo "$STATES" | grep -qE 'conclusion=(failure|cancelled|timed_out)' && exit 1
        exit 0
    fi
done
echo "workflow still running after 15 min: https://github.com/$REPO/actions"
