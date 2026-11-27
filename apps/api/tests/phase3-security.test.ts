import type { Redis } from '@upstash/redis';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env, envSchema, resolveUpstashRedisConfig } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import {
  createRedisClientFromConfig,
  setRateLimiterForTests,
} from '../src/middleware/rateLimit.js';
import { getAuthCookieOptions } from '../src/modules/auth/auth.controller.js';

describe('SR Learn Phase 3 — Production Security & Serverless Optimisation', () => {
  afterEach(() => {
    setRateLimiterForTests(undefined);
  });

  it('configures secure HTTP-only cookies without unnecessary domain attribute', () => {
    const opts = getAuthCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe(env.COOKIE_SAME_SITE);
    expect(opts.path).toBe('/');
    expect(opts.domain).toBeUndefined();
  });

  it('validates credentialed CORS for explicit allowed origins and rejects untrusted origins', async () => {
    const app = createApp();
    const allowedOrigin = env.corsOrigins[0]!;

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', allowedOrigin);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const deniedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.code).toBe('CORS_ORIGIN_DENIED');
  });

  it('handles OPTIONS preflight and credentialed POST /api/auth/login CORS headers', async () => {
    const allowedOrigin = 'https://learn.srcodelab.space';
    const prevCors = [...env.corsOrigins];
    env.corsOrigins.push(allowedOrigin);

    try {
      const app = createApp();

      // 1. OPTIONS /api/auth/login from allowed production origin
      const preflightRes = await request(app)
        .options('/api/auth/login')
        .set('Origin', allowedOrigin)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type');

      expect(preflightRes.status).toBe(204);
      expect(preflightRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
      expect(preflightRes.headers['access-control-allow-credentials']).toBe('true');
      expect(preflightRes.headers['access-control-allow-methods']).toContain('POST');
      expect(preflightRes.headers['access-control-allow-headers']).toContain('Content-Type');

      // 2. Credentialed POST /api/auth/login from allowed production origin reaches auth route
      const loginCorsRes = await request(app)
        .post('/api/auth/login')
        .set('Origin', allowedOrigin)
        .send({ email: 'nonexistent@srcodelab.space', password: 'WrongPassword123!' });

      expect(loginCorsRes.status).toBe(401);
      expect(loginCorsRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
      expect(loginCorsRes.headers['access-control-allow-credentials']).toBe('true');

      // 3. Unapproved origin is rejected on both OPTIONS preflight and POST /api/auth/login
      const badPreflight = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'https://untrusted.example.com')
        .set('Access-Control-Request-Method', 'POST');
      expect(badPreflight.status).toBe(403);
      expect(badPreflight.body.code).toBe('CORS_ORIGIN_DENIED');

      const badPost = await request(app)
        .post('/api/auth/login')
        .set('Origin', 'https://untrusted.example.com')
        .send({ email: 'info@srcodelab.space', password: 'Sr@123' });
      expect(badPost.status).toBe(403);
      expect(badPost.body.code).toBe('CORS_ORIGIN_DENIED');
    } finally {
      env.corsOrigins.length = 0;
      env.corsOrigins.push(...prevCors);
    }
  });

  it('blocks state-changing requests from untrusted Origin or Referer headers (CSRF protection)', async () => {
    const app = createApp();

    const badOriginRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://attacker.example.com');
    expect(badOriginRes.status).toBe(403);
    expect(badOriginRes.body.code).toBe('CORS_ORIGIN_DENIED');

    const badRefererRes = await request(app)
      .post('/api/auth/logout')
      .set('Referer', 'https://attacker.example.com/phish.html');
    expect(badRefererRes.status).toBe(403);
    expect(badRefererRes.body.code).toBe('CSRF_ORIGIN_INVALID');

    const allowedOrigin = env.corsOrigins[0]!;
    const okRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', allowedOrigin);
    expect(okRes.status).toBe(200);
  });

  it('configures Express trust proxy safely for Vercel (1 hop, not arbitrary true)', () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const vercelApp = createApp();
      expect(vercelApp.get('trust proxy')).toBe(1);
    } finally {
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
    }
  });

  it('reuses the global PrismaClient singleton across imports', () => {
    const globalForPrisma = globalThis as unknown as { prisma?: typeof prisma };
    expect(globalForPrisma.prisma).toBe(prisma);
  });

  it('enforces distributed Redis rate limiting with per-account key isolation and fails open on Redis errors', async () => {
    const hits = new Map<string, number>();
    let shouldThrow = false;

    setRateLimiterForTests({
      redis: {} as Redis,
      factory: () => ({
        async limit(identifier: string) {
          if (shouldThrow) {
            throw new Error('Upstash Redis connection timeout');
          }
          const count = (hits.get(identifier) ?? 0) + 1;
          hits.set(identifier, count);
          return {
            success: count <= 2,
            limit: 2,
            remaining: Math.max(0, 2 - count),
            reset: Date.now() + 60_000,
          };
        },
      }),
    });

    const app = createApp();

    // User A hits limit after 2 attempts
    const a1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user-a@srcodelab.space', password: 'wrong' });
    const a2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user-a@srcodelab.space', password: 'wrong' });
    const a3 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user-a@srcodelab.space', password: 'wrong' });

    expect(a1.status).toBe(401);
    expect(a2.status).toBe(401);
    expect(a3.status).toBe(429);
    expect(a3.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(a3.headers['ratelimit-limit']).toBe('2');

    // User B is unaffected by User A's rate limit
    const b1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user-b@srcodelab.space', password: 'wrong' });
    expect(b1.status).toBe(401);

    // Redis outage fails open safely instead of returning 500
    shouldThrow = true;
    const outageRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user-a@srcodelab.space', password: 'wrong' });
    expect(outageRes.status).toBe(401);
  });

  it('rejects wildcard CORS and missing production env variables in envSchema', () => {
    const wildcardResult = envSchema.safeParse({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: '*',
    });
    expect(wildcardResult.success).toBe(false);

    const singularCorsVar = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGIN: 'https://learn.srcodelab.space',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token123',
    });
    expect(singularCorsVar.success).toBe(false);

    const missingCorsInProd = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token123',
    });
    expect(missingCorsInProd.success).toBe(false);

    const missingProdVars = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: 'https://learn.srcodelab.space',
    });
    expect(missingProdVars.success).toBe(false);

    const validProdVars = envSchema.safeParse({
      NODE_ENV: 'production',
      APP_URL: 'https://learn.srcodelab.space',
      API_URL: 'https://api-learn.srcodelab.space',
      DATABASE_URL: 'postgresql://user:pass@pooler.example.com:6543/db?pgbouncer=true',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: 'https://learn.srcodelab.space',
      STORAGE_PROVIDER: 'r2',
      R2_ACCOUNT_ID: 'account123',
      R2_ACCESS_KEY_ID: 'key123',
      R2_SECRET_ACCESS_KEY: 'secret123',
      R2_BUCKET_NAME: 'sr-learn-storage',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token123',
    });
    expect(validProdVars.success).toBe(true);
  });

  it('supports standard and Vercel-generated Upstash Redis env vars with standard priority', () => {
    // 1. Standard names
    const standardResolved = resolveUpstashRedisConfig({
      UPSTASH_REDIS_REST_URL: 'https://standard.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'standard-token',
    });
    expect(standardResolved).toEqual({
      url: 'https://standard.upstash.io',
      token: 'standard-token',
    });

    // 2. Vercel-generated names
    const vercelResolved = resolveUpstashRedisConfig({
      UPSTASH_REDIS_REST_KV_REST_API_URL: 'https://vercel-kv.upstash.io',
      UPSTASH_REDIS_REST_KV_REST_API_TOKEN: 'vercel-kv-token',
    });
    expect(vercelResolved).toEqual({
      url: 'https://vercel-kv.upstash.io',
      token: 'vercel-kv-token',
    });

    // 3. Standard names take priority when both are provided
    const priorityResolved = resolveUpstashRedisConfig({
      UPSTASH_REDIS_REST_URL: 'https://standard.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'standard-token',
      UPSTASH_REDIS_REST_KV_REST_API_URL: 'https://vercel-kv.upstash.io',
      UPSTASH_REDIS_REST_KV_REST_API_TOKEN: 'vercel-kv-token',
    });
    expect(priorityResolved).toEqual({
      url: 'https://standard.upstash.io',
      token: 'standard-token',
    });

    // 4. Production schema accepts Vercel-generated names
    const vercelProdValid = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@pooler.example.com:6543/db?pgbouncer=true',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: 'https://learn.srcodelab.space',
      UPSTASH_REDIS_REST_KV_REST_API_URL: 'https://vercel-kv.upstash.io',
      UPSTASH_REDIS_REST_KV_REST_API_TOKEN: 'vercel-kv-token',
    });
    expect(vercelProdValid.success).toBe(true);

    // 5. Rejects non-HTTPS REST URL in production and missing token
    const httpInProd = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@pooler.example.com:6543/db?pgbouncer=true',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: 'https://learn.srcodelab.space',
      UPSTASH_REDIS_REST_KV_REST_API_URL: 'http://insecure.upstash.io',
      UPSTASH_REDIS_REST_KV_REST_API_TOKEN: 'vercel-kv-token',
    });
    expect(httpInProd.success).toBe(false);

    const missingTokenInProd = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@pooler.example.com:6543/db?pgbouncer=true',
      DIRECT_URL: 'postgresql://user:pass@direct.example.com:5432/db?sslmode=require',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars',
      CORS_ORIGINS: 'https://learn.srcodelab.space',
      UPSTASH_REDIS_REST_KV_REST_API_URL: 'https://vercel-kv.upstash.io',
    });
    expect(missingTokenInProd.success).toBe(false);

    // 6. Redis client initialization with resolved credentials & local fallback (null)
    const client = createRedisClientFromConfig(vercelResolved.url, vercelResolved.token);
    expect(client).not.toBeNull();
    expect(createRedisClientFromConfig(undefined, undefined)).toBeNull();
  });
});
