import type { CookieOptions, NextFunction, Request, Response } from 'express';
import type { LoginInput } from '@sr-learn/shared';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/appError.js';
import { getCurrentUser, loginUser } from './auth.service.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getAuthCookieOptions(): CookieOptions {
  const useSecure = env.isProduction || env.COOKIE_SAME_SITE === 'none';
  return {
    httpOnly: true,
    secure: useSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export async function loginHandler(
  req: Request<unknown, unknown, LoginInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password } = req.body;
    const { user, token } = await loginUser(email, password);

    res.cookie(env.COOKIE_NAME, token, {
      ...getAuthCookieOptions(),
      maxAge: ONE_DAY_MS,
    });

    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}

export function logoutHandler(_req: Request, res: Response): void {
  res.clearCookie(env.COOKIE_NAME, getAuthCookieOptions());
  res.status(200).json({ message: 'Logged out successfully' });
}

export async function meHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const user = await getCurrentUser(req.user.id);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}
