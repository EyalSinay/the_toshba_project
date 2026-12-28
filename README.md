# The Toshba Project

A community-driven knowledge base where users collaboratively build and validate structured articles through a revision and agreement system.

## Quick Start (Development)

### Prerequisites

- [Node.js](https://nodejs.org/) (v22 or later)
- [PostgreSQL](https://www.postgresql.org/) (v14 or later)
- npm

### Setup

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/EyalSinay/the_toshba_project.git
cd the_toshba_project
npm install
```

2. Create a `.env` file in the project root:

```
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/toshba?schema=public"
SOURCES_ADMIN_SECRET="<a long random string>"
AUTH_SECRET="<another long random string>"
AUTH_GOOGLE_ID="<Google OAuth client id>"
AUTH_GOOGLE_SECRET="<Google OAuth client secret>"
ADMIN_EMAIL="<your Google address>"
```

| Variable               | Purpose                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`         | PostgreSQL connection string (Prisma).                                                           |
| `SOURCES_ADMIN_SECRET` | Bearer token for `POST /api/sources`, the only way to load sources. Without it that endpoint returns 500. |
| `AUTH_SECRET`          | Signs the Auth.js session cookies. Required: without it every page reports a server configuration error. |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google sign-in, the only way to sign in: an OAuth client with redirect URI `http://localhost:3000/api/auth/callback/google`. |
| `ADMIN_EMAIL`          | Google address of the first admin. Signing in with it grants the role while the system has no admin. |

3. Generate the Prisma client and run migrations:

```bash
npx prisma generate
npx prisma migrate dev
```

4. Start the development server:

```bash
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

## Loading sources (`sefaria_indexes/`)

The [`sefaria_indexes/`](sefaria_indexes/) folder holds a small standalone Node.js tool (no dependencies) that selects books from the Sefaria library and uploads their references to `POST /api/sources`. It has its own `.env` file, `sefaria_indexes/.env`, with `TOSHBA_HOST` and `SOURCES_ADMIN_SECRET` (the same value as in the root `.env`). See [its README](sefaria_indexes/README.md).

## Checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
```

The integration and end-to-end tests need a PostgreSQL database of their own. They **empty it** on every run, so its name must end with `_test`:

```powershell
$env:TEST_DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/toshba_test"
npm run test:integration

npx playwright install chromium   # once
npm run build
npm run test:e2e
```

GitHub Actions runs all of these, and the build, on every pull request and on every push to `main` ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). It uses a temporary PostgreSQL database and needs no secrets.
