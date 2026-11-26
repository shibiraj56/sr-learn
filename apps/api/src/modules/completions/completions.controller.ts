import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  approveCompletionSchema,
  rejectCompletionSchema,
  updateCompletionRequirementSchema,
  upsertCompletionRequirementSchema,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import * as completionsService from './completions.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(raw: string | string[] | undefined, label = 'ID'): string {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label}`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listCompletionsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const completions = await completionsService.listCompletions({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      batchId: typeof req.query.batchId === 'string' ? req.query.batchId : undefined,
      trackId: typeof req.query.trackId === 'string' ? req.query.trackId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      certificateStatus:
        typeof req.query.certificateStatus === 'string' ? req.query.certificateStatus : undefined,
      completionDate:
        typeof req.query.completionDate === 'string' ? req.query.completionDate : undefined,
    });
    res.status(200).json({ completions });
  } catch (err) {
    next(err);
  }
}

export async function getCompletionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'completion ID');
    const completion = await completionsService.getCompletionById(id);
    res.status(200).json({ completion });
  } catch (err) {
    next(err);
  }
}

export async function recalculateCompletionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseUuid(req.params.id, 'completion ID');
    const completion = await completionsService.recalculateCompletionById(id);
    res.status(200).json({ completion });
  } catch (err) {
    next(err);
  }
}

export async function approveCompletionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'completion ID');
    const body = approveCompletionSchema.parse(req.body ?? {});
    const completion = await completionsService.approveCompletion(id, req.user!.id, body);
    res.status(200).json({ completion });
  } catch (err) {
    next(err);
  }
}

export async function rejectCompletionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'completion ID');
    const body = rejectCompletionSchema.parse(req.body);
    const completion = await completionsService.rejectCompletion(id, req.user!.id, body);
    res.status(200).json({ completion });
  } catch (err) {
    next(err);
  }
}

export async function listRequirementsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const requirements = await completionsService.listCompletionRequirements({
      batchId: typeof req.query.batchId === 'string' ? req.query.batchId : undefined,
      trackId: typeof req.query.trackId === 'string' ? req.query.trackId : undefined,
    });
    res.status(200).json({ requirements });
  } catch (err) {
    next(err);
  }
}

export async function createRequirementHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = upsertCompletionRequirementSchema.parse(req.body);
    const requirement = await completionsService.createCompletionRequirement(body);
    res.status(201).json({ requirement });
  } catch (err) {
    next(err);
  }
}

export async function updateRequirementHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'requirement ID');
    const body = updateCompletionRequirementSchema.parse(req.body);
    const requirement = await completionsService.updateCompletionRequirement(id, body);
    res.status(200).json({ requirement });
  } catch (err) {
    next(err);
  }
}

export async function deleteRequirementHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'requirement ID');
    await completionsService.deleteCompletionRequirement(id);
    res.status(200).json({ message: 'Requirement deleted' });
  } catch (err) {
    next(err);
  }
}
