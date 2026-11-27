# SR Learn — Vercel Deployment Compatibility Audit

**Organization:** SR CODE LABS  
**Project:** SR Learn LMS (`D:\SR Learn`)  
**Audit Date:** 2026-11-27  
**Target Deployment:** Vercel (Frontend `apps/web` + Backend Serverless Functions `apps/api`) + Managed PostgreSQL  
**Audit Scope:** Read-only compatibility assessment (no code, schema, or database modifications performed)

---

## 1. Executive Summary & Overall Verdict

**Verdict:** **NOT READY FOR DIRECT VERCEL SERVERLESS DEPLOYMENT WITHOUT TARGETED CHANGES**

While the frontend (`apps/web`, React 19 + Vite) is already Vercel-ready and even includes [`apps/web/vercel.json`](../apps/web/vercel.json), deploying the backend (`apps/api`, Express + TypeScript) to Vercel Serverless Functions currently has **3 BLOCKER** and **4 HIGH** severity incompatibilities—most critically:

1. **Local disk storage** for student assignment uploads (`apps/api/storage/submissions/`) and issued certificate PDFs (`apps/api/storage/certificates/`), which fails on Vercel's ephemeral, read-only function filesystem.
2. **Long-running TCP server startup** (`app.listen()` in `apps/api/src/server.ts`) with no Vercel serverless handler export.
3. **Vercel's 4.5 MB request payload limit**, which conflicts with the current 10 MB × 5 files Multer upload limit.
4. **Cross-origin `SameSite=Lax` cookie authentication**, which breaks if `apps/web` and `apps/api` are deployed on separate `.vercel.app` domains without a proxy or shared custom domain.

Fortunately, SR Learn has **no background cron jobs, WebSockets, or `setInterval` workers**, uses **built-in PDFKit fonts** (no external font files on disk), and already abstracts storage behind `StorageProvider` and `CertificateStorageProvider` interfaces.

---

## 2. Current Architecture

### 2.1 Monorepo Structure & Package Scripts
- **Package Manager:** `pnpm` (`>=9.0.0`) with [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) (`apps/*`, `packages/*`).
- **Node Engine:** `>=20.0.0` (from root [`package.json`](../package.json)).
- **Packages:**
  - `packages/shared` (`@sr-learn/shared`): Shared TypeScript types, Zod validation schemas, and utilities. Compiles via `tsc -p tsconfig.json` to `./dist/index.js` (`"type": "module"`).
  - `apps/api` (`@sr-learn/api`): Express `4.21.2` + TypeScript (`"type": "module"`), Prisma `6.2.1`, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `pdfkit`, `qrcode`, `helmet`, `cors`, `express-rate-limit`.
    - Scripts: `dev` (`tsx watch src/server.ts`), `build` (`tsc -p tsconfig.json`), `start` (`node dist/server.js`), `db:generate`, `db:migrate:deploy`, `test` (`vitest run`).
  - `apps/web` (`@sr-learn/web`): React `19.0.0` + Vite `6.1.0` + Tailwind CSS v4 + Axios `1.7.9` + React Router `7.1.3`.
    - Scripts: `dev` (`vite`), `build` (`tsc -b && vite build`), `preview` (`vite preview`).

### 2.2 Express Entrypoint & Routing
- `apps/api/src/app.ts` exports `createApp()`, which configures `trust proxy` (when `NODE_ENV === 'production'`), `helmet` CSP headers, `cors` (with `credentials: true`), `express.json({ limit: '1mb' })`, `cookieParser()`, `GET /api/health` (runs `SELECT 1` via Prisma), 20+ `/api/*` routers, `notFoundHandler`, and `errorHandler`.
- `apps/api/src/server.ts` calls `createApp()`, binds `app.listen(env.PORT)`, and registers `SIGINT`/`SIGTERM` handlers with a `10000ms` shutdown `setTimeout` and `prisma.$disconnect()`.

### 2.3 Authentication, Cookies, CORS & Security
- **JWT in HTTP-only cookie:** `apps/api/src/modules/auth/auth.controller.ts` sets cookie `env.COOKIE_NAME` (`sr_learn_token`) with `{ httpOnly: true, secure: env.isProduction, sameSite: 'lax', path: '/', maxAge: 86400000 }`.
- **Middleware:** `apps/api/src/middleware/auth.ts` reads `req.cookies?.[env.COOKIE_NAME]`, verifies JWT, queries `prisma.user.findUnique`, and checks `user.isActive`.
- **Frontend client:** `apps/web/src/lib/api.ts` configures Axios with `baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api'` and `withCredentials: true`.
- **Rate limiting:** `apps/api/src/middleware/rateLimit.ts` applies `express-rate-limit` (20 requests / 15 min in non-test environments) on `POST /api/auth/login` using the default in-memory store.

