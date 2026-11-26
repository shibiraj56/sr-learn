import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import type { StudentAttemptResultDTO } from '@sr-learn/shared';
import { formatSeconds } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function QuizResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<StudentAttemptResultDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentAttemptResultDTO>(
          `/learning/attempts/${attemptId}/result`,
        );
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load assessment result'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attemptId]);

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading result...</div>;
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Result not found'} />;
  }

  const { attempt, showResultsImmediately, reviewItems } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to="/student/quizzes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Quizzes</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
          {attempt.quizTitle} — Result
        </h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Attempt #{attempt.attemptNumber} ·{' '}
          {attempt.submittedAt
            ? `Submitted ${new Date(attempt.submittedAt).toLocaleString()}`
            : attempt.status}
        </p>
      </div>

      {!showResultsImmediately ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-8 text-center">
          <p className="text-base font-bold text-[#0F172A]">Assessment Submitted</p>
          <p className="mt-2 text-sm text-[#64748B]">
            Your responses have been recorded. Detailed scores are hidden by your administrator.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:grid-cols-4">
          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Score</p>
            <p className="mt-1 text-xl font-bold text-[#0F172A]">
              {attempt.obtainedMarks} / {attempt.totalMarks}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Percentage</p>
            <p className="mt-1 text-xl font-bold text-[#0284C7]">{attempt.percentage}%</p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Time Taken</p>
            <p className="mt-1 text-xl font-bold text-[#0F172A]">
              {formatSeconds(attempt.timeTakenSeconds)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Outcome</p>
            <div className="mt-2">
              <Badge variant={attempt.passed ? 'purple' : 'danger'}>
                {attempt.passed ? 'Passed' : 'Failed'}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {reviewItems && reviewItems.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">Answer Review</h2>
          {reviewItems.map((item, idx) => (
            <div
              key={item.questionId}
              className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-[#0284C7]">Question {idx + 1}</span>
                  <h3 className="mt-1 text-sm font-bold text-[#0F172A]">{item.questionText}</h3>
                </div>
                <Badge variant={item.isCorrect ? 'purple' : 'danger'}>
                  {item.awardedMarks} / {item.marks}
                </Badge>
              </div>

              <div className="mt-4 space-y-2">
                {item.options.map((opt) => {
                  const wasSelected = item.selectedOptions.includes(opt.id);
                  return (
                    <div
                      key={opt.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs ${
                        opt.isCorrect
                          ? 'border-[#BAE6FD] bg-[#F0F9FF] font-semibold text-[#0F172A]'
                          : wasSelected
                            ? 'border-red-200 bg-red-50 text-red-800'
                            : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#1E293B]'
                      }`}
                    >
                      <span>{opt.optionText}</span>
                      <span className="inline-flex items-center gap-1">
                        {wasSelected ? <span className="text-[11px]">Your choice</span> : null}
                        {opt.isCorrect ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#0284C7]" />
                        ) : wasSelected ? (
                          <XCircle className="h-3.5 w-3.5 text-red-600" />
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>

              {item.explanation ? (
                <p className="mt-3 rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#1E293B]">
                  <span className="font-semibold">Explanation:</span> {item.explanation}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
