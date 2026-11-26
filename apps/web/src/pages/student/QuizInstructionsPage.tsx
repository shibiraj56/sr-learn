import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Play } from 'lucide-react';
import type { StudentQuizAttemptDTO, StudentQuizSummaryDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function QuizInstructionsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<StudentQuizSummaryDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ quiz: StudentQuizSummaryDTO }>(`/learning/quizzes/${id}`);
        if (active) setQuiz(res.data.quiz);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load quiz details'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleStart = async () => {
    if (!id) return;
    setIsStarting(true);
    setError(null);
    try {
      const res = await api.post<{ attempt: StudentQuizAttemptDTO }>(
        `/learning/quizzes/${id}/attempts`,
      );
      navigate(`/student/attempts/${res.data.attempt.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to start quiz attempt'));
      setIsStarting(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading instructions...</div>;
  }

  if (!quiz) {
    return <Alert variant="error" message={error ?? 'Quiz not found'} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/student/quizzes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Quizzes</span>
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <Badge variant="dark">{quiz.course.title}</Badge>
          {quiz.module ? <Badge variant="neutral">{quiz.module.title}</Badge> : null}
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">{quiz.title}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{quiz.description}</p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <div className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <p className="text-xs text-[#64748B]">Duration</p>
            <p className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-[#0F172A]">
              <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>{quiz.durationMinutes} min</span>
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <p className="text-xs text-[#64748B]">Total Marks</p>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">{quiz.totalMarks}</p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <p className="text-xs text-[#64748B]">Passing Marks</p>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">{quiz.passingMarks}</p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <p className="text-xs text-[#64748B]">Attempts</p>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">
              {quiz.attemptsUsed} / {quiz.maxAttempts}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E293B]">
            Instructions
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#1E293B]">
            {quiz.instructions ||
              'Read each question carefully. Your answers are autosaved as you progress, and the timer is enforced by the server.'}
          </p>
        </div>

        {quiz.canStartNewAttempt ? (
          <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              disabled={isStarting}
              onClick={() => void handleStart()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              <span>
                {isStarting
                  ? 'Starting...'
                  : quiz.inProgressAttemptId
                    ? 'Resume Attempt'
                    : 'Start Assessment'}
              </span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
            You have used all {quiz.maxAttempts} allowed attempts for this assessment.
          </div>
        )}
      </div>

      {/* Previous Attempts */}
      {quiz.attempts.length > 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-[#0F172A]">Attempt History</h2>
          <div className="mt-3 divide-y divide-[#E2E8F0]">
            {quiz.attempts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-[#0F172A]">Attempt #{a.attemptNumber}</span>
                  <span className="ml-3 text-xs text-[#64748B]">
                    Started {new Date(a.startedAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge
                    variant={
                      a.status === 'SUBMITTED' ? (a.passed ? 'purple' : 'danger') : 'neutral'
                    }
                  >
                    {a.status === 'SUBMITTED'
                      ? `${a.percentage}% · ${a.passed ? 'Passed' : 'Failed'}`
                      : a.status}
                  </Badge>
                  {a.status === 'IN_PROGRESS' ? (
                    <Link
                      to={`/student/attempts/${a.id}`}
                      className="text-xs font-semibold text-[#0284C7] hover:underline"
                    >
                      Resume
                    </Link>
                  ) : (
                    <Link
                      to={`/student/attempts/${a.id}/result`}
                      className="text-xs font-semibold text-[#0284C7] hover:underline"
                    >
                      View Result
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