### 2.4 Database & Prisma
- `apps/api/prisma/schema.prisma` uses `postgresql` with `url = env("DATABASE_URL")`.
- 10 applied Prisma migrations exist in `apps/api/prisma/migrations/`.
- `apps/api/src/config/prisma.ts` instantiates `PrismaClient` and caches it on `globalThis.prisma` **only when `!env.isProduction`**.

### 2.5 File Storage & Document Generation
- **Student Assignment Submissions:** `apps/api/src/services/storage.service.ts` uses `multer.memoryStorage()` (max 10 MB/file, max 5 files), validates extensions/MIME/magic bytes, and writes to `apps/api/storage/submissions/` via `LocalDiskStorageProvider`. Downloads use `res.download(filePath, file.fileName)` in `tasks.controller.ts` and `learning.controller.ts`.
- **Certificates:** `apps/api/src/services/certificatePdf.service.ts` generates PDFs in memory using `pdfkit` (`Helvetica` / `Helvetica-Bold`) + `qrcode`, then `certificateStorage.service.ts` (`LocalDiskCertificateStorageProvider`) writes/reads them on disk at `apps/api/storage/certificates/`.
- **Analytics Reports:** `apps/api/src/modules/reports/reportExport.service.ts` generates CSV strings and PDF buffers in memory and sends them directly in the HTTP response (`res.status(200).send(pdf)`).

### 2.6 Background Jobs & Timers
- **None in request/business logic:** No `node-cron`, queues, WebSockets, or `setInterval` jobs exist in `apps/api/src`. Quiz expiration is evaluated synchronously on request. The only timer is the graceful shutdown `setTimeout` in `server.ts`.

---

## 3. Deployment Compatibility Assessment (Classified Findings)

| ID | Severity | Area | Finding & Impact |
| --- | --- | --- | --- |
| **F-01** | **BLOCKER** | File Storage | `LocalDiskStorageProvider` (`storage.service.ts`) and `LocalDiskCertificateStorageProvider` (`certificateStorage.service.ts`) write to `process.cwd()/storage/*`. Vercel serverless filesystems are read-only (`/var/task`) except ephemeral `/tmp`. Uploads and issued certificates will fail with `EROFS` or disappear between invocations. |
| **F-02** | **BLOCKER** | Serverless Entrypoint | `apps/api/src/server.ts` calls `app.listen(env.PORT)`. Vercel Functions require an exported request handler / Express `app` without binding a port, plus `vercel.json` routing `/api/(.*)` to the function. |
| **F-03** | **BLOCKER** | Upload Payload Limit | `submissionUploadMiddleware` permits up to 10 MB per file × 5 files (50 MB). Vercel Serverless Functions enforce a hard **4.5 MB** request body limit (`413 FUNCTION_PAYLOAD_TOO_LARGE`). Large submissions will fail at Vercel's edge before reaching Express. |
| **F-04** | **HIGH** | Auth Cookies & CORS | `auth.controller.ts` sets `sameSite: 'lax'`. Deploying `apps/web` (`web.vercel.app`) and `apps/api` (`api.vercel.app`) on separate `.vercel.app` subdomains makes them **cross-site** (`.vercel.app` is on the Public Suffix List). Browsers will drop `SameSite=Lax` cookies on Axios `withCredentials: true` requests. |
| **F-05** | **HIGH** | Prisma & Pooling | `prisma.ts` skips `globalThis` caching when `env.isProduction` is `true`, risking connection exhaustion in warm serverless containers. Serverless Postgres also requires a connection pooler (`DATABASE_URL` pooled + `DIRECT_URL` for migrations). |
| **F-06** | **HIGH** | Monorepo Build | `@sr-learn/api` and `@sr-learn/web` import `@sr-learn/shared` (`dist/index.js`). Vercel builds scoped to `apps/api` or `apps/web` will fail unless `packages/shared` is built first from the monorepo root. |
| **F-07** | **HIGH** | Rate Limiting | `authRateLimiter` (`rateLimit.ts`) uses in-memory storage. Memory is not shared across Vercel function instances or cold starts, weakening brute-force protection on `/api/auth/login`. |
| **F-08** | **MEDIUM** | Certificate QR URL | `getVerificationUrl()` (`certificates.service.ts`) derives the verification URL from `env.corsOrigins[0]`. If multiple origins exist (e.g., preview + prod), QR codes may embed the wrong domain. |
| **F-09** | **MEDIUM** | CSRF Hardening | Cookie auth relies on `SameSite=Lax` without an explicit `Origin` header check or CSRF token on mutating requests (`POST`/`PATCH`/`DELETE`). Switching to `SameSite=None` without same-site proxying would expose CSRF risk. |
| **F-10** | **MEDIUM** | ESM & `@vercel/node` | `apps/api` uses `"type": "module"` and `moduleResolution: "Bundler"`. Vercel's Node runtime bundling of workspace ESM packages must be verified with `vercel build`. |
| **F-11** | **LOW** | Execution Timeouts | `pdfkit` certificate/report generation and analytics aggregations run synchronously. Complex queries or large PDFs must complete within Vercel's function timeout (10s Hobby / 60s+ Pro). |
| **F-12** | **LOW** | `server.ts` Shutdown | `SIGINT`/`SIGTERM` handlers in `server.ts` are unused in serverless; keep `server.ts` only for local/VPS execution. |

