import { AttemptStatus, CourseStatus, Prisma, QuizStatus } from '@prisma/client';
import type {
  SaveAttemptAnswersInput,
  StudentAttemptResultDTO,
  StudentQuizAttemptDTO,
  StudentQuizSummaryDTO,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { serializeAdminOption, serializeStudentQuestion } from '../quizzes/quizzes.serializers.js';

async function getStudentTrackId(studentId: string): Promise<string> {
  const assignment = await prisma.studentTrackAssignment.findFirst({
    where: { studentId, isCurrent: true },
    select: { trackId: true },
  });
  if (!assignment) {
    throw new AppError(
      404,
      'No internship track is currently assigned to your account',
      'NO_TRACK_ASSIGNED',
    );
  }
  return assignment.trackId;
}

async function evaluateAttemptInTransaction(
  tx: Prisma.TransactionClient,
  attemptId: string,
  targetStatus: 'SUBMITTED' | 'EXPIRED',
  now: Date,
) {
  const attempt = await tx.quizAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      quiz: {
        include: {
          questions: {
            include: { options: true },
          },
        },
      },
      answers: true,
    },
  });

  const answerByQuestionId = new Map(attempt.answers.map((a) => [a.questionId, a]));

  let obtainedMarks = 0;
  const totalMarks = attempt.quiz.questions.reduce((sum, q) => sum + q.marks, 0);

  for (const question of attempt.quiz.questions) {
    const answer = answerByQuestionId.get(question.id);
    const selected = answer?.selectedOptions ?? [];
    const correctIds = question.options.filter((o) => o.isCorrect).map((o) => o.id);
    const correctSet = new Set(correctIds);

    let isCorrect = false;
    if (question.questionType === 'SINGLE_CHOICE' || question.questionType === 'TRUE_FALSE') {
      isCorrect = selected.length === 1 && correctSet.has(selected[0]!);
    } else if (question.questionType === 'MULTIPLE_CHOICE') {
      const selectedSet = new Set(selected);
      isCorrect =
        selectedSet.size === correctSet.size &&
        Array.from(selectedSet).every((optId) => correctSet.has(optId));
    }

    const awardedMarks = isCorrect ? question.marks : 0;
    obtainedMarks += awardedMarks;

    if (answer) {
      await tx.quizAnswer.update({
        where: { id: answer.id },
        data: { isCorrect, awardedMarks },
      });
    }
  }

  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;
  const passed = obtainedMarks >= attempt.quiz.passingMarks;

  return tx.quizAttempt.update({
    where: { id: attemptId },
    data: {
      status: targetStatus,
      submittedAt: now,
      totalMarks,
      obtainedMarks,
      percentage,
      passed,
    },
  });
}

function buildStudentQuizSummary(quiz: {
  id: string;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  maxAttempts: number;
  showResultsImmediately: boolean;
  allowReview: boolean;
  course: { id: string; title: string };
  module: { id: string; title: string; weekNumber: number | null } | null;
  lesson: { id: string; title: string } | null;
  _count: { questions: number };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: AttemptStatus;
    startedAt: Date;
    expiresAt: Date;
    submittedAt: Date | null;
    totalMarks: number;
    obtainedMarks: number;
    percentage: number;
    passed: boolean;
  }>;
}): StudentQuizSummaryDTO {
  const inProgress = quiz.attempts.find((a) => a.status === AttemptStatus.IN_PROGRESS);
  const attemptsUsed = quiz.attempts.length;

  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    instructions: quiz.instructions,
    durationMinutes: quiz.durationMinutes,
    totalMarks: quiz.totalMarks,
    passingMarks: quiz.passingMarks,
    maxAttempts: quiz.maxAttempts,
    showResultsImmediately: quiz.showResultsImmediately,
    allowReview: quiz.allowReview,
    questionCount: quiz._count.questions,
    course: quiz.course,
    module: quiz.module,
    lesson: quiz.lesson,
    attempts: quiz.attempts.map((a) => ({
      id: a.id,
      attemptNumber: a.attemptNumber,
      status: a.status,
      startedAt: a.startedAt.toISOString(),
      expiresAt: a.expiresAt.toISOString(),
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      totalMarks: a.totalMarks,
      obtainedMarks: a.obtainedMarks,
      percentage: a.percentage,
      passed: a.passed,
    })),
    attemptsUsed,
    inProgressAttemptId: inProgress?.id ?? null,
    canStartNewAttempt: Boolean(inProgress) || attemptsUsed < quiz.maxAttempts,
  };
}

