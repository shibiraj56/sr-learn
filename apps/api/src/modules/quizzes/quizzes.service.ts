import { Prisma, QuizStatus } from '@prisma/client';
import type {
  AdminQuestionDTO,
  AdminQuizDTO,
  CreateQuestionInput,
  CreateQuizInput,
  UpdateQuestionInput,
  UpdateQuizInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { serializeAdminQuestion, serializeAdminQuiz } from './quizzes.serializers.js';

const quizSummaryInclude = {
  course: {
    select: {
      id: true,
      title: true,
      trackId: true,
      track: {
        select: { id: true, name: true },
      },
    },
  },
  module: {
    select: { id: true, title: true, weekNumber: true },
  },
  lesson: {
    select: { id: true, title: true },
  },
  _count: {
    select: { questions: true, attempts: true },
  },
  attempts: {
    where: { status: 'SUBMITTED' as const },
    select: { percentage: true, status: true },
  },
} satisfies Prisma.QuizInclude;

async function validateQuizAssociations(
  courseId: string,
  moduleId?: string | null,
  lessonId?: string | null,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });
  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  if (moduleId) {
    const mod = await prisma.courseModule.findFirst({
      where: { id: moduleId, courseId },
      select: { id: true },
    });
    if (!mod) {
      throw new AppError(
        400,
        'Selected module does not belong to the selected course',
        'MODULE_COURSE_MISMATCH',
      );
    }
  }

  if (lessonId) {
    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        module: {
          courseId,
          ...(moduleId ? { id: moduleId } : {}),
        },
      },
      select: { id: true },
    });
    if (!lesson) {
      throw new AppError(
        400,
        'Selected lesson does not belong to the selected course/module',
        'LESSON_COURSE_MISMATCH',
      );
    }
  }
}

async function recalculateQuizTotalMarks(tx: Prisma.TransactionClient, quizId: string) {
  const agg = await tx.question.aggregate({
    where: { quizId },
    _sum: { marks: true },
  });
  const totalMarks = agg._sum.marks ?? 0;
  await tx.quiz.update({
    where: { id: quizId },
    data: { totalMarks },
  });
}

export async function listQuizzes(filters: {
  search?: string;
  courseId?: string;
  trackId?: string;
  moduleId?: string;
  status?: QuizStatus;
}): Promise<AdminQuizDTO[]> {
  const where: Prisma.QuizWhereInput = {};
  if (filters.courseId) where.courseId = filters.courseId;
  if (filters.moduleId) where.moduleId = filters.moduleId;
  if (filters.status) where.status = filters.status;
  if (filters.trackId) {
    where.course = { trackId: filters.trackId };
  }
  if (filters.search?.trim()) {
    where.title = { contains: filters.search.trim(), mode: 'insensitive' };
  }

  const quizzes = await prisma.quiz.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: quizSummaryInclude,
  });

  return quizzes.map((q) => serializeAdminQuiz(q));
}

export async function createQuiz(input: CreateQuizInput): Promise<AdminQuizDTO> {
  await validateQuizAssociations(input.courseId, input.moduleId, input.lessonId);

  const created = await prisma.quiz.create({
    data: {
      courseId: input.courseId,
      moduleId: input.moduleId ?? null,
      lessonId: input.lessonId ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      instructions: input.instructions?.trim() ?? '',
      durationMinutes: input.durationMinutes,
      totalMarks: 0,
      passingMarks: input.passingMarks,
      maxAttempts: input.maxAttempts,
      shuffleQuestions: input.shuffleQuestions ?? false,
      shuffleOptions: input.shuffleOptions ?? false,
      showResultsImmediately: input.showResultsImmediately ?? true,
      allowReview: input.allowReview ?? true,
      status: QuizStatus.DRAFT,
    },
    include: quizSummaryInclude,
  });

  return serializeAdminQuiz(created);
}

export async function getQuizById(quizId: string): Promise<AdminQuizDTO> {
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      ...quizSummaryInclude,
      questions: {
        orderBy: { order: 'asc' },
        include: {
          options: { orderBy: { order: 'asc' } },
        },
      },
    },
  });

  if (!quiz) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  return serializeAdminQuiz(quiz);
}

