import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import type { InternshipCompletionDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentCompletionPage() {
  const [completion, setCompletion] = useState<InternshipCompletionDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await api.get<{ completion: InternshipCompletionDTO | null }>(
          '/learning/completion',
        );
        setCompletion(res.data.completion);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">My Internship Completion</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Track your graduation eligibility across courses, quizzes, assignments, and projects.
          </p>
        </div>
        <Link
          to="/student/certificates"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
        >
          <Award className="h-4 w-4" />
          My Certificates
        </Link>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Evaluating your internship completion progress...
        </div>
      ) : !completion ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          No active internship track assignment found.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5">
              <p className="text-xs text-[#64748B]">Eligibility Status</p>
              <div className="mt-2">
                <Badge
                  variant={
                    completion.status === 'APPROVED'
                      ? 'success'
                      : completion.status === 'ELIGIBLE'
                        ? 'purple'
                        : completion.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                  }
                >
                  {completion.status}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[#64748B]">
                {completion.trackName ?? 'Internship Track'}
                {completion.batchCode ? ` · ${completion.batchCode}` : ''}
              </p>
            </div>

            <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5">
              <p className="text-xs text-[#64748B]">Requirements Met</p>
              <p className="mt-1 text-2xl font-bold text-[#0284C7]">
                {completion.eligibilityPercentage}%
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="h-full bg-[#0284C7]"
                  style={{ width: `${completion.eligibilityPercentage}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5">
              <p className="text-xs text-[#64748B]">Overall Score</p>
              <p className="mt-1 text-2xl font-bold text-[#0F172A]">
                {completion.totalScore} / {completion.maximumScore}
              </p>
              <p className="text-xs text-[#64748B]">
                {completion.breakdown.overallScorePercentage}% overall
              </p>
            </div>
          </div>

          {completion.rejectionReason ? (
            <Alert variant="error" message={`Review Feedback: ${completion.rejectionReason}`} />
          ) : null}

          <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">Completion Checklist</h2>
            <div className="mt-4 space-y-3">
              {completion.breakdown.criteria.map((c) => {
                const criterionStatus = c.status ?? (c.met ? 'COMPLETED' : 'PENDING');
                return (
                  <div
                    key={c.requirementType}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] p-4"
                  >
                    <div className="flex items-start gap-3">
                      {criterionStatus === 'COMPLETED' ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                      ) : criterionStatus === 'NOT_CONFIGURED' ? (
                        <MinusCircle className="mt-0.5 h-5 w-5 text-[#94A3B8]" />
                      ) : (
                        <Clock className="mt-0.5 h-5 w-5 text-amber-500" />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#0F172A]">{c.label}</span>
                          <Badge variant={c.isRequired ? 'purple' : 'neutral'}>
                            {c.isRequired ? 'Required' : 'Optional'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {c.currentValue} · Target: {c.targetValue}
                        </p>
                        {c.missingReason ? (
                          <p className="mt-1 text-xs font-medium text-amber-700">
                            {c.missingReason}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <Badge
                      variant={
                        criterionStatus === 'COMPLETED'
                          ? 'success'
                          : criterionStatus === 'NOT_CONFIGURED'
                            ? 'neutral'
                            : 'warning'
                      }
                    >
                      {criterionStatus === 'NOT_CONFIGURED' ? 'NOT CONFIGURED' : criterionStatus}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
