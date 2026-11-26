# SR Learn — Production Deployment Guide

**Important:** No external hosting, domain registration, or live deployment has been executed without explicit approval. This guide documents the verified build and deployment procedure.

---

## 1. Frontend Deployment (Vercel)

1. Connect the GitHub repository to Vercel with Root Directory `apps/web`.
2. Build command: `cd ../.. && pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/web build`
3. Output directory: `dist`
4. Environment Variable:
   - `VITE_API_BASE_URL=https://api.<your-domain>/api`
5. SPA Fallback: Handled automatically via `apps/web/vercel.json`.

## 2. Backend Deployment (Linux VPS — Ubuntu 24.04 + Node 22 + PM2 + Nginx)

1. Provision a Linux VPS with PostgreSQL 16 (private localhost or managed VPC DB).
2. Clone repo, install dependencies (`pnpm install --frozen-lockfile`), and create `apps/api/.env` with production secrets (`NODE_ENV=production`, 64-char `JWT_SECRET`, `CORS_ORIGINS=https://learn.<your-domain>`).
3. Run database migrations & build:
   ```bash
   pnpm db:generate
   pnpm --filter @sr-learn/api db:migrate:deploy
   pnpm --filter @sr-learn/shared build
   pnpm --filter @sr-learn/api build
   ```
4. Start with PM2 (auto-restart on crash/reboot):
   ```bash
   pm2 start apps/api/dist/server.js --name sr-learn-api
   pm2 save
   ```
5. Configure Nginx reverse proxy for `api.<your-domain>` -> `http://127.0.0.1:4000` with Let's Encrypt TLS (`certbot --nginx`) and `client_max_body_size 15m`.
6. Firewall (`ufw`): Allow only SSH (`22`), HTTP (`80`), and HTTPS (`443`). Block port `5432` and `4000` from public access.

## 3. CI/CD & Rollback

- GitHub Actions workflow `.github/workflows/ci.yml` validates lint, format, typecheck, build, and tests on every push/PR, and gates `staging`/`production` deployment on manual `workflow_dispatch` approval.
- **Rollback:** Check out the previous release tag, rebuild (`pnpm build`), and restart `pm2 restart sr-learn-api`. Restore pre-migration `pg_dump` if a schema rollback is required.
