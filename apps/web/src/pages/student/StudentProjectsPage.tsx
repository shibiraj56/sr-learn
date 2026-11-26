import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, FolderGit2 } from 'lucide-react';
import type { StudentProjectSummaryDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentProjectsPage() {
  const [projects, setProjects] = useState<StudentProjectSummaryDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await api.get<{ projects: StudentProjectSummaryDTO[] }>('/learning/projects');
        setProjects(res.data.projects);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">My Projects</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Track assigned internship projects, submit milestone deliverables, and review feedback.
        </p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading your projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
          <FolderGit2 className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F172A]">No projects assigned yet</h3>
          <p className="mt-1 text-sm text-[#64748B]">
            Projects assigned by your mentor will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {projects.map((p) => (
            <Link
              key={p.assignmentId}
              to={`/student/projects/${p.projectId}`}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <Badge variant="neutral">{p.difficultyLevel}</Badge>
                    <Badge variant="purple">{p.projectType}</Badge>
                  </div>
                  <Badge variant={p.status === 'COMPLETED' ? 'success' : 'warning'}>
                    {p.status}
                  </Badge>
                </div>

                <h2 className="mt-3 text-lg font-bold text-[#0F172A]">{p.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-[#64748B]">{p.shortDescription}</p>
                {p.trackName ? (
                  <p className="mt-2 text-xs text-[#64748B]">
                    {p.trackName}
                    {p.courseTitle ? ` · ${p.courseTitle}` : ''}
                  </p>
                ) : null}
              </div>

              <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4">
                <div className="flex items-center justify-between text-xs font-medium text-[#1E293B]">
                  <span>
                    Milestones: {p.progress.completedMilestones}/{p.progress.totalMilestones}
                  </span>
                  <span>{p.progress.progressPercentage}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full bg-[#0284C7] transition-all"
                    style={{ width: `${p.progress.progressPercentage}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>
                    Score: {p.progress.obtainedMarks}/{p.progress.totalProjectMarks}
                  </span>
                  {p.dueDate ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Due {new Date(p.dueDate).toLocaleDateString()}
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
