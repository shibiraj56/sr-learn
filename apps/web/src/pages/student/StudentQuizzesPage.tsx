import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, Clock } from 'lucide-react';
import type { StudentQuizSummaryDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentQuizzesPage() {
  const [quizzes, setQuizzes] = useState<StudentQuizSummaryDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ quizzes: StudentQuizSummaryDTO[] }>('/learning/quizzes');
        if (active) setQuizzes(res.data.quizzes);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load assessments'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading quizzes...</div>;
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Quizzes & Assessments</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Complete assessments assigned to your internship track and review your results.
        </p>
      </div>

      {quizzes.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No quizzes available yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Published assessments for your track will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => {
            const latestSubmitted = quiz.attempts.find((a) => a.status === 'SUBMITTED');
            return (
              <div
                key={quiz.id}
                className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Badge variant="dark">{quiz.course.title}</Badge>
                      <h2 className="mt-2 text-lg font-bold text-[#0F172A]">{quiz.title}</h2>
                      {quiz.module ? (
                        <p className="text-xs text-[#64748B]">{quiz.module.title}</p>
                      ) : null}
                    </div>
                    {quiz.inProgressAttemptId ? (
                      <Badge variant="purple">In Progress</Badge>
                    ) : latestSubmitted ? (
                      <Badge variant={latestSubmitted.passed ? 'purple' : 'danger'}>
                        {latestSubmitted.passed ? 'Passed' : 'Not Passed'}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Available</Badge>
                    )}
                  </div>

                  <p className="mt-2 text-sm text-[#64748B]">{quiz.description}</p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                    <div>
                      <p className="text-[#64748B]">Duration</p>
                      <p className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                        <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span>{quiz.durationMinutes}m</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Total Marks</p>
                      <p className="font-bold text-[#0F172A]">{quiz.totalMarks}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Attempts</p>
                      <p className="font-bold text-[#0F172A]">
                        {quiz.attemptsUsed} / {quiz.maxAttempts}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                  {latestSubmitted ? (
                    <Link
                      to={`/student/attempts/${latestSubmitted.id}/result`}
                      className="text-xs font-semibold text-[#1E293B] hover:text-[#0F172A]"
                    >
                      Latest: {latestSubmitted.percentage}%
                    </Link>
                  ) : (
                    <span className="text-xs text-[#64748B]">
                      Passing: {quiz.passingMarks} marks
                    </span>
                  )}

                  {quiz.inProgressAttemptId ? (
                    <Link
                      to={`/student/attempts/${quiz.inProgressAttemptId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
                    >
                      <span>Resume Attempt</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <Link
                      to={`/student/quizzes/${quiz.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
                    >
                      <span>{quiz.canStartNewAttempt ? 'View & Start' : 'View History'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
