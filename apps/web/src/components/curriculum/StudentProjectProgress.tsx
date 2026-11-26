import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2 } from 'lucide-react';
import type { StudentProjectAnalyticsDTO } from '@sr-learn/shared';
import { Badge } from '../ui/Badge';
import { api } from '../../lib/api';

export function StudentProjectProgress({ studentId }: { studentId: string }) {
  const [report, setReport] = useState<StudentProjectAnalyticsDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      try {
        const res = await api.get<StudentProjectAnalyticsDTO>(
          `/analytics/projects/students/${studentId}`,
        );
        setReport(res.data);
      } catch {
        setReport(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [studentId]);

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderGit2 className="h-5 w-5 text-[#0284C7]" />
          <h2 className="text-lg font-semibold text-[#0F172A]">Project Progress</h2>
        </div>
        {report ? (
          <span className="text-xs font-medium text-[#64748B]">
            {report.completedProjects}/{report.totalAssigned} completed
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-[#64748B]">Loading project progress...</p>
      ) : !report || report.projects.length === 0 ? (
        <p className="mt-4 text-sm text-[#64748B]">No internship projects assigned yet.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {report.projects.map((p) => (
            <div key={p.assignmentId} className="rounded-xl border border-[#CBD5E1] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link
                    to={`/admin/projects/${p.projectId}`}
                    className="font-semibold text-[#0F172A] hover:text-[#0284C7]"
                  >
                    {p.projectTitle}
                  </Link>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Milestones: {p.progress.completedMilestones}/{p.progress.totalMilestones} (
                    {p.progress.progressPercentage}%) · Score: {p.progress.obtainedMarks}/
                    {p.progress.totalProjectMarks}
                  </p>
                </div>
                <Badge variant={p.status === 'COMPLETED' ? 'success' : 'purple'}>{p.status}</Badge>
              </div>
              {p.submissions.length > 0 ? (
                <div className="mt-2 space-y-1 border-t border-[#E2E8F0] pt-2 text-xs text-[#64748B]">
                  {p.submissions.slice(0, 3).map((s) => (
                    <div key={s.id} className="flex items-center justify-between">
                      <span>
                        {s.milestoneTitle} (Attempt #{s.submissionNumber}) — {s.status}
                      </span>
                      <Link
                        to={`/admin/projects/submissions/${s.id}`}
                        className="font-medium text-[#0284C7] hover:underline"
                      >
                        Inspect
                      </Link>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
