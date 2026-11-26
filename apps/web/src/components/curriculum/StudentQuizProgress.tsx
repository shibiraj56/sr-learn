import { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import type { StudentQuizAnalyticsReport } from '@sr-learn/shared';
import { api } from '../../lib/api';
import { Badge } from '../ui/Badge';

export function StudentQuizProgress({ studentId }: { studentId: string }) {
  const [report, setReport] = useState<StudentQuizAnalyticsReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentQuizAnalyticsReport>(
          `/analytics/quizzes/students/${studentId}`,
        );
        if (active) setReport(res.data);
      } catch {
        if (active) setReport(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [studentId]);

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-4 w-4 text-[#0284C7]" />
        <h2 className="text-base font-semibold text-[#0F172A]">Quiz & Assessment Results</h2>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-[#64748B]">Loading quiz results...</p>
      ) : !report || report.quizzes.length === 0 ? (
        <p className="mt-4 text-sm text-[#64748B]">
          This student has not attempted any quizzes yet.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Quiz</th>
                <th className="px-4 py-2.5 font-semibold">Attempts</th>
                <th className="px-4 py-2.5 font-semibold">Best Score</th>
                <th className="px-4 py-2.5 font-semibold">Latest Score</th>
                <th className="px-4 py-2.5 font-semibold">Result</th>
                <th className="px-4 py-2.5 font-semibold">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {report.quizzes.map((q) => (
                <tr key={q.quizId}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{q.quizTitle}</p>
                    <p className="text-xs text-[#64748B]">{q.courseTitle}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#1E293B]">
                    {q.attemptsUsed} / {q.maxAttempts}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#0284C7]">
                    {q.bestPercentage !== null ? `${q.bestPercentage}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#1E293B]">
                    {q.latestPercentage !== null ? `${q.latestPercentage}%` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={q.passed ? 'purple' : 'danger'}>
                      {q.passed ? 'Passed' : 'Not Passed'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">
                    {q.latestSubmittedAt ? new Date(q.latestSubmittedAt).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
