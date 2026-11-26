import type { NextFunction, Request, Response } from 'express';
import { QuizStatus } from '@prisma/client';
import { z } from 'zod';
import type {
  CreateQuestionInput,
  CreateQuizInput,
  ReorderIdsInput,
  UpdateQuestionInput,
  UpdateQuizInput,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  archiveQuiz,
  createQuestion,
  createQuiz,
  deleteQuestion,
  deleteQuiz,
  getQuizById,
  listQuizzes,
  publishQuiz,
  reorderQuestions,
  updateQuestion,
  updateQuiz,
} from './quizzes.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(value: string, label: string): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label} ID`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listQuizzesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const moduleId = typeof req.query.moduleId === 'string' ? req.query.moduleId : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(QuizStatus).includes(rawStatus as QuizStatus)
        ? (rawStatus as QuizStatus)
        : undefined;

    const quizzes = await listQuizzes({ search, courseId, trackId, moduleId, status });
    res.status(200).json({ quizzes });
  } catch (error) {
    next(error);
  }
}

export async function createQuizHandler(
  req: Request<unknown, unknown, CreateQuizInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const quiz = await createQuiz(req.body);
    res.status(201).json({ quiz });
  } catch (error) {
    next(error);
  }
}

export async function getQuizHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'quiz');
    const quiz = await getQuizById(id);
    res.status(200).json({ quiz });
  } catch (error) {
    next(error);
  }
}

export async function updateQuizHandler(
  req: Request<{ id: string }, unknown, UpdateQuizInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'quiz');
    const quiz = await updateQuiz(id, req.body);
    res.status(200).json({ quiz });
  } catch (error) {
    next(error);
  }
}

export async function deleteQuizHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'quiz');
    await deleteQuiz(id);
    res.status(200).json({ message: 'Quiz deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function publishQuizHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'quiz');
    const quiz = await publishQuiz(id);
    res.status(200).json({ quiz });
  } catch (error) {
    next(error);
  }
}

export async function archiveQuizHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'quiz');
    const quiz = await archiveQuiz(id);
    res.status(200).json({ quiz });
  } catch (error) {
    next(error);
  }
}

// --- Questions ---

export async function createQuestionHandler(
  req: Request<{ id: string }, unknown, CreateQuestionInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const quizId = parseUuid(req.params.id, 'quiz');
    const question = await createQuestion(quizId, req.body);
    res.status(201).json({ question });
  } catch (error) {
    next(error);
  }
}

export async function updateQuestionHandler(
  req: Request<{ id: string; questionId: string }, unknown, UpdateQuestionInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const quizId = parseUuid(req.params.id, 'quiz');
    const questionId = parseUuid(req.params.questionId, 'question');
    const question = await updateQuestion(quizId, questionId, req.body);
    res.status(200).json({ question });
  } catch (error) {
    next(error);
  }
}

export async function deleteQuestionHandler(
  req: Request<{ id: string; questionId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const quizId = parseUuid(req.params.id, 'quiz');
    const questionId = parseUuid(req.params.questionId, 'question');
    await deleteQuestion(quizId, questionId);
    res.status(200).json({ message: 'Question deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function reorderQuestionsHandler(
  req: Request<{ id: string }, unknown, ReorderIdsInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const quizId = parseUuid(req.params.id, 'quiz');
    const questions = await reorderQuestions(quizId, req.body.orderedIds);
    res.status(200).json({ questions });
  } catch (error) {
    next(error);
  }
}