export async function updateQuiz(quizId: string, input: UpdateQuizInput): Promise<AdminQuizDTO> {
  const existing = await prisma.quiz.findUnique({
    where: { id: quizId },
  });
  if (!existing) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  const nextCourseId = input.courseId ?? existing.courseId;
  const nextModuleId = input.moduleId !== undefined ? input.moduleId : existing.moduleId;
  const nextLessonId = input.lessonId !== undefined ? input.lessonId : existing.lessonId;

  await validateQuizAssociations(nextCourseId, nextModuleId, nextLessonId);

  if (
    existing.status === QuizStatus.PUBLISHED &&
    input.passingMarks !== undefined &&
    input.passingMarks > existing.totalMarks
  ) {
    throw new AppError(
      400,
      'Passing marks cannot exceed total quiz marks',
      'INVALID_PASSING_MARKS',
    );
  }

  const updated = await prisma.quiz.update({
    where: { id: quizId },
    data: {
      courseId: nextCourseId,
      moduleId: nextModuleId,
      lessonId: nextLessonId,
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.instructions !== undefined ? { instructions: input.instructions.trim() } : {}),
      ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
      ...(input.passingMarks !== undefined ? { passingMarks: input.passingMarks } : {}),
      ...(input.maxAttempts !== undefined ? { maxAttempts: input.maxAttempts } : {}),
      ...(input.shuffleQuestions !== undefined ? { shuffleQuestions: input.shuffleQuestions } : {}),
      ...(input.shuffleOptions !== undefined ? { shuffleOptions: input.shuffleOptions } : {}),
      ...(input.showResultsImmediately !== undefined
        ? { showResultsImmediately: input.showResultsImmediately }
        : {}),
      ...(input.allowReview !== undefined ? { allowReview: input.allowReview } : {}),
    },
    include: quizSummaryInclude,
  });

  return serializeAdminQuiz(updated);
}

export async function deleteQuiz(quizId: string): Promise<void> {
  const existing = await prisma.quiz.findUnique({
    where: { id: quizId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  await prisma.quiz.delete({ where: { id: quizId } });
}

export async function publishQuiz(quizId: string): Promise<AdminQuizDTO> {
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      questions: {
        include: { options: true },
      },
    },
  });

  if (!quiz) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  if (quiz.questions.length === 0) {
    throw new AppError(
      400,
      'Cannot publish a quiz without at least one question',
      'QUIZ_PUBLISH_REQUIREMENT',
    );
  }

  for (const q of quiz.questions) {
    const correctCount = q.options.filter((o) => o.isCorrect).length;
    if (q.options.length < 2 || correctCount === 0) {
      throw new AppError(
        400,
        'Every question must have valid options and at least one correct answer before publishing',
        'QUIZ_PUBLISH_REQUIREMENT',
      );
    }
    if (
      (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'TRUE_FALSE') &&
      correctCount !== 1
    ) {
      throw new AppError(
        400,
        'Single choice and True/False questions must have exactly one correct answer',
        'QUIZ_PUBLISH_REQUIREMENT',
      );
    }
  }

  const totalMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0);
  if (totalMarks <= 0) {
    throw new AppError(400, 'Quiz total marks must be greater than 0', 'QUIZ_PUBLISH_REQUIREMENT');
  }

  if (quiz.passingMarks > totalMarks) {
    throw new AppError(
      400,
      `Passing marks (${quiz.passingMarks}) cannot exceed total marks (${totalMarks})`,
      'INVALID_PASSING_MARKS',
    );
  }

  const updated = await prisma.quiz.update({
    where: { id: quizId },
    data: { status: QuizStatus.PUBLISHED, totalMarks },
    include: quizSummaryInclude,
  });

  return serializeAdminQuiz(updated);
}