export async function listStudentQuizzes(studentId: string): Promise<StudentQuizSummaryDTO[]> {
  const trackId = await getStudentTrackId(studentId);

  const quizzes = await prisma.quiz.findMany({
    where: {
      status: QuizStatus.PUBLISHED,
      course: {
        trackId,
        status: CourseStatus.PUBLISHED,
      },
      OR: [{ moduleId: null }, { module: { isPublished: true } }],
      AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
    },
    orderBy: { createdAt: 'desc' },
    include: {
      course: { select: { id: true, title: true } },
      module: { select: { id: true, title: true, weekNumber: true } },
      lesson: { select: { id: true, title: true } },
      _count: { select: { questions: true } },
      attempts: {
        where: { studentId },
        orderBy: { attemptNumber: 'desc' },
      },
    },
  });

  return quizzes.map(buildStudentQuizSummary);
}

export async function getStudentQuizDetail(
  studentId: string,
  quizId: string,
): Promise<StudentQuizSummaryDTO> {
  const trackId = await getStudentTrackId(studentId);

  const quiz = await prisma.quiz.findFirst({
    where: {
      id: quizId,
      status: QuizStatus.PUBLISHED,
      course: {
        trackId,
        status: CourseStatus.PUBLISHED,
      },
      OR: [{ moduleId: null }, { module: { isPublished: true } }],
      AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
    },
    include: {
      course: { select: { id: true, title: true } },
      module: { select: { id: true, title: true, weekNumber: true } },
      lesson: { select: { id: true, title: true } },
      _count: { select: { questions: true } },
      attempts: {
        where: { studentId },
        orderBy: { attemptNumber: 'desc' },
      },
    },
  });

  if (!quiz) {
    throw new AppError(404, 'Quiz not found or not accessible', 'QUIZ_NOT_ACCESSIBLE');
  }

  return buildStudentQuizSummary(quiz);
}

