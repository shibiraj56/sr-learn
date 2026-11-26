import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/appError.js';
import { getAdminDashboardSummary, getStudentDashboardData } from './dashboard.service.js';

export async function adminDashboardHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const summary = await getAdminDashboardSummary();
    res.status(200).json(summary);
  } catch (error) {
    next(error);
  }
}

export async function studentDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const data = await getStudentDashboardData(req.user.id);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}
