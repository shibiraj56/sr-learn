import 'dotenv/config';
import { z } from 'zod';

const optionalTrimmed = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().url('Must be a valid URL').optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    APP_URL: z.string().url('APP_URL must be a valid URL').optional(),
    API_URL: z.string().url('API_URL must be a valid URL').optional(),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DIRECT_URL: z.string().min(1, 'DIRECT_URL cannot be empty').optional(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().min(1).default('1d'),
    COOKIE_NAME: z.string().min(1).default('sr_learn_token'),
    COOKIE_DOMAIN: z.string().trim().min(1).optional(),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    CORS_ORIGINS: optionalTrimmed,
    CORS_ORIGIN: optionalTrimmed,
    STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_BUCKET_NAME: z.string().optional(),
    R2_ENDPOINT: z.string().optional(),
    R2_REGION: z.string().min(1).default('auto'),
    UPSTASH_REDIS_REST_URL: optionalUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalTrimmed,
    UPSTASH_REDIS_REST_KV_REST_API_URL: optionalUrl,
    UPSTASH_REDIS_REST_KV_REST_API_TOKEN: optionalTrimmed,
  })
  .superRefine((data, ctx) => {
    if (data.CORS_ORIGIN !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN is not supported; configure CORS_ORIGINS (plural, comma-separated)',
      });
    }

    if (data.NODE_ENV === 'production' && !data.CORS_ORIGINS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGINS'],
        message: 'CORS_ORIGINS is required in production (e.g. https://learn.srcodelab.space)',
      });
    }

    const rawOrigins = data.CORS_ORIGINS ?? 'http://localhost:5173';
    const origins = rawOrigins
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);

    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGINS'],
        message: 'CORS_ORIGINS must specify at least one allowed origin',
      });
    }

    if (origins.some((o) => o === '*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGINS'],
        message: 'Wildcard "*" is not allowed in CORS_ORIGINS when credentials are enabled',
      });
    }

    for (const origin of origins) {
      if (origin === '*') continue;
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CORS_ORIGINS'],
            message: `Invalid CORS origin protocol: ${origin}`,
          });
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGINS'],
          message: `Invalid CORS origin URL: ${origin}`,
        });
      }
    }

    if (data.STORAGE_PROVIDER === 'r2') {
      if (!data.R2_ACCESS_KEY_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['R2_ACCESS_KEY_ID'],
          message: 'R2_ACCESS_KEY_ID is required when STORAGE_PROVIDER=r2',
        });
      }
      if (!data.R2_SECRET_ACCESS_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['R2_SECRET_ACCESS_KEY'],
          message: 'R2_SECRET_ACCESS_KEY is required when STORAGE_PROVIDER=r2',
        });
      }
      if (!data.R2_BUCKET_NAME) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['R2_BUCKET_NAME'],
          message: 'R2_BUCKET_NAME is required when STORAGE_PROVIDER=r2',
        });
      }
      if (!data.R2_ENDPOINT && !data.R2_ACCOUNT_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['R2_ENDPOINT'],
          message: 'R2_ENDPOINT or R2_ACCOUNT_ID is required when STORAGE_PROVIDER=r2',
        });
      }
    }

    const resolvedRedis = resolveUpstashRedisConfig(data);

    if (Boolean(resolvedRedis.url) !== Boolean(resolvedRedis.token)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['UPSTASH_REDIS_REST_URL'],
        message:
          'Both Upstash Redis REST URL and token must be set together (UPSTASH_REDIS_REST_* or UPSTASH_REDIS_REST_KV_REST_API_*)',
      });
    }

    if (resolvedRedis.url) {
      const protocol = new URL(resolvedRedis.url).protocol;
      if (data.NODE_ENV === 'production' && protocol !== 'https:') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['UPSTASH_REDIS_REST_URL'],
          message: 'Upstash Redis REST URL must use https:// in production',
        });
      } else if (protocol !== 'https:' && protocol !== 'http:') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['UPSTASH_REDIS_REST_URL'],
          message: 'Upstash Redis REST URL must be an HTTP(S) REST endpoint',
        });
      }
    }

    if (data.NODE_ENV === 'production') {
      if (!resolvedRedis.url || !resolvedRedis.token) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['UPSTASH_REDIS_REST_URL'],
          message:
            'Upstash Redis REST credentials (UPSTASH_REDIS_REST_URL/TOKEN or UPSTASH_REDIS_REST_KV_REST_API_URL/TOKEN) are required in production',
        });
      }
      if (!data.DIRECT_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DIRECT_URL'],
          message: 'DIRECT_URL is required in production for Prisma migrations',
        });
      }
    }
  });

export function resolveUpstashRedisConfig(data: {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  UPSTASH_REDIS_REST_KV_REST_API_URL?: string;
  UPSTASH_REDIS_REST_KV_REST_API_TOKEN?: string;
}): { url?: string; token?: string } {
  return {
    url: data.UPSTASH_REDIS_REST_URL || data.UPSTASH_REDIS_REST_KV_REST_API_URL || undefined,
    token: data.UPSTASH_REDIS_REST_TOKEN || data.UPSTASH_REDIS_REST_KV_REST_API_TOKEN || undefined,
  };
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

const upstashRedis = resolveUpstashRedisConfig(parsed.data);

export const env = {
  ...parsed.data,
  CORS_ORIGINS: parsed.data.CORS_ORIGINS ?? 'http://localhost:5173',
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  upstashRedisRestUrl: upstashRedis.url,
  upstashRedisRestToken: upstashRedis.token,
  corsOrigins: (parsed.data.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => new URL(origin).origin),
};