export async function startOrResumeQuizAttempt(
  studentId: string,
  quizId: string,
): Promise<StudentQuizAttemptDTO> {
  const trackId = await getStudentTrackId(studentId);
  const now = new Date();

  const attemptId = await prisma.$transaction(
    async (tx) => {
      const quiz = await tx.quiz.findFirst({
        where: {
          id: quizId,
          status: QuizStatus.PUBLISHED,
          course: {
            trackId,
            status: CourseStatus.PUBLISHED,
          },
          OR: [{ moduleId: null }, { module: { isPublished: true } }],
          AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
        },
        include: {
          questions: { select: { id: true, marks: true } },
        },
      });

      if (!quiz) {
        throw new AppError(404, 'Quiz not found or not accessible', 'QUIZ_NOT_ACCESSIBLE');
      }

      const existingAttempts = await tx.quizAttempt.findMany({
        where: { quizId, studentId },
        orderBy: { attemptNumber: 'desc' },
      });

      const activeAttempt = existingAttempts.find((a) => a.status === AttemptStatus.IN_PROGRESS);
      if (activeAttempt) {
        if (activeAttempt.expiresAt.getTime() > now.getTime()) {
          return activeAttempt.id;
        }
        await evaluateAttemptInTransaction(tx, activeAttempt.id, 'EXPIRED', now);
      }

      if (existingAttempts.length >= quiz.maxAttempts) {
        throw new AppError(
          400,
          'Maximum number of attempts reached for this quiz',
          'MAX_ATTEMPTS_REACHED',
        );
      }

      const nextAttemptNumber = (existingAttempts[0]?.attemptNumber ?? 0) + 1;
      const expiresAt = new Date(now.getTime() + quiz.durationMinutes * 60 * 1000);
      const totalMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0);

      const created = await tx.quizAttempt.create({
        data: {
          quizId,
          studentId,
          attemptNumber: nextAttemptNumber,
          status: AttemptStatus.IN_PROGRESS,
          startedAt: now,
          expiresAt,
          totalMarks,
        },
      });

      return created.id;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return getStudentAttempt(studentId, attemptId);
}

export async function getStudentAttempt(
  studentId: string,
  attemptId: string,
): Promise<StudentQuizAttemptDTO> {
  const now = new Date();

  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, studentId },
    include: {
      quiz: {
        include: {
          questions: {
            orderBy: { order: 'asc' },
            include: {
              options: { orderBy: { order: 'asc' } },
            },
          },
        },
      },
      answers: true,
    },
  });

  if (!attempt) {
    throw new AppError(404, 'Quiz attempt not found', 'ATTEMPT_NOT_FOUND');
  }

  let effectiveStatus = attempt.status;
  if (
    effectiveStatus === AttemptStatus.IN_PROGRESS &&
    now.getTime() > attempt.expiresAt.getTime()
  ) {
    const expired = await prisma.$transaction((tx) =>
      evaluateAttemptInTransaction(tx, attempt.id, 'EXPIRED', now),
    );
    effectiveStatus = expired.status;
  }

  const questions = attempt.quiz.questions.map((q) =>
    serializeStudentQuestion(q, attempt.quiz.shuffleOptions),
  );

  if (attempt.quiz.shuffleQuestions && effectiveStatus === AttemptStatus.IN_PROGRESS) {
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = questions[i]!;
      questions[i] = questions[j]!;
      questions[j] = tmp;
    }
  }

  return {
    id: attempt.id,
    quizId: attempt.quizId,
    quizTitle: attempt.quiz.title,
    durationMinutes: attempt.quiz.durationMinutes,
    totalMarks: attempt.totalMarks,
    passingMarks: attempt.quiz.passingMarks,
    attemptNumber: attempt.attemptNumber,
    status: effectiveStatus,
    startedAt: attempt.startedAt.toISOString(),
    expiresAt: attempt.expiresAt.toISOString(),
    serverNow: now.toISOString(),
    questions,
    answers: attempt.answers.map((a) => ({
      questionId: a.questionId,
      selectedOptions: a.selectedOptions,
    })),
  };
}

export async function saveStudentAttemptAnswers(
  studentId: string,
  attemptId: string,
  input: SaveAttemptAnswersInput,
): Promise<{ savedCount: number }> {
  const now = new Date();

  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, studentId },
    include: {
      quiz: {
        include: {
          questions: {
            include: { options: { select: { id: true } } },
          },
        },
      },
    },
  });

  if (!attempt) {
    throw new AppError(404, 'Quiz attempt not found', 'ATTEMPT_NOT_FOUND');
  }

  if (attempt.status !== AttemptStatus.IN_PROGRESS) {
    throw new AppError(400, 'This attempt has already been closed', 'ATTEMPT_CLOSED');
  }

  if (now.getTime() > attempt.expiresAt.getTime()) {
    await prisma.$transaction((tx) => evaluateAttemptInTransaction(tx, attempt.id, 'EXPIRED', now));
    throw new AppError(400, 'Quiz attempt time has expired', 'ATTEMPT_EXPIRED');
  }

  const questionOptionMap = new Map<string, Set<string>>();
  for (const q of attempt.quiz.questions) {
    questionOptionMap.set(q.id, new Set(q.options.map((o) => o.id)));
  }

  for (const ans of input.answers) {
    const validOpts = questionOptionMap.get(ans.questionId);
    if (!validOpts) {
      throw new AppError(400, 'Question does not belong to this quiz', 'INVALID_QUESTION');
    }
    if (ans.selectedOptions.some((optId) => !validOpts.has(optId))) {
      throw new AppError(400, 'Invalid option selected for question', 'INVALID_OPTION');
    }
  }

  await prisma.$transaction(
    input.answers.map((ans) =>
      prisma.quizAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId,
            questionId: ans.questionId,
          },
        },
        create: {
          attemptId,
          questionId: ans.questionId,
          selectedOptions: ans.selectedOptions,
        },
        update: {
          selectedOptions: ans.selectedOptions,
        },
      }),
    ),
  );

  return { savedCount: input.answers.length };
}

