# SR Learn — SR CODE LABS LMS

**SR Learn** is the internal Learning Management System (LMS) for **SR CODE LABS**, built to manage internship tracks, student accounts, learning materials, assessments, and project milestones.

---

## Architecture

This repository is a **pnpm workspace** monorepo:

```text
sr-learn/
├── apps/
│   ├── api/            # Express.js + TypeScript + Prisma + PostgreSQL REST API
│   └── web/            # React + TypeScript + Vite + Tailwind CSS frontend
├── packages/
│   └── shared/         # Shared TypeScript DTOs and Zod validation schemas
├── docker-compose.yml  # Local PostgreSQL 16 development database
├── eslint.config.mjs   # Shared ESLint configuration
├── .prettierrc         # Shared Prettier configuration
└── pnpm-workspace.yaml
```

---

## Prerequisites

- **Node.js** >= 20
- **pnpm** >= 9
- **PostgreSQL** 16+ (or Docker Desktop to run the included `docker-compose.yml`)

---

## Environment Variables

Copy the example environment file for the API:

```bash
cp apps/api/.env.example apps/api/.env
```

Required variables in `apps/api/.env`:

| Variable              | Description                                                              |
| :-------------------- | :----------------------------------------------------------------------- |
| `NODE_ENV`            | `development`, `test`, or `production`                                   |
| `PORT`                | API server port (default: `4000`)                                        |
| `DATABASE_URL`        | PostgreSQL connection string                                             |
| `JWT_SECRET`          | Secret key for signing JWTs (minimum 32 characters)                      |
| `JWT_EXPIRES_IN`      | Token lifetime (e.g., `1d`)                                              |
| `COOKIE_NAME`         | HTTP-only cookie name (default: `sr_learn_token`)                        |
| `CORS_ORIGINS`        | Comma-separated allowed frontend origins (e.g., `http://localhost:5173`) |
| `SEED_ADMIN_NAME`     | Display name for initial admin seed                                      |
| `SEED_ADMIN_EMAIL`    | Email for initial admin seed                                             |
| `SEED_ADMIN_PASSWORD` | Password for initial admin seed (minimum 8 characters)                   |

---

## Local Setup & Commands

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Start PostgreSQL** (using Docker Compose or your local PostgreSQL instance):

   ```bash
   docker compose up -d
   ```

3. **Generate Prisma client and run database migrations:**

   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```

4. **Seed the initial Admin account:**

   ```bash
   pnpm db:seed
   ```

5. **Run the development servers** (API on `http://localhost:4000`, Web on `http://localhost:5173`):

   ```bash
   pnpm dev
   ```

---

## Verification Scripts

```bash
pnpm typecheck     # TypeScript check across all workspace packages
pnpm lint          # ESLint check across the monorepo
pnpm format:check  # Prettier formatting check
pnpm build         # Build shared, api, and web packages
pnpm test          # Run API integration & authorization tests
```
