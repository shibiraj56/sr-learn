import { useEffect, useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import type { StudentAssignmentAnalyticsReport } from '@sr-learn/shared';
import { api } from '../../lib/api';
import { Badge } from '../ui/Badge';

export function StudentAssignmentProgress({ studentId }: { studentId: string }) {
  const [report, setReport] = useState<StudentAssignmentAnalyticsReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentAssignmentAnalyticsReport>(
          `/analytics/assignments/students/${studentId}`,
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
        <FileCheck2 className="h-4 w-4 text-[#0284C7]" />
        <h2 className="text-base font-semibold text-[#0F172A]">Assignment Performance</h2>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-[#64748B]">Loading assignment performance...</p>
      ) : !report || report.assignments.length === 0 ? (
        <p className="mt-4 text-sm text-[#64748B]">
          No published assignments for this student's track yet.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Assigned Tasks</p>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">
                {report.summary.totalAssignedTasks}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Submitted</p>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">
                {report.summary.submittedTasks}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Reviewed</p>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">
                {report.summary.reviewedTasks}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Avg. Score</p>
              <p className="mt-1 text-sm font-bold text-[#0284C7]">
                {report.summary.averageScorePercentage}%
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Assignment</th>
                  <th className="px-4 py-2.5 font-semibold">Submissions</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Marks</th>
                  <th className="px-4 py-2.5 font-semibold">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {report.assignments.map((item) => (
                  <tr key={item.assignmentId}>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{item.title}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{item.submissionsUsed}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          item.latestStatus === 'REVIEWED'
                            ? 'purple'
                            : item.latestStatus === 'NOT_SUBMITTED'
                              ? 'neutral'
                              : 'dark'
                        }
                      >
                        {item.latestStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0F172A]">
                      {item.obtainedMarks !== null
                        ? `${item.obtainedMarks} / ${item.totalMarks}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {item.latestSubmittedAt
                        ? new Date(item.latestSubmittedAt).toLocaleDateString()
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