export async function submitStudentAttempt(
  studentId: string,
  attemptId: string,
): Promise<StudentAttemptResultDTO> {
  const now = new Date();

  await prisma.$transaction(
    async (tx) => {
      const attempt = await tx.quizAttempt.findFirst({
        where: { id: attemptId, studentId },
        select: { id: true, status: true, expiresAt: true },
      });

      if (!attempt) {
        throw new AppError(404, 'Quiz attempt not found', 'ATTEMPT_NOT_FOUND');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new AppError(
          400,
          'This attempt has already been submitted or expired',
          'ATTEMPT_ALREADY_SUBMITTED',
        );
      }

      if (now.getTime() > attempt.expiresAt.getTime()) {
        await evaluateAttemptInTransaction(tx, attempt.id, 'EXPIRED', now);
        throw new AppError(
          400,
          'Cannot submit after the quiz deadline has expired',
          'ATTEMPT_EXPIRED',
        );
      }

      await evaluateAttemptInTransaction(tx, attempt.id, 'SUBMITTED', now);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return getStudentAttemptResult(studentId, attemptId);
}

export async function getStudentAttemptResult(
  studentId: string,
  attemptId: string,
): Promise<StudentAttemptResultDTO> {
  const now = new Date();

  let attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, studentId },
    include: {
      quiz: {
        include: {
          questions: {
            orderBy: { order: 'asc' },
            include: { options: { orderBy: { order: 'asc' } } },
          },
        },
      },
      answers: true,
    },
  });

  if (!attempt) {
    throw new AppError(404, 'Quiz attempt not found', 'ATTEMPT_NOT_FOUND');
  }

  if (attempt.status === AttemptStatus.IN_PROGRESS) {
    if (now.getTime() > attempt.expiresAt.getTime()) {
      await prisma.$transaction((tx) =>
        evaluateAttemptInTransaction(tx, attempt!.id, 'EXPIRED', now),
      );
      attempt = await prisma.quizAttempt.findUniqueOrThrow({
        where: { id: attempt.id },
        include: {
          quiz: {
            include: {
              questions: {
                orderBy: { order: 'asc' },
                include: { options: { orderBy: { order: 'asc' } } },
              },
            },
          },
          answers: true,
        },
      });
    } else {
      throw new AppError(400, 'Attempt has not been submitted yet', 'ATTEMPT_NOT_SUBMITTED');
    }
  }

  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));
  const endMs = (attempt.submittedAt ?? now).getTime();
  const timeTakenSeconds = Math.max(0, Math.round((endMs - attempt.startedAt.getTime()) / 1000));

  const includeReview = attempt.quiz.allowReview && attempt.quiz.showResultsImmediately;

  return {
    attempt: {
      id: attempt.id,
      quizId: attempt.quizId,
      quizTitle: attempt.quiz.title,
      attemptNumber: attempt.attemptNumber,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      totalMarks: attempt.totalMarks,
      obtainedMarks: attempt.quiz.showResultsImmediately ? attempt.obtainedMarks : 0,
      percentage: attempt.quiz.showResultsImmediately ? attempt.percentage : 0,
      passed: attempt.quiz.showResultsImmediately ? attempt.passed : false,
      passingMarks: attempt.quiz.passingMarks,
      timeTakenSeconds,
    },
    showResultsImmediately: attempt.quiz.showResultsImmediately,
    allowReview: attempt.quiz.allowReview,
    ...(includeReview
      ? {
          reviewItems: attempt.quiz.questions.map((q) => {
            const ans = answerMap.get(q.id);
            return {
              questionId: q.id,
              questionText: q.questionText,
              questionType: q.questionType,
              marks: q.marks,
              awardedMarks: ans?.awardedMarks ?? 0,
              isCorrect: ans?.isCorrect ?? false,
              selectedOptions: ans?.selectedOptions ?? [],
              explanation: q.explanation,
              options: q.options.map(serializeAdminOption),
            };
          }),
        }
      : {}),
  };
}
