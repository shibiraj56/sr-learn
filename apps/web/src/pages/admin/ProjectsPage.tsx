import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, BarChart3, FolderGit2, Plus, Rocket, Search, Trash2 } from 'lucide-react';
import {
  PROJECT_DIFFICULTIES,
  PROJECT_STATUSES,
  type AdminProjectDTO,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

function statusVariant(status: string) {
  if (status === 'PUBLISHED') return 'success';
  if (status === 'ARCHIVED') return 'neutral';
  return 'warning';
}

export function ProjectsPage() {
  const [projects, setProjects] = useState<AdminProjectDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string; trackId: string }>>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [search, setSearch] = useState('');
  const [trackId, setTrackId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [difficultyLevel, setDifficultyLevel] = useState('');
  const [status, setStatus] = useState('');
  const [batchId, setBatchId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AdminProjectDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadMeta = async () => {
    try {
      const [tracksRes, coursesRes, batchesRes] = await Promise.all([
        api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
        api.get<{ courses: Array<{ id: string; title: string; trackId: string }> }>('/courses'),
        api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      ]);
      setTracks(tracksRes.data.tracks);
      setCourses(coursesRes.data.courses);
      setBatches(batchesRes.data.batches);
    } catch {
      // Non-fatal metadata load
    }
  };

  const loadProjects = async () => {
    setIsLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (trackId) params.trackId = trackId;
      if (courseId) params.courseId = courseId;
      if (difficultyLevel) params.difficultyLevel = difficultyLevel;
      if (status) params.status = status;
      if (batchId) params.batchId = batchId;

      const res = await api.get<{ projects: AdminProjectDTO[] }>('/projects', { params });
      setProjects(res.data.projects);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, courseId, difficultyLevel, status, batchId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadProjects();
  };

  const handlePublish = async (id: string) => {
    setError('');
    setActionMessage('');
    try {
      await api.post(`/projects/${id}/publish`);
      setActionMessage('Project published successfully.');
      await loadProjects();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleArchive = async (id: string) => {
    setError('');
    setActionMessage('');
    try {
      await api.post(`/projects/${id}/archive`);
      setActionMessage('Project archived.');
      await loadProjects();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setError('');
    try {
      await api.delete(`/projects/${deleteTarget.id}`);
      setDeleteTarget(null);
      setActionMessage('Project deleted.');
      await loadProjects();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Projects</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create practical internship projects, configure milestones, assign to students or
            batches, and evaluate deliverables.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/analytics/projects"
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <BarChart3 className="h-4 w-4" />
            Project Analytics
          </Link>
          <Link
            to="/admin/projects/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
          >
            <Plus className="h-4 w-4" />
            Create Project
          </Link>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {actionMessage ? <Alert variant="success" message={actionMessage} /> : null}

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, stack..."
              className="w-full rounded-xl border border-[#CBD5E1] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <select
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Tracks</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={difficultyLevel}
            onChange={(e) => setDifficultyLevel(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Difficulties</option>
            {PROJECT_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              <option value="">All Status</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </form>

        {batches.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[#64748B]">Batch Filter:</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0284C7]"
            >
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
          <FolderGit2 className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F172A]">No projects found</h3>
          <p className="mt-1 text-sm text-[#64748B]">
            Create your first internship project and build its milestones.
          </p>
          <Link
            to="/admin/projects/new"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
          >
            <Plus className="h-4 w-4" />
            Create Project
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Track / Course</th>
                  <th className="px-4 py-3">Difficulty & Type</th>
                  <th className="px-4 py-3">Milestones</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Completion</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {projects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/admin/projects/${proj.id}`}
                        className="font-semibold text-[#0F172A] hover:text-[#0284C7]"
                      >
                        {proj.title}
                      </Link>
                      <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-[#64748B]">
                        {proj.shortDescription}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#1E293B]">
                      <div>{proj.trackName ?? '—'}</div>
                      <div className="text-[#64748B]">{proj.courseTitle ?? 'No course'}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="neutral">{proj.difficultyLevel}</Badge>
                        <Badge variant="purple">{proj.projectType}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#1E293B]">
                      {proj.milestoneCount} ({proj.publishedMilestoneCount} pub)
                    </td>
                    <td className="px-4 py-3.5 text-[#1E293B]">{proj.assignedCount}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-[#E2E8F0]">
                          <div
                            className="h-full bg-[#0284C7]"
                            style={{ width: `${proj.completionRate}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-[#1E293B]">
                          {proj.completionRate}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusVariant(proj.status)}>{proj.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/projects/${proj.id}`}
                          className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-[#F1F5F9]"
                        >
                          Manage
                        </Link>
                        {proj.status === 'DRAFT' ? (
                          <button
                            type="button"
                            onClick={() => void handlePublish(proj.id)}
                            title="Publish"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Rocket className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {proj.status !== 'ARCHIVED' ? (
                          <button
                            type="button"
                            onClick={() => void handleArchive(proj.id)}
                            title="Archive"
                            className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {proj.assignedCount === 0 ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(proj)}
                            title="Delete"
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        isProcessing={isDeleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
