# financePlanner

A small personal savings planner for a household: create savings goals on
real bank accounts, record deposits and transfers, see when each goal will
be reached and how everything fits into one plan. Protected by a login.
The UI is available in German, English and French, on desktop and mobile.

## Features

- **Login** – admin user from `.env` on first start, password change in the app,
  rate-limited login, automatic sign-out after inactivity (app lock)
- **My goals** – timeline, card and list views with a detail panel (desktop) or
  expandable cards (mobile); filters for all / active / with target date / account /
  reached; reached goals stay visible unless hidden in the settings
- **Deposits & transfers** – deposit dialog with quick amounts, date and note;
  transfers between goals; history per goal with edit and delete
- **New / edit goal** – one page with a live preview in the plan; enter a monthly
  rate or a target date and the other is calculated; existing money becomes an
  initial balance
- **Accounts** – bank accounts (bank, last IBAN digits, colour) shared by goals,
  share per goal, monthly inflow, movements grouped by month
- **Dashboard** – overall progress, saved per period (3 / 12 months / all),
  deposits per month, progress per category, forecast of the total and the
  next milestones (initial balances and transfers do not count as saved)
- **Settings** – appearance (dark / light / system, accent colour, start page,
  goal view, hide reached goals), language and number format, backups
  (daily automatic, manual, download, import, restore), security, reminders
  for due monthly rates (banner + browser notification)

## Running locally (Docker)

The app is protected by a login. Create your configuration first:

```bash
cp .env.example .env
# set ADMIN_USER, ADMIN_PASSWORD (min. 8 characters) and SESSION_SECRET
docker compose up -d --build
```

On the first start the admin user is created from `ADMIN_USER` / `ADMIN_PASSWORD`
(the password is stored as a scrypt hash in `DATA_DIR/users.json`). Later changes of
`ADMIN_PASSWORD` are ignored unless `ADMIN_RESET_PASSWORD=true` is set for one restart.
All options are documented in [`.env.example`](.env.example).

| Service             | URL                   | Data                                   |
|---------------------|-----------------------|----------------------------------------|
| `financeplanner`      | http://localhost:3000 | your real data (volume `financeplanner_data`) |
| `financeplanner-test` | http://localhost:3001 | sample data (volume `financeplanner_test_data`), login `admin` / `admin1234` (see `.env.test`) |

The test instance mounts the project folder, so changes in `public/` are
visible after a browser reload. Restart it after changing server code:

```bash
docker compose restart financeplanner-test
```

### Sample data

The test instance fills itself with sample data on its first start. To
reset it to fresh sample data at any time:

```bash
docker compose exec financeplanner-test npm run seed
```

The sample data covers three accounts, a reached goal, an active goal with a
year of deposits, a goal that starts in the future, a goal past its target
date, a goal without a monthly rate (with an initial balance and a transfer)
and a goal without any deposits. All dates are relative to today.

### Data, backups and upgrades

- Data lives in `DATA_DIR`: `financeplanner.json` (household), `users.json`
  (users, password hashes, settings) and `backups/`.
- A backup is created daily at `BACKUP_HOUR`; the last `BACKUP_KEEP` are kept.
- Data of version 1 is converted to version 2 automatically on start; a
  `pre-migration` backup is written first.

## Project structure

| Path                      | Purpose                                              |
|---------------------------|------------------------------------------------------|
| `server.js`               | Express app: auth, static files, data and backup API |
| `server/config.js`        | Reads and validates the `.env` configuration         |
| `server/auth.js`          | Users, password hashing, sessions, login limits      |
| `server/store.js`         | Reads / writes the household data                    |
| `server/migrate.js`       | Converts data version 1 to version 2                 |
| `server/backups.js`       | Daily and manual backups                             |
| `seed.js`                 | Sample data generator                                |
| `public/index.html`       | App shell, navigation and dialogs                    |
| `public/core.js`          | Data, formatting, dialogs, settings, startup         |
| `public/goals-view.js`    | My goals: timeline, cards, list, detail panel        |
| `public/goal-form.js`     | New / edit goal with live preview                    |
| `public/accounts-view.js` | Accounts, movements, account dialog                  |
| `public/dashboard-view.js`| Dashboard and forecast                               |
| `public/settings-view.js` | Settings (desktop) / "More" (mobile)                 |
| `public/session.js`       | API calls, session keep-alive, app lock              |
| `public/login.*`          | Login page                                           |
| `public/i18n*.js`         | Translations (de / en / fr)                          |
| `public/icons.js`         | Inline SVG line icons                                |
| `GLOSSARY.md`             | Domain language (goal, deposit, transfer, account …) |

## Configuration

See [`.env.example`](.env.example) for every option with its default. The most
important ones:

| Variable                | Default | Description                                         |
|-------------------------|---------|-----------------------------------------------------|
| `ADMIN_USER` / `ADMIN_PASSWORD` | – | Admin created on the first start              |
| `SESSION_SECRET`        | –       | Required, random string (min. 16 characters)        |
| `SESSION_HOURS`         | `12`    | How long a login stays valid                        |
| `AUTO_LOCK_MINUTES`     | `30`    | Default app lock (0 = off)                          |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCK_MINUTES` | `5` / `15` | Login rate limit           |
| `COOKIE_SECURE`         | `false` | `true` behind HTTPS                                 |
| `CURRENCY`              | `CHF`   | Currency shown everywhere                           |
| `DEFAULT_LANGUAGE` / `DEFAULT_THEME` / `DEFAULT_ACCENT` | `de` / `dark` / `blue` | Defaults for new users |
| `BACKUP_KEEP` / `BACKUP_HOUR` | `14` / `3` | Backup retention and time                    |
| `SEED_ON_EMPTY`         | `false` | Test instances only: fill empty data with samples   |
