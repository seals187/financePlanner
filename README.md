# financePlanner

A small personal savings planner: create savings goals, record deposits,
see when each goal will be reached and keep track of the accounts the
money sits on. The UI is available in German, English and French.

## Features

- Desktop layout with sidebar, goal timeline ("Zeitstrahl"), card and list views and a detail panel per goal
- Mobile layout with expandable goal cards, filter chips and bottom navigation
- Forecast vs. needed monthly rate per goal with a hint whether the target date is reachable
- Goals with target amount, monthly rate, start and target date, category, tags, notes and icon
- Deposit dialog with quick amounts, date (backdating possible), note and a live preview of the new balance
- Collapsible deposit history on every goal card (date, amount, note; edit and delete in place)
- Forecast per goal with adjustable monthly amounts
- Dashboard with overall progress, top goals, categories and accounts
- JSON export / import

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
| `finanzplaner`      | http://localhost:3000 | your real data (volume `finanzplaner_data`) |
| `finanzplaner-test` | http://localhost:3001 | sample data (volume `finanzplaner_test_data`), login `admin` / `admin1234` (see `.env.test`) |

The test instance mounts the project folder, so changes to `index.html`,
`index.js` and `styles.css` are visible after a browser reload. Restart it
after changing `server.js`:

```bash
docker compose restart finanzplaner-test
```

### Sample data

The test instance fills itself with sample data on its first start. To
reset it to fresh sample data at any time:

```bash
docker compose exec finanzplaner-test npm run seed
```

The sample data covers a reached goal, an active goal with a year of
deposits, a goal that starts in the future, a goal past its target date,
a goal without a monthly rate and a goal without any deposits. All dates
are relative to today.

## Project structure

| File          | Purpose                                         |
|---------------|-------------------------------------------------|
| `index.html`  | Markup of all tabs and dialogs                  |
| `index.js`    | App logic, rendering and translations           |
| `goals-view.js` | "My goals" view: timeline, cards, list, detail panel |
| `icons.js`    | Inline SVG line icons                           |
| `styles.css`  | Styles                                          |
| `server.js`   | Express server: static files + `/api/data`      |
| `seed.js`     | Sample data generator                           |
| `GLOSSARY.md` | Domain language (goal, deposit, account, ...)   |

## Configuration

| Variable        | Default | Description                                  |
|-----------------|---------|----------------------------------------------|
| `PORT`          | `80`    | HTTP port inside the container               |
| `DATA_DIR`      | `/data` | Directory of `finanzplaner.json`             |
| `SEED_ON_EMPTY` | unset   | `true` writes sample data if no data exists  |
