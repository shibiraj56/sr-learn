import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    message: 'Requested endpoint not found',
    code: 'NOT_FOUND',
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      message: err.message,
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        message: 'A record with this value already exists',
        code: 'CONFLICT',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        message: 'Record not found',
        code: 'NOT_FOUND',
      });
      return;
    }
  }

  if (!env.isProduction) {
    console.error('Unhandled error:', err);
  } else {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'UNHANDLED_ERROR',
        timestamp: new Date().toISOString(),
        message: err instanceof Error ? err.message : 'Unknown error',
      }),
    );
  }

  res.status(500).json({
    message: 'An unexpected error occurred',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
