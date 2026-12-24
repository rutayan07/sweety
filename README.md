# Sweety

Sweety is a small blood glucose tracker for four daily check-ins: fasting, after breakfast, after lunch and after dinner. It keeps each person's readings private, makes daily entries quick to add or correct, and turns the numbers into clear daily and monthly reports.

The project is split into two packages:

- `server/` — Node.js, Express 5, PostgreSQL via `pg`, JWT authentication in an `httpOnly` cookie.
- `client/` — React 19 and Vite, with React Router and plain JavaScript.

## What it is

- **Accounts** — sign up, log in, log out; sessions survive a page refresh. Passwords are hashed with bcrypt (cost 10), and the JWT is stored in an `httpOnly`, `sameSite: 'lax'` cookie (also `secure` in production).
- **Readings** — add, edit and delete readings for the four fixed slots. A date can have at most one reading per slot (and therefore at most four readings a day). Readings are grouped by date, newest first.
- **Reports** — three views: Daily (with a date picker), Month to date, and Previous month. Each shows highest, lowest, average (one decimal place) and count, plus either the four slots for the day (with `Not recorded` where needed) or the readings in the range.
- **Validation** — the server is the source of truth; the client repeats validation for convenience and displays the server's field errors next to the matching inputs.
- **Isolation** — every reading and report query is scoped to the authenticated user. A user can never read or modify another user's readings.

## Prerequisites

- **Node.js 22.12 or newer** (Node 22 LTS or 24 LTS recommended). Vite 8 and Vitest 5 require this; developed and tested on Node 22.13.
- **npm** (comes with Node.js).
- **PostgreSQL 17** (local installation or Docker) with a user that can create databases and tables. The examples below use the `postgres` user and password `postgres`.

## Database setup

Create two databases: one for the app (`sweety`) and one for tests (`sweety_test`).

**Option A — local PostgreSQL**

```bash
createdb -U postgres sweety
createdb -U postgres sweety_test
```

If `createdb` is not on your `PATH`, the equivalent SQL is:

```sql
CREATE DATABASE sweety;
CREATE DATABASE sweety_test;
```

**Option B — Docker**

```bash
docker run --name sweety-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=sweety -p 5432:5432 -d postgres:17
docker exec sweety-db createdb -U postgres sweety_test
```

The schema is in `server/db/schema.sql`. After setting up the environment file below and installing server dependencies, create the tables in the app database:

```bash
cd server
npm run db:setup
```

`db:setup` is safe to run more than once (`CREATE TABLE IF NOT EXISTS`). The test suite applies the same schema to `sweety_test` automatically before running.

## Environment variables

Copy the example file and adjust values if your PostgreSQL connection differs:

```bash
cp server/.env.example server/.env
```

`server/.env` is ignored by Git and must never be committed.

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `PORT` | No | Port for the API server (defaults to `4000`). | `4000` |
| `DATABASE_URL` | Yes | PostgreSQL connection string for the app database. | `postgres://postgres:postgres@localhost:5432/sweety` |
| `TEST_DATABASE_URL` | Yes for tests | PostgreSQL connection string for the test database. | `postgres://postgres:postgres@localhost:5432/sweety_test` |
| `JWT_SECRET` | Yes | Secret used to sign session tokens. Use a long random string outside local development. | `replace-with-a-long-random-string` |
| `APP_TIMEZONE` | No | IANA time zone used to decide what "today" is (defaults to `Asia/Kolkata`). | `Asia/Kolkata` |

Optional client variable: `VITE_APP_TIMEZONE` (defaults to `Asia/Kolkata`) controls the browser's "today" used for date input limits and default dates. The Vite dev server proxies `/api` requests to `http://localhost:4000`, matching the default `PORT`.

## Install

From the repository root:

```bash
cd server
npm install

cd ../client
npm install
```

## Run server

Make sure PostgreSQL is running, `server/.env` exists and the schema has been set up. Then:

```bash
cd server
npm run dev
```

The API listens on `http://localhost:4000`. Check it with `http://localhost:4000/api/health`, which returns `{ "ok": true }`.

`npm run dev` uses Node's watch mode. In production, run `node src/index.js` with `NODE_ENV=production` and real secrets; the server serves the JSON API only (the built client is served separately by a static host or reverse proxy).

## Run client

Keep the API server running in one terminal, then in another terminal:

```bash
cd client
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to the API server so cookies work without CORS.

To check a production build of the client:

```bash
cd client
npm run build
npm run preview
```

## Run tests

The API tests use Vitest and Supertest against `TEST_DATABASE_URL`. They apply `schema.sql` to the test database, clear the tables before each test, and do not touch the development database.

```bash
cd server
npm test
```

The suite covers health, signup/login/logout/session behavior, every reading validation message, duplicate and daily-maximum conflicts, the cross-user isolation attack (PUT and DELETE of another user's reading return `404` and leave data unchanged), report ranges and numbers, empty reports, and date helpers.

## Seed and demo login

With the app database set up and `server/.env` configured:

```bash
cd server
npm run seed
```

This creates (or updates) a demo account and readings across last month and the current month up to today, relative to `APP_TIMEZONE`. It leaves **after lunch** and **after dinner** free today so you can add a reading during review. The seed is idempotent: running it twice does not fail or create duplicates.

**Demo login**

- Email: `demo@sweety.app`
- Password: `Demo@1234`

## API summary

All endpoints return JSON. Successful responses return the resource directly (a user object, reading object, readings array or report object), without a wrapper key. Errors always use the shape `{ "errors": { "field": "message" } }`.

Authentication uses the `sweety_token` cookie (JWT, 7-day expiry, `httpOnly`, `sameSite: 'lax'`, `secure` when `NODE_ENV=production`). Protected routes require that cookie.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Health check — `{ "ok": true }`. |
| `POST` | `/api/auth/signup` | No | Create an account with `name`, `email`, `password`; returns `201` and sets the session cookie. |
| `POST` | `/api/auth/login` | No | Log in with `email`, `password`; sets the session cookie. Wrong email and wrong password both return `401` with `Invalid email or password`. |
| `POST` | `/api/auth/logout` | No | Clear the session cookie; returns `204`. |
| `GET` | `/api/auth/me` | Yes | Return the logged-in user. |
| `GET` | `/api/readings` | Yes | List your readings, newest date first, slots in day order. Optional `?date=YYYY-MM-DD` filter. |
| `POST` | `/api/readings` | Yes | Add a reading with `date`, `slot`, `value`; returns `201`. |
| `PUT` | `/api/readings/:id` | Yes | Update your reading with `date`, `slot`, `value`. |
| `DELETE` | `/api/readings/:id` | Yes | Delete your reading; returns `204`. |
| `GET` | `/api/reports` | Yes | Summary for `?range=daily\|month_to_date\|previous_month`. Daily accepts `&date=YYYY-MM-DD` (defaults to today). |

**Slots:** `fasting`, `after_breakfast`, `after_lunch`, `after_dinner`.

**Reading validation messages** (HTTP `400` unless noted):

| Rule | Field | Message |
| --- | --- | --- |
| Value missing or blank | `value` | `Value is required` |
| Not a whole number (`110.5`, `"abc"`) | `value` | `Value must be a whole number` |
| Outside 40–600 | `value` | `Value must be between 40 and 600 mg/dl` |
| Date missing or impossible (`2026-02-30`) | `date` | `Enter a valid date` |
| Date after today | `date` | `Date cannot be in the future` |
| Unknown slot | `slot` | `Choose a valid time slot` |
| Day already has 4 readings (`409`) | `date` | `Maximum 4 readings per day reached` |
| Slot already used that day (`409`) | `slot` | `A reading for this slot already exists on this date` |

Report response shape:

```json
{
  "from": "2026-12-01",
  "to": "2026-12-24",
  "count": 3,
  "highest": 182,
  "lowest": 94,
  "average": 131.7,
  "readings": []
}
```

With no readings, `count` is `0` and `highest`, `lowest` and `average` are `null`.

## Screenshots

All screenshots were captured from the running app with the demo seed.

**Login**

![Login screen](docs/screenshots/login.png)

**Readings**

![Readings screen grouped by date, with the add/edit form](docs/screenshots/readings.png)

**Validation error** (server message shown next to the input)

![Validation error on the reading form](docs/screenshots/validation-error.png)

**Daily report**

![Daily report with highest, lowest, average and count cards and all four slots](docs/screenshots/report-daily.png)

**Month-to-date report**

![Month-to-date report with metric cards and reading log](docs/screenshots/report-month-to-date.png)

**Previous-month report**

![Previous-month report with metric cards and reading log](docs/screenshots/report-previous-month.png)

**Empty report state**

![Empty report state with a link to add a reading](docs/screenshots/empty-report.png)

**Empty readings state**

![Empty readings state for a new account](docs/screenshots/empty-readings.png)

## Notes

- **Dates and "today" follow `APP_TIMEZONE` (`Asia/Kolkata`).** The server computes today with `Intl.DateTimeFormat('en-CA', { timeZone })`; dates are always passed around as `YYYY-MM-DD` strings, and `pg` is configured to keep PostgreSQL `DATE` values as strings instead of JavaScript `Date` objects. Neither client nor server uses `toISOString()` to find today.
- **The 4-per-day limit is also implied by one reading per slot; both are enforced.** The daily maximum is checked before the duplicate-slot rule so a full day shows `Maximum 4 readings per day reached` instead of the duplicate message. When editing, the reading being edited is excluded from both checks. A database uniqueness conflict (`23505`) is also caught and returned as the duplicate message for concurrent saves.
- **Month to date includes today** — it runs from the 1st of the current month through today, inclusive. Previous month is the full calendar month before today, including month-end and year-boundary handling (e.g. January rolls back to 1–31 December).
- **Per-user isolation** — `user_id` comes only from the verified JWT, never from request bodies, queries or params. Updates and deletes include `user_id` in the `WHERE` clause and return `404` when no owned row matches, so another user's reading ID cannot be probed. Non-numeric IDs also return `404`.
- **Password and email handling** — emails are trimmed and lowercased; passwords require at least 8 characters; login uses the same `Invalid email or password` message for an unknown email or a wrong password. Password hashes are never returned.
- **Frontend behavior** — the reading form uses `noValidate` so browser popups do not replace server messages; field errors render beside the matching inputs and are announced to assistive technology. Save, login, signup and delete actions are disabled while their requests are running. Delete asks for confirmation. Report tabs support arrow/Home/End keyboard navigation and adapt to a narrow phone-width layout. Display fonts (`Fraunces` and `Manrope`) load from Google Fonts with local fallbacks if offline.
- **Skipped / would do next** — the optional bonus stages were intentionally skipped to keep the required app complete and well tested: React Testing Library client tests, a Recharts line chart, readings pagination, Docker Compose, doctor role, Redis report cache, and BullMQ reminders. Good next steps would be adding client component tests for the form errors and report empty state, serving the built client from a production host, adding login rate limiting and password reset, and then layering on charts and pagination.
