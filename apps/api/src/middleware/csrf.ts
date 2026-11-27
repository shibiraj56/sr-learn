import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractOrigin(rawHeader: string): string | null {
  try {
    return new URL(rawHeader).origin;
  } catch {
    return null;
  }
}

/**
 * Validates Origin/Referer headers on state-changing requests to prevent CSRF.
 * - If an Origin or Referer header is present, it must match an explicit allowed origin
 *   in CORS_ORIGINS (or the request's own host origin).
 * - Requests from untrusted origins are rejected with 403 CSRF_ORIGIN_INVALID.
 */
export function csrfOriginProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  const candidateOrigin = originHeader
    ? extractOrigin(originHeader)
    : refererHeader
      ? extractOrigin(refererHeader)
      : null;

  // Non-browser clients (curl, supertest) may omit Origin/Referer; browsers always send Origin
  // on cross-origin state-changing requests.
  if (!originHeader && !refererHeader) {
    next();
    return;
  }

  if (!candidateOrigin) {
    next(new AppError(403, 'CSRF validation failed: invalid origin header', 'CSRF_ORIGIN_INVALID'));
    return;
  }

  const host = req.get('host');
  const selfOrigin = host ? `${req.protocol}://${host}` : null;
  const isAllowed =
    env.corsOrigins.includes(candidateOrigin) ||
    (selfOrigin !== null && candidateOrigin === selfOrigin);

  if (!isAllowed) {
    next(new AppError(403, 'CSRF validation failed: untrusted origin', 'CSRF_ORIGIN_INVALID'));
    return;
  }

  next();
}