---

## 4. Required Code Changes

1. **Add Vercel Serverless Entrypoint (`apps/api/api/index.ts` or `apps/api/src/vercel.ts`)**
   - Export the Express app instance (`export default createApp()`) without calling `app.listen()`.
   - Keep `apps/api/src/server.ts` unchanged for local development (`pnpm dev`) and Docker/VPS runs.
2. **Replace Local Disk Storage with Object Storage (`storage.service.ts` & `certificateStorage.service.ts`)**
   - Implement an S3-compatible (Cloudflare R2 / AWS S3) or Vercel Blob implementation of `StorageProvider` and `CertificateStorageProvider`, selectable via `STORAGE_DRIVER=local|s3|blob`.
   - Update `StorageProvider` and download controllers (`tasks.controller.ts` `downloadTaskFileHandler`, `learning.controller.ts` `downloadStudentFileHandler`) to stream buffers or redirect to short-lived signed URLs instead of `res.download(localFilePath)`.
3. **Solve 4.5 MB Serverless Upload Limit (`storage.service.ts`, `learning.routes.ts`, frontend upload flow)**
   - Recommended: Add presigned direct-to-storage upload endpoints (`POST /api/learning/assignments/:id/upload-url`) so files up to 10 MB upload straight from browser to object storage, then submit metadata/keys to `POST /api/learning/assignments/:id/submissions`.
   - Retain existing validation (extension, MIME, size, and server-side magic-byte check on uploaded object header if needed).
4. **Fix Prisma Singleton Caching (`apps/api/src/config/prisma.ts`)**
   - Cache `globalForPrisma.prisma = prisma` in **all** environments (including `production`) to reuse connections across warm serverless invocations.
   - Add `directUrl = env("DIRECT_URL")` guidance for `prisma migrate deploy` when using a pooled `DATABASE_URL`.
5. **Preserve Same-Site Cookie Behavior (`apps/web/vercel.json`, `auth.controller.ts`, `env.ts`)**
   - **Recommended:** Route frontend `/api/(.*)` requests via Vercel Rewrites in `apps/web/vercel.json` to the backend Vercel deployment (or host both under the same custom domain, e.g., `learn.srcodelabs.com` + `learn.srcodelabs.com/api` or `api.srcodelabs.com`). This keeps `sameSite: 'lax'`, `httpOnly: true`, `secure: true`, and `VITE_API_BASE_URL=/api` working identically to development.
   - Add `APP_PUBLIC_URL` to `env.ts` and use it in `getVerificationUrl()` (`certificates.service.ts`) instead of `env.corsOrigins[0]`.
6. **Distributed Rate Limiting (`apps/api/src/middleware/rateLimit.ts`)**
   - Configure a Redis/Upstash store for `express-rate-limit` in production (falling back to `MemoryStore` in `development`/`test`), or enforce rate limiting via Vercel WAF.

---

## 5. Proposed Vercel Project Configuration

Deploy as **two separate Vercel projects** connected to the same Git repository, both building from the **monorepo root** so `@sr-learn/shared` is compiled first.

