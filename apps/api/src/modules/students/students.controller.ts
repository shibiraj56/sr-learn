import type { NextFunction, Request, Response } from 'express';
import { InternshipStatus } from '@prisma/client';
import { z } from 'zod';
import type {
  CreateStudentInput,
  UpdateStudentInput,
  UpdateStudentStatusInput,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  createStudent,
  getStudentById,
  listStudents,
  updateStudent,
  updateStudentStatus,
} from './students.service.js';

const uuidSchema = z.string().uuid('Invalid student ID');

export async function listStudentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status =
      req.query.status === 'active' || req.query.status === 'inactive'
        ? req.query.status
        : undefined;
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const rawInternshipStatus =
      typeof req.query.internshipStatus === 'string' ? req.query.internshipStatus : undefined;
    const internshipStatus =
      rawInternshipStatus &&
      Object.values(InternshipStatus).includes(rawInternshipStatus as InternshipStatus)
        ? (rawInternshipStatus as InternshipStatus)
        : undefined;

    const result = await listStudents({ search, status, trackId, internshipStatus });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getStudentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }

    const student = await getStudentById(parsedId.data);
    res.status(200).json({ student });
  } catch (error) {
    next(error);
  }
}

export async function createStudentHandler(
  req: Request<unknown, unknown, CreateStudentInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const student = await createStudent(req.body, req.user.id);
    res.status(201).json({ student });
  } catch (error) {
    next(error);
  }
}

export async function updateStudentHandler(
  req: Request<{ id: string }, unknown, UpdateStudentInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }

    const student = await updateStudent(parsedId.data, req.body, req.user.id);
    res.status(200).json({ student });
  } catch (error) {
    next(error);
  }
}

export async function updateStudentStatusHandler(
  req: Request<{ id: string }, unknown, UpdateStudentStatusInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }

    const student = await updateStudentStatus(parsedId.data, req.body.isActive);
    res.status(200).json({ student });
  } catch (error) {
    next(error);
  }
}
