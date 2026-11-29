# financePlanner

- **No local Node**: run every node/npm command in Docker through `scripts/node.sh` (`scripts/node.sh npm test`, `scripts/node.sh npm run lint`). Lint needs `tools/node_modules` once: `scripts/node.sh npm ci --prefix tools`.
- **Domain language**: GLOSSARY.md. Plan logic in `public/plan.js`, rules in `public/ledger.js`, data model and validation in `server/migrate.js`.
- **Frontend**: classic scripts sharing globals, load order in `public/index.html`; inline `onclick` handlers call those globals.
- **UI checks**: `scripts/e2e.sh` runs the jsdom smoke test and Playwright screenshots (desktop, mobile, touch drag) against the local test instance (`financeplanner-test`, http://localhost:3001, admin / admin1234, from the gitignored `docker-compose.override.yml` + `seed.js`); pictures in `tools/out/`. Reset data: `docker compose exec financeplanner-test node seed.js`.
- **Release**: `scripts/release.sh X.Y.Z notes.md "<commit message>"`, only when the user asks for it. Earlier notes: `git tag -l --format='%(contents)' v0.0.10`.