export async function archiveQuiz(quizId: string): Promise<AdminQuizDTO> {
  const existing = await prisma.quiz.findUnique({
    where: { id: quizId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  const updated = await prisma.quiz.update({
    where: { id: quizId },
    data: { status: QuizStatus.ARCHIVED },
    include: quizSummaryInclude,
  });

  return serializeAdminQuiz(updated);
}

// --- Questions ---

export async function createQuestion(
  quizId: string,
  input: CreateQuestionInput,
): Promise<AdminQuestionDTO> {
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    select: { id: true },
  });
  if (!quiz) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  const created = await prisma.$transaction(async (tx) => {
    const maxOrder = await tx.question.aggregate({
      where: { quizId },
      _max: { order: true },
    });

    const question = await tx.question.create({
      data: {
        quizId,
        questionText: input.questionText.trim(),
        questionType: input.questionType,
        marks: input.marks,
        explanation: input.explanation ?? null,
        order: (maxOrder._max.order ?? 0) + 1,
        options: {
          create: input.options.map((opt, idx) => ({
            optionText: opt.optionText.trim(),
            isCorrect: opt.isCorrect,
            order: idx + 1,
          })),
        },
      },
      include: {
        options: { orderBy: { order: 'asc' } },
      },
    });

    await recalculateQuizTotalMarks(tx, quizId);
    return question;
  });

  return serializeAdminQuestion(created);
}

export async function updateQuestion(
  quizId: string,
  questionId: string,
  input: UpdateQuestionInput,
): Promise<AdminQuestionDTO> {
  const existing = await prisma.question.findFirst({
    where: { id: questionId, quizId },
    include: { options: true },
  });
  if (!existing) {
    throw new AppError(404, 'Question not found in this quiz', 'QUESTION_NOT_FOUND');
  }

  const nextType = input.questionType ?? existing.questionType;
  if (input.options) {
    const correctCount = input.options.filter((o) => o.isCorrect).length;
    if (nextType === 'SINGLE_CHOICE' && (input.options.length < 2 || correctCount !== 1)) {
      throw new AppError(
        400,
        'Single choice questions must have at least 2 options and exactly 1 correct answer',
        'INVALID_QUESTION_OPTIONS',
      );
    }
    if (nextType === 'MULTIPLE_CHOICE' && (input.options.length < 2 || correctCount < 1)) {
      throw new AppError(
        400,
        'Multiple choice questions must have at least 2 options and at least 1 correct answer',
        'INVALID_QUESTION_OPTIONS',
      );
    }
    if (nextType === 'TRUE_FALSE' && (input.options.length !== 2 || correctCount !== 1)) {
      throw new AppError(
        400,
        'True/False questions must have exactly 2 options and 1 correct answer',
        'INVALID_QUESTION_OPTIONS',
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.options) {
      await tx.questionOption.deleteMany({ where: { questionId } });
    }

    const question = await tx.question.update({
      where: { id: questionId },
      data: {
        ...(input.questionText !== undefined ? { questionText: input.questionText.trim() } : {}),
        ...(input.questionType !== undefined ? { questionType: input.questionType } : {}),
        ...(input.marks !== undefined ? { marks: input.marks } : {}),
        ...(input.explanation !== undefined ? { explanation: input.explanation } : {}),
        ...(input.options
          ? {
              options: {
                create: input.options.map((opt, idx) => ({
                  optionText: opt.optionText.trim(),
                  isCorrect: opt.isCorrect,
                  order: idx + 1,
                })),
              },
            }
          : {}),
      },
      include: {
        options: { orderBy: { order: 'asc' } },
      },
    });

    await recalculateQuizTotalMarks(tx, quizId);
    return question;
  });

  return serializeAdminQuestion(updated);
}

export async function deleteQuestion(quizId: string, questionId: string): Promise<void> {
  const existing = await prisma.question.findFirst({
    where: { id: questionId, quizId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Question not found in this quiz', 'QUESTION_NOT_FOUND');
  }

  await prisma.$transaction(async (tx) => {
    await tx.question.delete({ where: { id: questionId } });
    await recalculateQuizTotalMarks(tx, quizId);
  });
}

export async function reorderQuestions(
  quizId: string,
  orderedIds: string[],
): Promise<AdminQuestionDTO[]> {
  const existingQuestions = await prisma.question.findMany({
    where: { quizId },
    select: { id: true },
  });

  const existingSet = new Set(existingQuestions.map((q) => q.id));
  if (orderedIds.length !== existingSet.size || orderedIds.some((id) => !existingSet.has(id))) {
    throw new AppError(
      400,
      'Ordered IDs must match all questions in the quiz',
      'INVALID_REORDER_IDS',
    );
  }

  await prisma.$transaction(
    orderedIds.map((id, idx) =>
      prisma.question.update({
        where: { id },
        data: { order: idx + 1 },
      }),
    ),
  );

  const questions = await prisma.question.findMany({
    where: { quizId },
    orderBy: { order: 'asc' },
    include: { options: { orderBy: { order: 'asc' } } },
  });

  return questions.map(serializeAdminQuestion);
}
