# SR Learn — Phase 1: Vercel Serverless Backend Adaptation Report

## 1. Files Created and Modified

### Created
- `apps/api/api/index.ts` — Vercel Node.js Serverless Function entrypoint importing `createApp()` and exporting the Express application as the default handler without calling `app.listen()`.
- `apps/api/vercel.json` — Vercel project configuration for the backend workspace (`installCommand`, `buildCommand`, and `rewrites` routing all requests to `/api`).
- `apps/api/tsconfig.typecheck.json` — TypeScript configuration extending `tsconfig.json` with `rootDir: "."` and `noEmit: true` to typecheck both `src/**/*.ts` and `api/**/*.ts` without altering `dist/server.js`.
- `apps/api/tests/vercel.test.ts` — Integration tests verifying the Vercel serverless entrypoint (`apps/api/api/index.ts`), `/api/health`, 404 JSON contract, authentication enforcement, and `globalThis` Prisma singleton caching.
- `docs/VERCEL_PHASE_1_REPORT.md` — This Phase 1 completion report.

### Modified
- `apps/api/src/app.ts` — Preserved `createApp()` application factory and extended `trust proxy` activation to both `env.isProduction` and `process.env.VERCEL === '1'`.
- `apps/api/src/config/prisma.ts` — Cached the `PrismaClient` singleton on `globalThis` unconditionally (both development and production) so warm serverless invocations reuse the existing client instance.
- `apps/api/package.json` — Updated `build` and `typecheck` scripts to include `tsconfig.typecheck.json` (compiling/checking `api/index.ts` alongside `src/`), and added `vercel-build` (`pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/api db:generate && pnpm --filter @sr-learn/api build`).
- `apps/api/.env.example` — Documented production pooled `DATABASE_URL` and direct `DIRECT_URL` configuration without exposing credentials.

---

## 2. Express Serverless Architecture

- **Application Factory (`apps/api/src/app.ts`)**: `createApp()` constructs and configures the Express instance with `trust proxy`, `helmet` CSP headers, `cors` (with `credentials: true` and `CORS_ORIGINS`), `express.json({ limit: '1mb' })`, `cookieParser()`, `GET /api/health`, all `/api/*` feature routers, `notFoundHandler`, and `errorHandler`. No HTTP listener is started inside `createApp()`.
- **Local Development (`apps/api/src/server.ts`)**: Unchanged; imports `createApp()`, binds `app.listen(env.PORT)`, and handles `SIGINT`/`SIGTERM` graceful shutdown with `prisma.$disconnect()`.
- **Vercel Entrypoint (`apps/api/api/index.ts`)**: Calls `createApp()` once at module scope and exports `app` as the default export (`export default app;`), matching Vercel's Node.js Serverless Function contract for Express 4 without calling `app.listen()` or re-initializing Prisma per request.

---

## 3. Vercel Routing Configuration

`apps/api/vercel.json`:
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "installCommand": "pnpm install --frozen-lockfile",
  "buildCommand": "pnpm --filter @sr-learn/api vercel-build",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/api"
    }
  ]
}
```
- **Monorepo Project Setup**: Deploy `apps/api` as its own Vercel project with **Root Directory** set to `apps/api` (separate from `apps/web` which has its own `apps/web/vercel.json`).
- **Workspace Resolution & Build Order**: `vercel-build` builds `@sr-learn/shared` first, runs `prisma generate` (`db:generate`), compiles `apps/api/src` to `dist/`, and typechecks `api/index.ts` via `tsconfig.typecheck.json`.
- **Path Preservation**: Vercel rewrites `/(.*)` to `/api` (invoking `apps/api/api/index.ts`) while preserving the original `req.url` (e.g. `/api/health`, `/api/auth/login`), so all existing `/api/...` routes and contracts work unchanged.

---

## 4. Prisma Changes

- **`apps/api/src/config/prisma.ts`**: Removed the `if (!env.isProduction)` guard around `globalForPrisma.prisma = prisma;` so `PrismaClient` is cached on `globalThis` across warm serverless invocations in production as well as HMR reloads in development.
- **Schema & Migrations**: `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/` were not modified.
- **Production Environment Variables (documented in `apps/api/.env.example`)**:
  - `DATABASE_URL`: Pooled PostgreSQL connection string for runtime serverless queries (e.g., PgBouncer / Prisma Accelerate / Neon/Supabase pooler with `?pgbouncer=true&connection_limit=1`).
  - `DIRECT_URL`: Direct non-pooled PostgreSQL connection string used by Prisma CLI for migrations.

---

## 5. Build and Test Results

- `pnpm typecheck`: **Passed** (`packages/shared`, `apps/api` including `api/index.ts`, and `apps/web`).
- `pnpm lint`: **Passed** (`eslint .`, 0 errors).
- `pnpm test`: **Passed** — **12 test files passed, 25 tests passed** (including all 5 new tests in `apps/api/tests/vercel.test.ts` and all existing milestone test suites).
- `pnpm build`: **Passed** (`@sr-learn/shared`, `@sr-learn/api` including `tsconfig.typecheck.json` for `api/index.ts`, and `@sr-learn/web` Vite production bundle built in 21.70s).

---

## 6. Remaining Deployment Blockers

1. **File Uploads & Ephemeral Filesystem**: `multer` disk/local upload paths and generated/uploaded files are not yet backed by external object storage (e.g., Cloudflare R2 / S3); Vercel's serverless filesystem is read-only outside `/tmp` and ephemeral across invocations.
2. **Distributed Rate Limiting**: `express-rate-limit` currently uses the default in-memory store, which is per-instance and resets across cold starts on Vercel.
3. **Cross-Origin Auth Cookie Policy**: If `apps/web` and `apps/api` are deployed on different Vercel domains (instead of same-site subdomains or a unified domain), `sameSite: 'lax'` cookies will need `sameSite: 'none'; secure: true` or same-origin proxying.
4. **Production Database & Environment Variables**: Managed PostgreSQL (pooled `DATABASE_URL` + `DIRECT_URL`), `JWT_SECRET`, and `CORS_ORIGINS` must be provisioned in Vercel project settings before deploying.

---

## 7. Exact Next Steps for Phase 2

1. **Object Storage (Cloudflare R2 / S3)**: Replace local file storage in upload/download flows and certificate/submission handling with S3-compatible object storage.
2. **Auth Cookie & CORS Alignment**: Configure production `CORS_ORIGINS` and cookie `sameSite`/`domain` policy (or route `/api/*` on the same domain) for `apps/web` <-> `apps/api` authentication.
3. **Distributed Rate Limiting**: Back `express-rate-limit` with a shared store (e.g., Upstash Redis) for consistent rate limiting across serverless instances.
4. **Production Database Provisioning & Migrations**: Provision managed PostgreSQL, configure pooled `DATABASE_URL` and `DIRECT_URL` in Vercel, and run `prisma migrate deploy` against production.