### 5.1 Backend Project (`sr-learn-api`)
- **Root Directory:** `.` (monorepo root) — *or `apps/api` with "Include files outside root directory" enabled*
- **Install Command:** `pnpm install --frozen-lockfile`
- **Build Command:** `pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/api db:generate && pnpm --filter @sr-learn/api build`
- **Backend `apps/api/vercel.json`:**
  ```json
  {
    "$schema": "https://openapi.vercel.sh/vercel.json",
    "version": 2,
    "rewrites": [
      {
        "source": "/api/(.*)",
        "destination": "/api/index.ts"
      }
    ],
    "functions": {
      "api/index.ts": {
        "maxDuration": 30,
        "memory": 1024
      }
    }
  }
  ```

### 5.2 Frontend Project (`sr-learn-web`)
- **Root Directory:** `.` (monorepo root)
- **Install Command:** `pnpm install --frozen-lockfile`
- **Build Command:** `pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/web build`
- **Output Directory:** `apps/web/dist`
- **Frontend `apps/web/vercel.json` (with `/api` same-origin proxy + SPA fallback):**
  ```json
  {
    "rewrites": [
      {
        "source": "/api/(.*)",
        "destination": "https://<BACKEND_VERCEL_DOMAIN>/api/$1"
      },
      {
        "source": "/(.*)",
        "destination": "/index.html"
      }
    ]
  }
  ```
  > Note: Placing `/api/(.*)` **before** `/(.*)` ensures API requests proxy to the backend on the same origin (`https://learn.srcodelabs.com/api/...`), avoiding cross-site cookie issues while keeping SPA routing intact.

---

## 6. Required Environment Variables

### Backend (`sr-learn-api` — Production & Preview)
| Variable | Required | Description / Example |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection string (e.g., Neon/Supabase pooler with `?sslmode=require&pgbouncer=true&connection_limit=1`) |
| `DIRECT_URL` | Yes (Migrations) | Direct non-pooled PostgreSQL URL for `prisma migrate deploy` |
| `JWT_SECRET` | Yes | Cryptographically random string (>= 32 chars, unique per environment) |
| `JWT_EXPIRES_IN` | No (default `1d`) | `1d` |
| `COOKIE_NAME` | No (default `sr_learn_token`) | `sr_learn_token` |
| `CORS_ORIGINS` | Yes | Comma-separated frontend origins (e.g., `https://learn.srcodelabs.com`) |
| `APP_PUBLIC_URL` *(new)* | Yes | Canonical frontend URL for certificate QR verification links |
| `STORAGE_DRIVER` *(new)* | Yes | `s3` (or `blob`) in production; `local` in dev/test |
| `S3_BUCKET` / `BLOB_READ_WRITE_TOKEN` *(new)* | Yes | Object storage credentials (never committed to git) |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` *(optional)* | Recommended | Distributed rate-limit store for `/api/auth/login` |

### Frontend (`sr-learn-web` — Production & Preview)
| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Optional | Omit (defaults to `/api`) when using the `apps/web/vercel.json` `/api/(.*)` rewrite proxy; otherwise set to `https://api.srcodelabs.com/api` |

---

## 7. Database & File Storage Requirements

- **Database:** Managed PostgreSQL 16 (Neon, Supabase, RDS, or Railway) with **TLS (`sslmode=require`)** and **connection pooling** enabled.
- **Migrations:** Never run `prisma migrate dev` in production. Run `pnpm --filter @sr-learn/api db:migrate:deploy` from CI/CD (GitHub Actions) or a pre-deploy step against `DIRECT_URL`.
- **File Storage:** Provision an external private bucket (Cloudflare R2, AWS S3, or private Vercel Blob). Never expose bucket objects publicly; serve downloads only after Express RBAC authorization (`ADMIN` or owning `STUDENT`).

---

