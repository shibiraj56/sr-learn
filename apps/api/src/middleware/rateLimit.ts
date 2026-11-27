import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export interface DistributedLimiter {
  limit(identifier: string): Promise<{
    success: boolean;
    limit: number;
    remaining: number;
    reset: number;
  }>;
}

type LimiterFactory = (params: {
  name: string;
  limit: number;
  windowSeconds: number;
  redis: Redis;
}) => DistributedLimiter;

let customRedisClient: Redis | null | undefined;
let customLimiterFactory: LimiterFactory | null = null;
let cachedEnvRedis: Redis | null = null;

export function createRedisClientFromConfig(url?: string, token?: string): Redis | null {
  if (!url || !token) {
    return null;
  }
  return new Redis({ url, token });
}

function getRedisClient(): Redis | null {
  if (customRedisClient !== undefined) {
    return customRedisClient;
  }
  if (env.upstashRedisRestUrl && env.upstashRedisRestToken) {
    if (!cachedEnvRedis) {
      cachedEnvRedis = createRedisClientFromConfig(
        env.upstashRedisRestUrl,
        env.upstashRedisRestToken,
      );
    }
    return cachedEnvRedis;
  }
  return null;
}

export function setRateLimiterForTests(options?: {
  redis?: Redis | null;
  factory?: LimiterFactory | null;
}): void {
  if (!options) {
    customRedisClient = undefined;
    customLimiterFactory = null;
    return;
  }
  customRedisClient = options.redis;
  customLimiterFactory = options.factory ?? null;
}

interface CreateRateLimiterOptions {
  name: string;
  windowMs: number;
  limit: number;
  message: string;
  keyGenerator: (req: Request) => string;
}

export function createDistributedRateLimiter(options: CreateRateLimiterOptions) {
  const windowSeconds = Math.max(1, Math.ceil(options.windowMs / 1000));

  const memoryLimiter = rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: options.keyGenerator,
    message: {
      message: options.message,
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });

  let cachedLimiter: DistributedLimiter | null = null;
  let cachedRedisRef: Redis | null = null;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const redis = getRedisClient();

    if (!redis) {
      memoryLimiter(req, res, next);
      return;
    }

    if (!cachedLimiter || cachedRedisRef !== redis) {
      cachedRedisRef = redis;
      if (customLimiterFactory) {
        cachedLimiter = customLimiterFactory({
          name: options.name,
          limit: options.limit,
          windowSeconds,
          redis,
        });
      } else {
        cachedLimiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(options.limit, `${windowSeconds} s`),
          analytics: false,
          prefix: `sr-learn:rl:${options.name}`,
        });
      }
    }

    const key = options.keyGenerator(req);

    try {
      const result = await cachedLimiter.limit(key);
      res.setHeader('RateLimit-Limit', String(result.limit));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, result.remaining)));
      res.setHeader('RateLimit-Reset', String(Math.ceil(result.reset / 1000)));

      if (!result.success) {
        res.status(429).json({
          message: options.message,
          code: 'RATE_LIMIT_EXCEEDED',
        });
        return;
      }

      next();
    } catch (error) {
      // Fail open on transient Redis errors so legitimate users are not locked out,
      // while logging a sanitized error event without exposing Redis credentials.
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'RATE_LIMIT_REDIS_ERROR',
          limiter: options.name,
          message: error instanceof Error ? error.message : 'Redis rate limit check failed',
          timestamp: new Date().toISOString(),
        }),
      );
      next();
    }
  };
}

function getClientIp(req: Request): string {
  return req.ip || 'unknown';
}

export const authRateLimiter = createDistributedRateLimiter({
  name: 'auth',
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  message: 'Too many authentication attempts. Please try again later.',
  keyGenerator(req) {
    const rawEmail =
      req.body && typeof req.body === 'object' && 'email' in req.body
        ? String((req.body as { email?: unknown }).email ?? '')
            .trim()
            .toLowerCase()
        : '';
    return rawEmail ? `ip:${getClientIp(req)}:email:${rawEmail}` : `ip:${getClientIp(req)}`;
  },
});

export const publicVerifyLimiter = createDistributedRateLimiter({
  name: 'public-verify',
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 500 : 60,
  message: 'Too many verification requests. Please try again later.',
  keyGenerator(req) {
    return `ip:${getClientIp(req)}`;
  },
});

export const sensitiveActionLimiter = createDistributedRateLimiter({
  name: 'sensitive-action',
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 60,
  message: 'Too many requests. Please slow down and try again.',
  keyGenerator(req) {
    return req.user?.id ? `user:${req.user.id}` : `ip:${getClientIp(req)}`;
  },
});
