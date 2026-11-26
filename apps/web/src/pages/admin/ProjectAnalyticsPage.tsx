import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FolderGit2 } from 'lucide-react';
import type { ProjectAnalyticsOverviewDTO, ProjectLevelAnalyticsDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function ProjectAnalyticsPage() {
  const [overview, setOverview] = useState<ProjectAnalyticsOverviewDTO | null>(null);
  const [projects, setProjects] = useState<ProjectLevelAnalyticsDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const [ovRes, listRes] = await Promise.all([
          api.get<{ overview: ProjectAnalyticsOverviewDTO }>('/analytics/projects/overview'),
          api.get<{ projects: ProjectLevelAnalyticsDTO[] }>('/analytics/projects'),
        ]);
        setOverview(ovRes.data.overview);
        setProjects(listRes.data.projects);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/projects"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Projects
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Project Analytics</h1>
            <p className="text-sm text-[#64748B]">
              Monitor internship project completion, pending milestone reviews, and scores.
            </p>
          </div>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading project analytics...
        </div>
      ) : (
        <>
          {overview ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <p className="text-xs font-medium text-[#64748B]">Total / Published Projects</p>
                <p className="mt-1 text-2xl font-bold text-[#0F172A]">
                  {overview.totalProjects} / {overview.publishedProjects}
                </p>
              </div>
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <p className="text-xs font-medium text-[#64748B]">Active Assignments</p>
                <p className="mt-1 text-2xl font-bold text-[#0F172A]">
                  {overview.activeAssignments}
                </p>
                <p className="text-xs text-[#64748B]">
                  {overview.completedProjects} completed ({overview.projectCompletionPercentage}%)
                </p>
              </div>
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <p className="text-xs font-medium text-[#64748B]">Pending Reviews</p>
                <p className="mt-1 text-2xl font-bold text-amber-600">{overview.pendingReviews}</p>
              </div>
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <p className="text-xs font-medium text-[#64748B]">Average Completed Score</p>
                <p className="mt-1 text-2xl font-bold text-[#0284C7]">
                  {overview.averageProjectMarks}
                </p>
              </div>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
            <div className="border-b border-[#CBD5E1] px-5 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">Project-Level Breakdown</h2>
            </div>
            {projects.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                <FolderGit2 className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                No project analytics available yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Project</th>
                      <th className="px-4 py-3">Track / Course</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Assigned</th>
                      <th className="px-4 py-3">Started</th>
                      <th className="px-4 py-3">Completed</th>
                      <th className="px-4 py-3">Needs Revision</th>
                      <th className="px-4 py-3">Milestone Rate</th>
                      <th className="px-4 py-3">Avg Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {projects.map((p) => (
                      <tr key={p.projectId} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">
                          <Link
                            to={`/admin/projects/${p.projectId}`}
                            className="hover:text-[#0284C7]"
                          >
                            {p.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          {p.trackName ?? '—'} · {p.courseTitle ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={p.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[#1E293B]">{p.assignedStudents}</td>
                        <td className="px-4 py-3 text-[#1E293B]">{p.startedProjects}</td>
                        <td className="px-4 py-3 text-emerald-700 font-medium">
                          {p.completedProjects}
                        </td>
                        <td className="px-4 py-3 text-amber-700">{p.needsRevisionCount}</td>
                        <td className="px-4 py-3 text-[#1E293B]">{p.milestoneCompletionRate}%</td>
                        <td className="px-4 py-3 font-medium text-[#0F172A]">
                          {p.averageProjectScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
