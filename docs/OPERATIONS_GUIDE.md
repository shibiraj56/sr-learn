# SR Learn — Monitoring & Operations Guide

## 1. Health & Database Monitoring

- **Endpoint:** `GET /api/health`
  - Returns `200 OK` with `{ "status": "ok", "service": "sr-learn-api", "database": "connected", "timestamp": "..." }`.
  - Returns `503 Service Unavailable` with `{ "status": "degraded", "database": "disconnected" }` if PostgreSQL is unreachable.
- Configure external uptime monitoring (e.g., UptimeRobot or Better Stack) to poll `GET https://api.<domain>/api/health` every 60 seconds.

## 2. Structured Logging & Graceful Shutdown

- `apps/api/src/server.ts` emits structured JSON logs for `SERVER_STARTED`, `SERVER_SHUTDOWN_STARTED`, `SERVER_SHUTDOWN_COMPLETE`, `SERVER_SHUTDOWN_FORCED`, and `UNHANDLED_REJECTION`.
- `apps/api/src/middleware/errorHandler.ts` logs structured JSON `UNHANDLED_ERROR` entries in production while returning generic `500 INTERNAL_SERVER_ERROR` responses to clients (no stack-trace leakage).
- On `SIGINT` or `SIGTERM`, the server stops accepting new connections, closes active requests, disconnects Prisma cleanly, and enforces a 10-second shutdown timeout.

## 3. Troubleshooting Quick Reference

- **503 on `/api/health`:** Check PostgreSQL service status and `DATABASE_URL` connectivity.
- **401 on authenticated requests across domains:** Verify `CORS_ORIGINS` matches the exact frontend HTTPS origin and `VITE_API_BASE_URL` uses HTTPS (required for `Secure` cookies).
- **File upload rejected (`400 INVALID_FILE_CONTENT`):** Ensure uploaded file matches its extension's binary signature/MIME type and is under 10 MB.
