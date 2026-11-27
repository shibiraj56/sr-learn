# SR Learn — Phase 4: Vercel Monorepo Deployment Configuration Report

## 1. Files Created and Modified

### Created
- `docs/VERCEL_PHASE_4_REPORT.md` — This Phase 4 deployment configuration and verification report.

### Modified
- `apps/web/vercel.json` — Configured explicit Vite framework, `pnpm install --frozen-lockfile`, `pnpm --filter @sr-learn/web vercel-build`, `outputDirectory: "dist"`, SPA fallback rewrite (`/(.*)` -> `/index.html`), immutable caching for `/assets/*`, and `no-cache` for `/index.html`.
- `apps/web/package.json` — Added `"vercel-build": "pnpm --filter @sr-learn/shared build && pnpm build"` so `@sr-learn/shared` builds before the Vite frontend.
- `apps/web/.env.example` — Documented `VITE_API_BASE_URL` for both local and production (`https://api-learn.srcodelab.space/api`) without hardcoding production URLs in source code.
- `apps/api/src/app.ts` — Added `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` and `Pragma: no-cache` headers for all `/api/*` responses to prevent CDN/proxy/browser caching of authenticated or sensitive endpoints.
- `apps/api/tests/vercel.test.ts` — Added assertion verifying `Cache-Control: no-store` on `/api/health`.

---

## 2. Frontend Vercel Configuration (`apps/web`)

- **Framework**: Vite (`vite build` after `tsc -b`).
- **Build Script (`apps/web/package.json`)**: `"vercel-build": "pnpm --filter @sr-learn/shared build && pnpm build"`.
- **Output Directory**: `dist` (`apps/web/dist/index.html` and `apps/web/dist/assets/*`).
- **SPA Routing (`apps/web/vercel.json`)**: Rewrites `/(.*)` -> `/index.html` so direct navigation and page refreshes on nested routes (e.g. `/admin/students`, `/student/course`, `/verify/:token`) resolve cleanly.
- **API Base URL (`apps/web/src/lib/api.ts`)**: Reads `import.meta.env.VITE_API_BASE_URL ?? '/api'` with `withCredentials: true`. No production URL is hardcoded in source code, and local Vite proxy (`/api` -> `http://localhost:4000` in `apps/web/vite.config.ts`) continues to work untouched.

---

## 3. Backend Vercel Configuration (`apps/api`)

- **Serverless Entrypoint (`apps/api/api/index.ts`)**: Imports `createApp()` from `../src/app.js` and exports `app` as default handler without calling `app.listen()`.
- **Routing (`apps/api/vercel.json`)**: Rewrites `/(.*)` -> `/api`, preserving the original request path (`/api/health`, `/api/auth/login`, etc.) so all existing Express routes and the standard 404 `NOT_FOUND` JSON handler work identically. No legacy `builds` array is used.
- **Build Script (`apps/api/package.json`)**: `"vercel-build": "pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/api db:generate && pnpm --filter @sr-learn/api build"`, ensuring `@sr-learn/shared` builds first, Prisma Client is generated, and `tsconfig.typecheck.json` verifies `api/index.ts`.
- **Environment Validation**: `apps/api/src/config/env.ts` fails fast on missing production secrets/URLs (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `DIRECT_URL`, `R2_*` when `STORAGE_PROVIDER=r2`, and rejects `*` in `CORS_ORIGINS`).

---

## 4. Exact Vercel Dashboard Settings

