# Database

GradCode stores accounts, sessions, team chat, team tasks, the live ceremony state and ticket scans in **PostgreSQL**.
Everything about the ceremony itself (steps, graduates, colleges, stadium, places) is in `data/*.json`, so organizers change content without touching the database.

## Which database is used

| Setting | What runs |
|---|---|
| `DATABASE_URL` (or `POSTGRES_URL`) is set | That PostgreSQL server. This is the normal setup for production (Neon, Supabase, RDS, local Postgres). Hosted databases get TLS automatically. |
| Neither is set | A **fallback**: the same PostgreSQL engine compiled to WebAssembly ([PGlite](https://pglite.dev)), in memory. It runs the same SQL and migrations, but data is lost when the server restarts, and each serverless instance has its own copy. Use it for demos and tests only. |

The code path is the same in both cases (`server/db.ts` exposes one `pool` with `query`, `connect` and `tx`), so a feature written and tested against the fallback works unchanged on real Postgres.

Without a database, sign-in sessions are signed tokens that carry the account (see `server/services/portal.ts`), so a demo session survives moving between serverless instances. With a database, sessions are random tokens stored as SHA-256 hashes in `portal_sessions`. Set `SESSION_SECRET` in production.

## Migrations

- Plain SQL files in `db/migrations/`, applied once each, in name order, each in its own transaction.
- They run **automatically** on the first database call after the server starts (`server/migrate.ts`, guarded by a Postgres advisory lock so two instances never run them at once). `npm run db:migrate` runs them by hand.
- Applied files are recorded in `schema_migrations`.

**To change the schema:** add a new file, e.g. `db/migrations/004_seat_bookings.sql`. Never edit a migration that has already run somewhere. Put rules in the database as constraints (CHECK, UNIQUE, foreign keys) so no code path can break them.

## Tables

| Table | Purpose | Key rules |
|---|---|---|
| `portal_accounts` | Graduate and organizer accounts | One account per (role, student ID). Student ID is 9 digits starting with 2; mobile is `9665xxxxxxxx`; organizers must belong to a team. Passwords are scrypt hashes. |
| `portal_sessions` | Sign-in sessions | Only the SHA-256 of the token is stored; expires after 14 days (1 day for demo accounts). |
| `team_messages` | Organizer team chat | 1 to 500 characters per message. |
| `team_task_done` | Team task ticks | A task is done for the whole team once anyone ticks it (primary key team + task). |
| `live_state` | The live ceremony panel (broadcast, who is on stage, crowd levels, check-ins, exit waves, date changes) | Exactly one row. `version` goes up on each change; updates take a row lock, so two organizers pressing at once never lose an update. |
| `meet_locations` | «التقِ بأهلك»: a family member's shared location for their graduate | One row per guest invitation, replaced on each update (no history). Only that graduate can read it; it expires at the end of the ceremony night. |
| `ticket_scans` | Guest tickets scanned at the gates | Primary key on the ticket number, so a ticket can only be scanned in once, even from two gates at the same moment. |

Source: `db/migrations/001_portal.sql`, `002_live.sql`, `003_ticket_scans.sql`, `004_meet_locations.sql`.

## Hosting a persistent database on Vercel

1. In the Vercel project, open **Storage** → **Create Database** → **Neon** (free plan) → **Connect** to this project.
2. Redeploy (or push any commit).

Neon sets `DATABASE_URL` and `POSTGRES_URL`; the tables are created on the first request. Nothing else to run.