## 8. Security Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| **Cross-site cookie rejection / `SameSite=None` CSRF** | Use `apps/web/vercel.json` `/api/(.*)` rewrite proxy or a shared custom root domain so cookies remain `SameSite=Lax` + `HttpOnly` + `Secure`. Add `Origin` validation on mutating routes. |
| **Brute-force login bypassing in-memory rate limit** | Replace in-memory `express-rate-limit` with Upstash Redis store or Vercel WAF rate-limiting rules on `/api/auth/login`. |
| **Publicly accessible student submissions / certificates** | Store objects in a private bucket; require authenticated RBAC check before issuing short-lived (e.g., 60s) presigned download URLs or streaming buffers with `X-Content-Type-Options: nosniff`. |
| **Malicious file uploads bypassing server validation** | Enforce file extension/MIME/size checks when issuing presigned upload URLs, and validate magic bytes before finalizing/serving files. |
| **Exposed secrets in client bundle** | Only `VITE_*` variables are exposed to Vite; keep `DATABASE_URL`, `JWT_SECRET`, and storage keys strictly in backend project env vars. |

---

## 9. Deployment Sequence

1. **Provision Infrastructure:** Create Managed PostgreSQL 16 (pooled + direct URLs) and private S3/R2/Blob storage bucket.
2. **Implement Code Changes (in a feature branch):** Add serverless entrypoint, object storage providers, presigned upload flow, Prisma `globalThis` prod caching, `APP_PUBLIC_URL`, and distributed rate limiting.
3. **Verify Locally & in CI:** Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build`, and `pnpm test` (all 11 suites).
4. **Run Database Migrations:** Execute `DIRECT_URL=... pnpm --filter @sr-learn/api db:migrate:deploy` and seed initial admin/tracks if fresh DB (`pnpm db:seed`).
5. **Deploy Backend (`sr-learn-api`):** Configure env vars in Vercel, deploy, and verify `GET /api/health` returns `{"status":"ok","database":"connected"}`.
6. **Deploy Frontend (`sr-learn-web`):** Point `apps/web/vercel.json` rewrite to the live backend URL, deploy, and smoke-test login, course playback, assignment upload/download, certificate issuance/download, and `/verify/:token`.

---

## 10. Rollback Strategy

- **Application Rollback (Instant):** Use Vercel's **Instant Rollback** in the Vercel Dashboard (`sr-learn-web` and `sr-learn-api`) to promote the previous known-good deployment with zero rebuild time.
- **Database Safety:** Never run destructive migrations (`DROP COLUMN`, `TRUNCATE`, `migrate reset`). Follow expand-and-contract migrations so rolling back application code remains schema-compatible with the live PostgreSQL database.
- **Storage Safety:** Object storage keys (`storageKey` in DB) remain immutable; rolled-back deployments continue reading existing objects as long as `StorageProvider` keys/paths are unchanged.

---

## 11. Files Requiring Modification or Creation

| File | Action | Purpose |
| --- | --- | --- |
| `apps/api/api/index.ts` | **Create** | Vercel Serverless Function entrypoint exporting `createApp()` |
| `apps/api/vercel.json` | **Create** | Vercel routing & function timeout/memory config for backend |
| `apps/api/src/config/env.ts` | **Modify** | Add `APP_PUBLIC_URL`, `STORAGE_DRIVER`, object storage & Redis env vars |
| `apps/api/src/config/prisma.ts` | **Modify** | Cache `PrismaClient` on `globalThis` in production |
| `apps/api/prisma/schema.prisma` | **Modify** *(optional)* | Add `directUrl = env("DIRECT_URL")` if using Prisma with pooled `DATABASE_URL` |
| `apps/api/src/services/storage.service.ts` | **Modify** | Add S3/R2/Blob `StorageProvider` + presigned upload/download URL support |
| `apps/api/src/services/certificateStorage.service.ts` | **Modify** | Add S3/R2/Blob `CertificateStorageProvider` |
| `apps/api/src/modules/tasks/tasks.controller.ts` & `tasks.service.ts` | **Modify** | Serve submission downloads via buffer/signed URL instead of local `res.download(filePath)` |
| `apps/api/src/modules/learning/learning.controller.ts` & `assignmentLearning.service.ts` | **Modify** | Presigned upload support (>4.5 MB) & buffer/signed URL downloads |
| `apps/api/src/modules/certificates/certificates.service.ts` | **Modify** | Use `env.APP_PUBLIC_URL` for `getVerificationUrl()` |
| `apps/api/src/middleware/rateLimit.ts` | **Modify** | Use distributed store (Redis/Upstash) in production |
| `apps/web/vercel.json` | **Modify** | Add `/api/(.*)` rewrite proxy before SPA fallback `/(.*)` |
| `apps/web/src/pages/student/StudentAssignmentDetailPage.tsx` *(upload UI)* | **Modify** | Support direct presigned upload flow if files >4.5 MB are required |
