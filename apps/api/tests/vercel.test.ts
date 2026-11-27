import request from 'supertest';
import { describe, expect, it } from 'vitest';
import handler from '../api/index.js';
import { prisma } from '../src/config/prisma.js';

describe('Vercel Serverless Entrypoint (apps/api/api/index.ts)', () => {
  it('exports a callable Express request handler without binding a listening port', () => {
    expect(typeof handler).toBe('function');
  });

  it('handles GET /api/health through the serverless entrypoint', async () => {
    const response = await request(handler).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'sr-learn-api',
      database: 'connected',
    });
  });

  it('preserves 404 NOT_FOUND JSON contract for unknown /api routes', async () => {
    const response = await request(handler).get('/api/non-existent-vercel-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: 'Requested endpoint not found',
      code: 'NOT_FOUND',
    });
  });

  it('enforces authentication on protected routes through the serverless entrypoint', async () => {
    const response = await request(handler).get('/api/auth/me');

    expect(response.status).toBe(401);
  });

  it('caches the PrismaClient singleton on globalThis for warm serverless reuse', () => {
    const globalForPrisma = globalThis as unknown as { prisma?: typeof prisma };
    expect(globalForPrisma.prisma).toBe(prisma);
  });
});
