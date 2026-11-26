# SR Learn — Production Architecture

**Organization:** SR CODE LABS  
**Project:** SR Learn LMS  
**Architecture:** pnpm Monorepo (`apps/web`, `apps/api`, `packages/shared`)

---

## 1. Environment Separation

| Environment     | Frontend                                                       | Backend API                                           | Database                                | Storage                                             |
| --------------- | -------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------- | --------------------------------------------------- |
| **Development** | Vite dev server (`localhost:5173`)                             | Express + `tsx watch` (`localhost:4000`)              | Docker PostgreSQL 16 (`localhost:5434`) | Local disk (`apps/api/storage/`)                    |
| **Staging**     | Vercel Preview / Staging domain (`https://staging.srlearn...`) | VPS / Docker container (`https://staging-api...`)     | Managed PostgreSQL 16 (staging DB)      | Persistent VPS volume (`/var/lib/sr-learn/storage`) |
| **Production**  | Vercel Production (`https://learn.srcodelabs.com`)             | VPS / Docker container (`https://api.srcodelabs.com`) | Managed PostgreSQL 16 (production DB)   | Persistent VPS volume or S3-compatible bucket       |

## 2. Recommended Hosting Architecture

1. **Frontend (`apps/web`) — Vercel**
   - Static Vite production bundle (`pnpm --filter @sr-learn/web build`) served via CDN.
   - SPA routing fallback configured in `apps/web/vercel.json`.
   - `VITE_API_BASE_URL` points to `https://api.<domain>/api`. No secrets are ever placed in `VITE_*` variables.
2. **Backend (`apps/api`) — Linux VPS (Ubuntu 24.04 + Docker / PM2 + Nginx)**
   - Why VPS over serverless for backend: SR Learn stores private assignment uploads and generated certificate PDFs, uses stateful rate limiting, and runs long-lived Express processes with graceful shutdown. Vercel serverless does not provide persistent local disk storage.
   - Nginx terminates TLS (Let's Encrypt) and proxies `/api/*` to `127.0.0.1:4000` with `trust proxy` enabled in Express.
3. **Database — PostgreSQL 16**
   - Restricted to private VPC/localhost access (never exposed publicly without SSL and firewall allowlisting).

## 3. Production Environment Variables

### Backend (`apps/api`)

- `NODE_ENV=production`
- `PORT=4000`
- `DATABASE_URL=postgresql://<user>:<strong-password>@<host>:5432/srlearn_prod?sslmode=require`
- `JWT_SECRET=<64-char-cryptographically-random-secret>` (separate per environment)
- `JWT_EXPIRES_IN=1d`
- `COOKIE_NAME=sr_learn_token`
- `CORS_ORIGINS=https://learn.srcodelabs.com`

### Frontend (`apps/web`)

- `VITE_API_BASE_URL=https://api.srcodelabs.com/api`

## 4. Build & Routing Verification

- Shared types and Zod schemas are compiled first (`packages/shared` -> `dist/`).
- Backend compiles TypeScript to `apps/api/dist/server.js`.
- Frontend compiles via `tsc -b && vite build` to `apps/web/dist/`.
- Authentication uses HTTP-only cookies (`httpOnly: true`, `sameSite: 'lax'`, `secure: true` in production) with `withCredentials: true` in Axios.
