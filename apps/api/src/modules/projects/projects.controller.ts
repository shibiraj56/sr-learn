import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  assignProjectSchema,
  createMilestoneSubmissionSchema,
  createProjectMilestoneSchema,
  createProjectReviewSchema,
  createProjectSchema,
  reorderMilestonesSchema,
  updateProjectMilestoneSchema,
  updateProjectSchema,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import * as projectsService from './projects.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(raw: string | string[] | undefined, label = 'ID'): string {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label}`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listProjectsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const projects = await projectsService.listAdminProjects({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      trackId: typeof req.query.trackId === 'string' ? req.query.trackId : undefined,
      courseId: typeof req.query.courseId === 'string' ? req.query.courseId : undefined,
      difficultyLevel:
        typeof req.query.difficultyLevel === 'string' ? req.query.difficultyLevel : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      batchId: typeof req.query.batchId === 'string' ? req.query.batchId : undefined,
    });
    res.status(200).json({ projects });
  } catch (err) {
    next(err);
  }
}

export async function createProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = createProjectSchema.parse(req.body);
    const project = await projectsService.createProject(body);
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function getProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const project = await projectsService.getAdminProjectById(id);
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const body = updateProjectSchema.parse(req.body);
    const project = await projectsService.updateProject(id, body);
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    await projectsService.deleteProject(id);
    res.status(200).json({ message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
}

export async function publishProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const project = await projectsService.publishProject(id);
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function archiveProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const project = await projectsService.archiveProject(id);
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function createMilestoneHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const body = createProjectMilestoneSchema.parse(req.body);
    const milestone = await projectsService.createProjectMilestone(id, body);
    res.status(201).json({ milestone });
  } catch (err) {
    next(err);
  }
}

export async function updateMilestoneHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const milestoneId = parseUuid(req.params.milestoneId, 'milestone ID');
    const body = updateProjectMilestoneSchema.parse(req.body);
    const milestone = await projectsService.updateProjectMilestone(id, milestoneId, body);
    res.status(200).json({ milestone });
  } catch (err) {
    next(err);
  }
}

export async function deleteMilestoneHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const milestoneId = parseUuid(req.params.milestoneId, 'milestone ID');
    await projectsService.deleteProjectMilestone(id, milestoneId);
    res.status(200).json({ message: 'Milestone deleted' });
  } catch (err) {
    next(err);
  }
}

export async function reorderMilestonesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const body = reorderMilestonesSchema.parse(req.body);
    const milestones = await projectsService.reorderProjectMilestones(id, body.milestoneIds);
    res.status(200).json({ milestones });
  } catch (err) {
    next(err);
  }
}

export async function assignProjectHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const body = assignProjectSchema.parse(req.body);
    const assignments = await projectsService.assignProject(id, req.user!.id, body);
    res.status(201).json({ assignments });
  } catch (err) {
    next(err);
  }
}

export async function listProjectAssignmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseUuid(req.params.id, 'project ID');
    const includeHistory = req.query.includeHistory === 'true';
    const assignments = await projectsService.listProjectAssignments(id, { includeHistory });
    res.status(200).json({ assignments });
  } catch (err) {
    next(err);
  }
}

export async function getSubmissionReviewHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const submissionId = parseUuid(req.params.submissionId, 'submission ID');
    const detail = await projectsService.getAdminSubmissionDetail(submissionId);
    res.status(200).json(detail);
  } catch (err) {
    next(err);
  }
}

export async function reviewSubmissionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const submissionId = parseUuid(req.params.submissionId, 'submission ID');
    const body = createProjectReviewSchema.parse(req.body);
    const result = await projectsService.reviewMilestoneSubmission(
      submissionId,
      req.user!.id,
      body,
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export { createMilestoneSubmissionSchema };
