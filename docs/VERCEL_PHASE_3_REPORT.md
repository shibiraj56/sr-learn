# SR Learn — Phase 3: Production Security & Serverless Optimisation Report

## 1. Files Created and Modified

### Created
- `apps/api/src/middleware/csrf.ts` — Origin/Referer CSRF validation middleware (`csrfOriginProtection`) for state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- `apps/api/tests/phase3-security.test.ts` — Unit and integration tests covering cookie configuration, credentialed CORS, CSRF protection, Vercel `trust proxy`, Prisma singleton reuse, distributed Redis rate limiting with per-account key isolation, Redis fail-open error handling, and production environment validation.
- `docs/VERCEL_PHASE_3_REPORT.md` — This Phase 3 completion report.

### Modified
- `apps/api/package.json` — Added `@upstash/ratelimit` and `@upstash/redis`.
- `apps/api/src/config/env.ts` — Exported `envSchema` and added validation for `APP_URL`, `API_URL`, `DIRECT_URL`, `COOKIE_DOMAIN`, `COOKIE_SAME_SITE`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN`; rejected wildcard `*` in `CORS_ORIGINS`; enforced required production variables (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `DIRECT_URL`) when `NODE_ENV=production`.
- `apps/api/.env.example` — Documented all required local and production environment variables (auth/JWT, frontend/API URLs, pooled `DATABASE_URL` and direct `DIRECT_URL`, Cloudflare R2, and Upstash Redis) without real credentials.
- `apps/api/src/modules/auth/auth.controller.ts` — Exported `getAuthCookieOptions()` configuring `httpOnly: true`, `secure: env.isProduction || env.COOKIE_SAME_SITE === 'none'`, configurable `sameSite` (`lax` default), and optional `domain` (`COOKIE_DOMAIN`).
- `apps/api/src/middleware/rateLimit.ts` — Replaced in-memory-only rate limiting with `createDistributedRateLimiter` backed by `@upstash/ratelimit` + `@upstash/redis` (sliding window) when Upstash env vars are configured, with automatic fallback to `express-rate-limit` for local development/tests and fail-open handling on Redis errors.
- `apps/api/src/app.ts` — Registered `csrfOriginProtection`, explicit CORS error (`403 CORS_ORIGIN_DENIED`) with `credentials: true` and explicit `methods`/`allowedHeaders`, structured HTTP request logging (non-test), and `trust proxy = 1` for Vercel/production.
- `apps/api/src/modules/learning/learning.routes.ts` — Applied `sensitiveActionLimiter` to `POST /api/learning/assignments/:id/uploads/authorize`.
- `apps/api/src/modules/certificates/certificates.routes.ts` — Replaced duplicate `rateLimit` config with shared `publicVerifyLimiter` and applied `sensitiveActionLimiter` to certificate `revoke` and `reissue` routes.

---

## 2. Cookie and CORS Configuration

- **Same-Site Subdomains**: `learn.srcodelab.space` (frontend) and `api-learn.srcodelab.space` (backend) share the same registrable domain (`srcodelab.space`), making cross-subdomain API calls **same-site** in modern browsers.
- **Cookie Policy (`getAuthCookieOptions`)**:
  - `httpOnly: true` (prevents client-side JS access).
  - `secure: true` in production (HTTPS-only) and whenever `COOKIE_SAME_SITE=none`.
  - `sameSite: 'lax'` by default (via `COOKIE_SAME_SITE`), preserving CSRF protection while allowing same-site `learn.srcodelab.space` -> `api-learn.srcodelab.space` credentialed requests (`withCredentials: true` in `apps/web/src/lib/api.ts`).
  - `domain` is omitted by default (host-only cookie on `api-learn.srcodelab.space`) and only set if `COOKIE_DOMAIN` is explicitly configured.
  - Both `loginHandler` and `logoutHandler` (`res.clearCookie`) use `getAuthCookieOptions()` so cookie clearing matches production attributes.
- **Credentialed CORS**:
  - `CORS_ORIGINS` is validated to require explicit origins and reject `*` wildcard.
  - `cors` sets `credentials: true` and rejects untrusted origins with `403 CORS_ORIGIN_DENIED`.

---

## 3. CSRF Protections

- `csrfOriginProtection` inspects `Origin` (and falls back to `Referer` origin) on all state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`).
- Untrusted origins or malformed origin/referer headers are rejected with `403 CSRF_ORIGIN_INVALID`.
- Combined with `SameSite=Lax`, `httpOnly` cookies, and explicit credentialed CORS (`CORS_ORIGINS=https://learn.srcodelab.space`), cross-origin CSRF attacks are blocked at both CORS and CSRF middleware layers.
- `trust proxy` is set to `1` (trusting only Vercel's single edge proxy hop, never arbitrary `true`).

---

## 4. Prisma Pooling Strategy

- `apps/api/src/config/prisma.ts` caches `PrismaClient` on `globalThis` across both development and production warm serverless invocations.
- **Database Schema & Migrations**: `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/` remain unchanged.
- **Provider-Specific Pooling**:
  - `DATABASE_URL` (runtime): Use the database provider's pooled endpoint (e.g., Neon/Supabase PgBouncer pooler with `?pgbouncer=true&connection_limit=1&pool_timeout=20` or Prisma Accelerate) to prevent connection exhaustion across concurrent serverless invocations.
  - `DIRECT_URL` (migrations): Required in production (`envSchema`) for `prisma migrate deploy` outside PgBouncer transaction pooling.

---

## 5. Rate Limiting Architecture

- **Distributed Store (Production)**: Uses `@upstash/ratelimit` (`Ratelimit.slidingWindow`) backed by `@upstash/redis` (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).
- **Local Development / Test Fallback**: Automatically falls back to `express-rate-limit` in-memory store when Upstash credentials are not set.
- **Per-User / Per-Account Key Isolation**:
  - `authRateLimiter` (`POST /api/auth/login`): keys by `ip:<ip>:email:<normalizedEmail>` so one user's failed login attempts on a shared NAT IP do not lock out another user's account.
  - `sensitiveActionLimiter` (upload authorization, certificate revoke/reissue): keys by `user:<userId>` when authenticated.
  - `publicVerifyLimiter` (`GET /api/public/certificates/verify/:token`): keys by `ip:<ip>`.
- **Fail-Safe Behavior**: Redis errors are caught, logged via sanitized structured JSON (`RATE_LIMIT_REDIS_ERROR`, without credentials), and fail open (`next()`) so transient Redis outages do not break authentication.

---

## 6. Environment Variables

Documented in `apps/api/.env.example`:
- **Application**: `NODE_ENV`, `PORT`, `APP_URL`, `API_URL`
- **Database**: `DATABASE_URL` (pooled in prod), `DIRECT_URL` (direct in prod)
- **Auth & Cookies**: `JWT_SECRET`, `JWT_EXPIRES_IN`, `COOKIE_NAME`, `COOKIE_SAME_SITE`, optional `COOKIE_DOMAIN`, `CORS_ORIGINS`
- **Cloudflare R2**: `STORAGE_PROVIDER`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_REGION`
- **Upstash Redis**: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

---

## 7. Test Results

- `pnpm build`: **Passed** (`@sr-learn/shared`, `@sr-learn/api`, `@sr-learn/web`).
- `pnpm typecheck`: **Passed** (`packages/shared`, `apps/api`, `apps/web`).
- `pnpm lint`: **Passed** (`eslint .`, 0 errors).
- `pnpm test`: **Passed** — **14 test files passed, 34 tests passed** (including all 7 new tests in `apps/api/tests/phase3-security.test.ts` and all existing Phase 1, Phase 2, and Milestone 1–10 tests).

---

## 8. Remaining Blockers & Manual Provider Setup Requirements

1. **Upstash Redis**: Create an Upstash Redis database and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the Vercel backend project.
2. **PostgreSQL Pooling**: Provision managed PostgreSQL, set pooled `DATABASE_URL` and direct `DIRECT_URL` in Vercel, and run `prisma migrate deploy` before going live.
3. **Cloudflare R2**: Create the private R2 bucket, configure CORS for `https://learn.srcodelab.space`, and set `STORAGE_PROVIDER=r2` + `R2_*` env vars in Vercel.
4. **Vercel DNS & Environment Variables**:
   - Frontend (`apps/web`): `https://learn.srcodelab.space`, `VITE_API_BASE_URL=https://api-learn.srcodelab.space/api`.
   - Backend (`apps/api`): `https://api-learn.srcodelab.space`, `NODE_ENV=production`, `APP_URL=https://learn.srcodelab.space`, `API_URL=https://api-learn.srcodelab.space`, `CORS_ORIGINS=https://learn.srcodelab.space`, `COOKIE_SAME_SITE=lax`, `JWT_SECRET` (32+ random chars).
5. **Frontend Direct-to-R2 Upload Wiring**: Connect the student assignment upload UI to `/uploads/authorize` -> `PUT` to R2 -> `/uploads/complete` when ready to enable `STORAGE_PROVIDER=r2`.
