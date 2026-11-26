import type { Question, QuestionOption, Quiz } from '@prisma/client';
import type {
  AdminQuestionDTO,
  AdminQuestionOptionDTO,
  AdminQuizDTO,
  StudentQuestionDTO,
} from '@sr-learn/shared';

export function serializeAdminOption(opt: QuestionOption): AdminQuestionOptionDTO {
  return {
    id: opt.id,
    questionId: opt.questionId,
    optionText: opt.optionText,
    isCorrect: opt.isCorrect,
    order: opt.order,
  };
}

export function serializeAdminQuestion(
  q: Question & { options: QuestionOption[] },
): AdminQuestionDTO {
  return {
    id: q.id,
    quizId: q.quizId,
    questionText: q.questionText,
    questionType: q.questionType,
    marks: q.marks,
    explanation: q.explanation,
    order: q.order,
    options: q.options.map(serializeAdminOption),
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
  };
}

export function serializeStudentQuestion(
  q: Question & { options: QuestionOption[] },
  shuffleOptions: boolean,
): StudentQuestionDTO {
  const mappedOptions = q.options.map((opt) => ({
    id: opt.id,
    optionText: opt.optionText,
    order: opt.order,
  }));

  if (shuffleOptions) {
    for (let i = mappedOptions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = mappedOptions[i]!;
      mappedOptions[i] = mappedOptions[j]!;
      mappedOptions[j] = tmp;
    }
  }

  return {
    id: q.id,
    questionText: q.questionText,
    questionType: q.questionType,
    marks: q.marks,
    order: q.order,
    options: mappedOptions,
  };
}

export function serializeAdminQuiz(
  quiz: Quiz & {
    course?: {
      id: string;
      title: string;
      trackId: string;
      track?: { id: string; name: string };
    };
    module?: { id: string; title: string; weekNumber: number | null } | null;
    lesson?: { id: string; title: string } | null;
    questions?: (Question & { options: QuestionOption[] })[];
    _count?: { questions: number; attempts: number };
    attempts?: Array<{ percentage: number; status: string }>;
  },
): AdminQuizDTO {
  const submittedAttempts = quiz.attempts?.filter((a) => a.status === 'SUBMITTED') ?? [];
  const avgScore =
    submittedAttempts.length > 0
      ? Math.round(
          (submittedAttempts.reduce((sum, a) => sum + a.percentage, 0) / submittedAttempts.length) *
            10,
        ) / 10
      : undefined;

  return {
    id: quiz.id,
    courseId: quiz.courseId,
    moduleId: quiz.moduleId,
    lessonId: quiz.lessonId,
    title: quiz.title,
    description: quiz.description,
    instructions: quiz.instructions,
    durationMinutes: quiz.durationMinutes,
    totalMarks: quiz.totalMarks,
    passingMarks: quiz.passingMarks,
    maxAttempts: quiz.maxAttempts,
    shuffleQuestions: quiz.shuffleQuestions,
    shuffleOptions: quiz.shuffleOptions,
    showResultsImmediately: quiz.showResultsImmediately,
    allowReview: quiz.allowReview,
    status: quiz.status,
    createdAt: quiz.createdAt.toISOString(),
    updatedAt: quiz.updatedAt.toISOString(),
    ...(quiz.course ? { course: quiz.course } : {}),
    ...(quiz.module !== undefined ? { module: quiz.module } : {}),
    ...(quiz.lesson !== undefined ? { lesson: quiz.lesson } : {}),
    ...(quiz.questions ? { questions: quiz.questions.map(serializeAdminQuestion) } : {}),
    ...(quiz._count ? { _count: quiz._count } : {}),
    ...(avgScore !== undefined ? { averageScorePercentage: avgScore } : {}),
  };
}
