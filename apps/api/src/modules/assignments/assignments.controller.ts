import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { CreateAssignmentInput, UpdateAssignmentInput } from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  createAssignment,
  getAssignmentById,
  listAssignments,
  updateAssignment,
} from './assignments.service.js';

const uuidSchema = z.string().uuid('Invalid assignment ID');

export async function listAssignmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const currentOnly = req.query.currentOnly === 'true';

    const assignments = await listAssignments({ studentId, trackId, batchId, currentOnly });
    res.status(200).json({ assignments });
  } catch (error) {
    next(error);
  }
}

export async function getAssignmentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }

    const assignment = await getAssignmentById(parsedId.data);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function createAssignmentHandler(
  req: Request<unknown, unknown, CreateAssignmentInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const assignment = await createAssignment(req.body, req.user.id);
    res.status(201).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function updateAssignmentHandler(
  req: Request<{ id: string }, unknown, UpdateAssignmentInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }

    const assignment = await updateAssignment(parsedId.data, req.body, req.user.id);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}
