# Contributing to GradCode

Thanks for helping. This file says how the code is organised and how to add to it without breaking anything.

## Setup

```bash
npm install
npm run dev        # http://localhost:3000, runs without a database (in-memory fallback)
npm test           # 30+ tests, also run without a database
```

For a real database, copy `.env.example` to `.env` and set `DATABASE_URL`. Tables are created automatically. Details: [docs/DATABASE.md](docs/DATABASE.md).

## Layers (keep them apart)

```
data/*.json            content the organizers own (steps, graduates, colleges, stadium, places)
db/migrations/*.sql    database schema
server/                back end only (never imported by components)
  config.ts            environment variables, validated with zod
  db.ts                the one database pool (Postgres, or the in-memory fallback)
  migrate.ts           applies db/migrations automatically
  data/files.ts        reads and validates data/*.json
  services/*.ts        business rules: portal (accounts, sessions, teams), live, tickets
  http.ts              route wrapper: CSRF check, rate limit, one error shape, zod parsing
app/api/**/route.ts    thin HTTP routes: parse input -> call a service -> return JSON
lib/*.ts               pure logic shared by server and browser (journey dates, live reducer, i18n, routes); unit tested
components/<area>/     React UI, grouped by area: portal, journey, live, stadium, services, store, tickets, ui
app/page.tsx           server page that loads the data and renders the portal
```

Rules:
- A route never writes SQL; it calls a service. A component never imports from `server/`.
- Logic that can be pure goes in `lib/` and gets a test in `tests/`.
- Content goes in `data/*.json`, not in code. Add new fields to the zod schema in `server/data/files.ts`.

## How to add a feature (example: seat booking)

1. **Schema:** add `db/migrations/004_seat_bookings.sql` with the table and its rules as constraints.
2. **Service:** add `server/services/seats.ts` with functions such as `book(account, seat)`. Use `q`, `one` or `tx` from `server/db.ts`; throw `AppError` for user-facing errors.
3. **Route:** add `app/api/seats/route.ts`: `export const POST = portalRoute({ auth: true }, async ({ account, json }) => seats.book(account!, parse(Body, await json())))`.
4. **Test:** add `tests/seats.test.ts` calling the service directly (see `tests/tickets.test.ts`).
5. **UI:** add a component under the right area in `components/` and call the route with `fetch`.
6. Run `npm run typecheck && npm test`, then open the page.

## Site copy and design rules

- Site copy is formal Arabic (MSA) with English beside it; say «الخطوة», never «المحطة».
- Text is never under 14 px; every button must work; every page change is smooth (`smooth()` in `lib/transition.ts`, or `motion`).
- Step checklists hold only real actions; information goes in the step's info card (`info` in `data/stations.json`).
- Demo data stays fictional and labelled. No real payments.
- Check accessibility with axe (WCAG 2.2 AA) at 390 px and 360 px, light and dark.

## Git

- Pull `main` before you start. Work on a branch with your name, push it and open a pull request.
- One topic per commit, with a message that says why.
- Never commit `.env` or any secret.