### Project 1: Frontend (`sr-learn-web`)
| Setting | Value |
| --- | --- |
| **Git Repository** | Private GitHub repo (`SR Learn`) |
| **Framework Preset** | `Vite` |
| **Root Directory** | `apps/web` |
| **Include files outside the Root Directory** | **Enabled** (required for `packages/shared`, root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`) |
| **Install Command** | `pnpm install --frozen-lockfile` |
| **Build Command** | `pnpm --filter @sr-learn/web vercel-build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `20.x` (or `22.x`; satisfies `>=20.0.0`) |
| **Custom Domain** | `learn.srcodelab.space` |

### Project 2: Backend (`sr-learn-api`)
| Setting | Value |
| --- | --- |
| **Git Repository** | Private GitHub repo (`SR Learn`) |
| **Framework Preset** | `Other` |
| **Root Directory** | `apps/api` |
| **Include files outside the Root Directory** | **Enabled** (required for `packages/shared`, root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`) |
| **Install Command** | `pnpm install --frozen-lockfile` |
| **Build Command** | `pnpm --filter @sr-learn/api vercel-build` |
| **Output Directory** | Leave default / N/A (serverless function in `api/index.ts`) |
| **Node.js Version** | `20.x` (or `22.x`; satisfies `>=20.0.0`) |
| **Custom Domain** | `api-learn.srcodelab.space` |

---

## 5. Required Environment Variables (Placeholders Only)

### Frontend Project (`apps/web`)
| Variable | Value / Placeholder | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://api-learn.srcodelab.space/api` | Build-time Vite variable; only env var referenced in `apps/web/src`. |

### Backend Project (`apps/api`)
| Variable | Value / Placeholder | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables production cookie security & strict env validation |
| `APP_URL` | `https://learn.srcodelab.space` | Frontend canonical URL |
| `API_URL` | `https://api-learn.srcodelab.space` | Backend canonical URL |
| `CORS_ORIGINS` | `https://learn.srcodelab.space` | Explicit origin only (never `*`) |
| `DATABASE_URL` | `postgresql://<user>:<password>@<pooler-host>:6543/<db>?pgbouncer=true&connection_limit=1&pool_timeout=20` | Pooled connection for serverless runtime |
| `DIRECT_URL` | `postgresql://<user>:<password>@<direct-host>:5432/<db>?sslmode=require` | Direct connection for Prisma migrations |
| `JWT_SECRET` | `<32+-char-random-secret>` | Strong random secret |
| `JWT_EXPIRES_IN` | `1d` | JWT session lifetime |
| `COOKIE_NAME` | `sr_learn_token` | Auth cookie name |
| `COOKIE_SAME_SITE` | `lax` | Same-site across `*.srcodelab.space` |
| `COOKIE_DOMAIN` | *(optional / omit)* | Omit for host-only cookie on `api-learn.srcodelab.space` |
| `STORAGE_PROVIDER` | `r2` | Uses Cloudflare R2 in production |
| `R2_ACCOUNT_ID` | `<cloudflare-account-id>` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | `<r2-access-key-id>` | Scoped R2 API key ID |
| `R2_SECRET_ACCESS_KEY` | `<r2-secret-access-key>` | Scoped R2 secret key |
| `R2_BUCKET_NAME` | `<r2-bucket-name>` | Private R2 bucket name |
| `R2_ENDPOINT` | `https://<cloudflare-account-id>.r2.cloudflarestorage.com` | R2 S3 API endpoint |
| `R2_REGION` | `auto` | R2 region |
| `UPSTASH_REDIS_REST_URL` | `https://<instance>.upstash.io` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | `<upstash-redis-rest-token>` | Upstash Redis REST token |

---

## 6. Monorepo Compatibility Findings

- **Engines & Package Manager**: Root `package.json` specifies `node >= 20.0.0` and `pnpm >= 9.0.0`, with `pnpm-workspace.yaml` (`apps/*`, `packages/*`) and root `pnpm-lock.yaml`.
- **Workspace Dependencies**: Both `apps/web` and `apps/api` depend on `@sr-learn/shared: workspace:*`.
- **Include Files Outside Root Directory**: **Must be enabled** on both Vercel projects because `packages/shared`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` live outside `apps/web` and `apps/api`.
- **No Conflicting Configs**: `apps/web/vercel.json` and `apps/api/vercel.json` are isolated to their respective project root directories with no root `vercel.json` conflict.

---

## 7. Routing & Security Verification Results

- **API URL & CORS**: `VITE_API_BASE_URL` (`https://api-learn.srcodelab.space/api`) aligns with `CORS_ORIGINS` (`https://learn.srcodelab.space`) with `credentials: true` and no wildcard `*`.
- **Cookies**: `httpOnly: true`, `secure: true` in production, `sameSite: 'lax'` works across `learn.srcodelab.space` and `api-learn.srcodelab.space` (same registrable domain `srcodelab.space`).
- **No Frontend Secret Exposure**: Searched `apps/web/src` — only `import.meta.env.VITE_API_BASE_URL` is referenced. `.env` and `.env.*` (except `.env.example`) are gitignored.
- **No API Caching**: `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` and `Pragma: no-cache` verified on `/api/*` responses.
- **No Production Local-Disk Upload Dependency**: `STORAGE_PROVIDER=r2` routes assignment uploads and certificate PDFs through Cloudflare R2.
- **Phase 3 Redis Fail-Open Policy Review**:
  - *Current behavior*: `createDistributedRateLimiter` in `apps/api/src/middleware/rateLimit.ts` fails open (`next()`) on Redis errors so an Upstash outage does not block legitimate logins.
  - *Risk*: During a sustained Redis outage, brute-force protection on `POST /api/auth/login` and sensitive endpoints (`authorize`, `revoke`, `reissue`) is temporarily degraded to no rate limit.
  - *Recommendation*: Keep fail-open for general/public endpoints if availability is prioritized, or switch `authRateLimiter` / `sensitiveActionLimiter` to a **per-instance in-memory fallback limiter** (rather than unlimited `next()`) when Redis throws, or fail closed on `authRateLimiter` if strict brute-force resistance outweighs availability during an Upstash incident. *(Not altered silently in Phase 4 per constraint.)*

---

## 8. Build, Typecheck, Test, and Lint Results

- `pnpm build`: **Passed** (`@sr-learn/shared`, `@sr-learn/api` including `tsconfig.typecheck.json`, and `@sr-learn/web` producing `apps/web/dist/index.html` and `apps/web/dist/assets/*`).
- `pnpm typecheck`: **Passed** (`packages/shared`, `apps/api`, `apps/web`).
- `pnpm test`: **Passed** — **14 test files passed, 34 tests passed**.
- `pnpm lint`: **Passed** (`eslint .`, 0 errors).
- **Schema / Migrations**: `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/` are unchanged.

---

## 9. Remaining Manual Steps and Blockers

1. Create two Vercel projects (`apps/web` and `apps/api`) linked to the private GitHub repository with **Include files outside the Root Directory** enabled.
2. Provision production PostgreSQL (pooled + direct URLs), Cloudflare R2 bucket + CORS policy, and Upstash Redis, and populate the environment variables in Vercel.
3. Run `prisma migrate deploy` (using `DIRECT_URL`) and initial admin seed (`pnpm db:seed`) against production before opening traffic.
4. Connect frontend assignment upload UI to the Phase 2 direct-to-R2 endpoints (`/uploads/authorize` -> `PUT` -> `/uploads/complete`) before enabling `STORAGE_PROVIDER=r2` in production.
5. Configure DNS records for `learn.srcodelab.space` and `api-learn.srcodelab.space` in Vercel.
