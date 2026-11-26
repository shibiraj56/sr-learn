import type { AuthUser } from '@sr-learn/shared';
import type { User } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { signAuthToken } from '../../utils/jwt.js';
import { verifyPassword } from '../../utils/password.js';

function toAuthUser(user: Omit<User, 'passwordHash'>): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function loginUser(
  email: string,
  password: string,
): Promise<{ user: AuthUser; token: string }> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!user) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError(
      403,
      'Your account is currently inactive. Please contact an administrator.',
      'ACCOUNT_INACTIVE',
    );
  }

  const token = signAuthToken({
    sub: user.id,
    role: user.role,
    email: user.email,
  });

  const { passwordHash: _removed, ...safeUser } = user;
  return {
    user: toAuthUser(safeUser),
    token,
  };
}

export async function getCurrentUser(userId: string): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  return toAuthUser(user);
}
