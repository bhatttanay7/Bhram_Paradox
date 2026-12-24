# Bhram Paradox

A responsive horror archive that retains the original black-and-red Creepster theme and list-based pages, rebuilt with React + Vite, Tailwind CSS, Fastify and PostgreSQL. Fastify serves the built React application and `/api` from one production server. The PWA shell is installable and can cache artwork for repeat visits.

## Run locally (Windows)

1. Install Node.js 20+ and PostgreSQL.
2. Install packages: `npm.cmd install`
3. Copy `.env.example` to `.env`. Set `DATABASE_URL` to your local `bhram_paradox_db` connection and replace `JWT_SECRET` with a random value of at least 32 characters. Keep `.env` private; it is ignored by Git.
4. Create/update the tables: `npm.cmd run db:migrate`
5. Start the frontend and API together: `npm.cmd run dev`
6. Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Fastify exposes the API on port `3001`.
7. For production: run `npm.cmd run build`, then `npm.cmd start`. Fastify serves both the app and API on the configured `PORT`.

Accounts use a name, email, unique username, and bcrypt-hashed password. Users can sign in with their email or username, manage their profile and password, and save favorites. Favorite totals are public aggregates across all users; individual saved lists are private. Existing `scrypt$16384$<salt hex>$<hash hex>` hashes are verified using scrypt and upgraded to bcrypt after a successful sign-in. Suggestions and saved items are stored in PostgreSQL.

## Deploy to Render with Neon PostgreSQL

In Neon, create a database and copy its connection string. In Render, create a Web Service from this repository and use:

- Build command: `npm install && npm run build && npm run db:migrate`
- Start command: `npm start`
- Health check: `/api/health`

Add these environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Your Neon PostgreSQL connection string |
| `JWT_SECRET` | A random secret of at least 32 characters |
| `PGSSLMODE` | `require` |

Do not add secrets to `render.yaml` or commit `.env`.

To copy existing users, password hashes, suggestions, and favorites from a local or other PostgreSQL database into Neon:

1. Start from a migrated target database.
2. Set `SOURCE_DATABASE_URL` to the old database and `DATABASE_URL` to the Neon database in `.env`.
3. Set `ALLOW_DATABASE_TRANSFER=true`.
4. Run `npm run db:transfer`.

The transfer replaces the target data with a consistent copy of the source data. Remove `ALLOW_DATABASE_TRANSFER` after the transfer.

## Structure

```text
src/
  App.jsx                 React routes, original-style pages and suggestion form
  data/                   Migrated movie, story, podcast, episode and legend data
  styles.css              Tailwind entry and responsive Creepster theme
server/
  index.mjs               Fastify API and production static hosting
  db.js                   PostgreSQL pool
  db/schema.sql           Idempotent database schema
  migrate.mjs             Schema migration command
public/
  media/                  Posters, artwork and audio used by the pages
  favicon.svg
```

The database password and signing secret must only be supplied through `.env`; credentials are never embedded in the frontend or source files.
