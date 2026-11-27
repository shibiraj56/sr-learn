# SR Learn — Upstash Vercel Environment Variable Compatibility

## Supported Naming Conventions & Priority

`apps/api/src/config/env.ts` (`resolveUpstashRedisConfig`) supports both standard Upstash REST environment variables and Vercel's auto-generated Upstash integration environment variables:

### REST URL Resolution Priority
1. `UPSTASH_REDIS_REST_URL`
2. `UPSTASH_REDIS_REST_KV_REST_API_URL`

### REST Token Resolution Priority
1. `UPSTASH_REDIS_REST_TOKEN`
2. `UPSTASH_REDIS_REST_KV_REST_API_TOKEN`

> Note: `UPSTASH_REDIS_REST_REDIS_URL` (`redis://...` TCP connection string) is intentionally **not** used by `@upstash/redis`, which requires the HTTPS REST endpoint.

## Validation Rules

- **Production (`NODE_ENV=production`)**:
  - Both a resolved REST URL and a non-empty REST token are required (fail-fast at startup).
  - The resolved REST URL must use `https://`.
- **Local Development / Test**:
  - If neither set of Upstash variables is provided, `rateLimit.ts` automatically falls back to `express-rate-limit` in-memory limiting.
  - If only one of URL or token is provided, validation fails fast with a clear configuration error.
  - Secret tokens are never logged.

## Manual Vercel Setup

When connecting the Upstash Redis integration from the Vercel Marketplace to the backend project (`apps/api`), Vercel automatically injects `UPSTASH_REDIS_REST_KV_REST_API_URL` and `UPSTASH_REDIS_REST_KV_REST_API_TOKEN`. No manual variable renaming is required.
