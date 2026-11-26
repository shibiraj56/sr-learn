import type { NextFunction, Request, Response } from 'express';
import { InternshipStatus } from '@prisma/client';
import { z } from 'zod';
import type { CreateBatchInput, UpdateBatchInput } from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import { createBatch, getBatchById, listBatches, updateBatch } from './batches.service.js';

const uuidSchema = z.string().uuid('Invalid batch ID');

export async function listBatchesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(InternshipStatus).includes(rawStatus as InternshipStatus)
        ? (rawStatus as InternshipStatus)
        : undefined;

    const batches = await listBatches({ trackId, status });
    res.status(200).json({ batches });
  } catch (error) {
    next(error);
  }
}

export async function createBatchHandler(
  req: Request<unknown, unknown, CreateBatchInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const batch = await createBatch(req.body);
    res.status(201).json({ batch });
  } catch (error) {
    next(error);
  }
}

export async function getBatchHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid batch ID', 'INVALID_ID');
    }

    const result = await getBatchById(parsedId.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateBatchHandler(
  req: Request<{ id: string }, unknown, UpdateBatchInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid batch ID', 'INVALID_ID');
    }

    const batch = await updateBatch(parsedId.data, req.body);
    res.status(200).json({ batch });
  } catch (error) {
    next(error);
  }
}
