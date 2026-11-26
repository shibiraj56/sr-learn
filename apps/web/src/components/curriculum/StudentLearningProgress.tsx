import { useCallback, useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  PROGRESS_STATUSES,
  type ProgressStatus,
  type StudentVideoProgressReport,
} from '@sr-learn/shared';
import { api } from '../../lib/api';
import { LessonProgressBadge } from './LessonProgressBadge';
import { formatSeconds } from './VideoProgressBar';

export function StudentLearningProgress({ studentId }: { studentId: string }) {
  const [report, setReport] = useState<StudentVideoProgressReport | null>(null);
  const [statusFilter, setStatusFilter] = useState<'' | ProgressStatus>('');
  const [isLoading, setIsLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get<StudentVideoProgressReport>(
        `/analytics/video/students/${studentId}`,
        { params: statusFilter ? { status: statusFilter } : {} },
      );
      setReport(res.data);
    } catch {
      setReport(null);
    } finally {
      setIsLoading(false);
    }
  }, [studentId, statusFilter]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#0284C7]" />
          <h2 className="text-base font-semibold text-[#0F172A]">Learning Progress</h2>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | ProgressStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#0284C7]"
        >
          <option value="">All Lesson Statuses</option>
          {PROGRESS_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-[#64748B]">Loading learning progress...</p>
      ) : !report || !report.course ? (
        <p className="mt-4 text-sm text-[#64748B]">
          No published course is currently assigned to this student.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Course
              </p>
              <p className="mt-1 truncate text-sm font-bold text-[#0F172A]">
                {report.course.title}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Videos Opened
              </p>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">
                {report.summary.videoLessonsOpened} / {report.summary.totalVideoLessons}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Total Watched
              </p>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">
                {formatSeconds(report.summary.totalWatchedSeconds)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Avg. Video Progress
              </p>
              <p className="mt-1 text-sm font-bold text-[#0284C7]">
                {report.summary.averageProgressPercentage}%
              </p>
            </div>
          </div>

          {report.lessons.length === 0 ? (
            <p className="text-sm text-[#64748B]">No lessons match the selected status filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Lesson</th>
                    <th className="px-4 py-2.5 font-semibold">Module</th>
                    <th className="px-4 py-2.5 font-semibold">Watched</th>
                    <th className="px-4 py-2.5 font-semibold">Progress</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Last Watched</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {report.lessons.map((item) => (
                    <tr key={item.lessonId}>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{item.lessonTitle}</td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">{item.moduleTitle}</td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {formatSeconds(item.watchedSeconds)}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#0284C7]">
                        {item.progressPercentage}%
                      </td>
                      <td className="px-4 py-3">
                        <LessonProgressBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {item.lastWatchedAt
                          ? new Date(item.lastWatchedAt).toLocaleDateString()
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
