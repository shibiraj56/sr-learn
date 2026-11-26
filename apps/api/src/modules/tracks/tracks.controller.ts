import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { CreateTrackInput, UpdateTrackInput, UpdateTrackStatusInput } from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  createTrack,
  getTrackById,
  listTracks,
  updateTrack,
  updateTrackStatus,
} from './tracks.service.js';

const uuidSchema = z.string().uuid('Invalid track ID');

export async function listTracksHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tracks = await listTracks();
    res.status(200).json({ tracks });
  } catch (error) {
    next(error);
  }
}

export async function createTrackHandler(
  req: Request<unknown, unknown, CreateTrackInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const track = await createTrack(req.body);
    res.status(201).json({ track });
  } catch (error) {
    next(error);
  }
}

export async function getTrackHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid track ID', 'INVALID_ID');
    }

    const result = await getTrackById(parsedId.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateTrackHandler(
  req: Request<{ id: string }, unknown, UpdateTrackInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid track ID', 'INVALID_ID');
    }

    const track = await updateTrack(parsedId.data, req.body);
    res.status(200).json({ track });
  } catch (error) {
    next(error);
  }
}

export async function updateTrackStatusHandler(
  req: Request<{ id: string }, unknown, UpdateTrackStatusInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid track ID', 'INVALID_ID');
    }

    const track = await updateTrackStatus(parsedId.data, req.body.isActive);
    res.status(200).json({ track });
  } catch (error) {
    next(error);
  }
}
