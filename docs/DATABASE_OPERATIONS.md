# SR Learn — Database Operations & Backup Guide

**Database:** PostgreSQL 16  
**ORM:** Prisma (`apps/api/prisma/schema.prisma`)

---

## 1. Production Hosting & Connection Strategy

- Run PostgreSQL 16 on a dedicated managed instance or private Docker volume bound to `127.0.0.1` / private VPC.
- Require TLS (`?sslmode=require`) for remote database connections and configure Prisma connection pooling via `?connection_limit=20&pool_timeout=15`.

## 2. Safe Migration Deployment Procedure

**Never run `prisma migrate reset` or `prisma db push --force-reset` in staging or production.**

```bash
# 1. Take a pre-migration backup
pg_dump -U srlearn -d srlearn_prod -F c -f srlearn_pre_migrate_$(date +%F).dump

# 2. Apply committed migrations safely
pnpm --filter @sr-learn/api db:migrate:deploy

# 3. Verify health endpoint
curl -f https://api.<domain>/api/health
```

## 3. Automated Backups & Retention Policy

- **Daily automated backups** at 02:00 IST via `pg_dump -F c` compressed custom format, shipped off-host to encrypted object storage.
- **Retention:**
  - Daily backups: 14 days
  - Weekly backups: 8 weeks
  - Monthly backups: 12 months

## 4. Database Restoration Procedure

```bash
createdb -U srlearn srlearn_restore_verify
pg_restore -U srlearn -d srlearn_restore_verify --clean --if-exists srlearn_backup.dump
psql -U srlearn -d srlearn_restore_verify -c "SELECT count(*) FROM users;"
```

## 5. Restoration Verification Result (2026-11-26)

- Executed `pg_dump` on `srlearn_db` inside `sr-learn-postgres`.
- Created isolated test database `srlearn_restore_test`, restored the dump, and verified `users_count = 3`.
- Dropped `srlearn_restore_test` afterward; production/development `srlearn_db` remained completely untouched.
