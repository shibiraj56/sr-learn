import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileCheck2, Plus, Search, Trash2 } from 'lucide-react';
import {
  ASSIGNMENT_STATUSES,
  type AdminAssignmentDTO,
  type AssignmentStatus,
  type CourseDTO,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { CourseStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function TasksPage() {
  const [tasks, setTasks] = useState<AdminAssignmentDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);

  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AssignmentStatus>('');
  const [dueFilter, setDueFilter] = useState<'' | 'upcoming' | 'overdue' | 'none'>('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminAssignmentDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    void Promise.all([
      api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      api.get<{ courses: CourseDTO[] }>('/courses'),
    ])
      .then(([tRes, cRes]) => {
        setTracks(tRes.data.tracks);
        setCourses(cRes.data.courses);
      })
      .catch(() => {});
  }, []);

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (trackFilter) params.trackId = trackFilter;
      if (courseFilter) params.courseId = courseFilter;
      if (statusFilter) params.status = statusFilter;
      if (dueFilter) params.dueFilter = dueFilter;

      const res = await api.get<{ assignments: AdminAssignmentDTO[] }>('/tasks', { params });
      setTasks(res.data.assignments);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assignments'));
    } finally {
      setIsLoading(false);
    }
  }, [search, trackFilter, courseFilter, statusFilter, dueFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTasks();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadTasks]);

  const handlePublish = async (id: string) => {
    setError(null);
    try {
      const res = await api.post<{ assignment: AdminAssignmentDTO }>(`/tasks/${id}/publish`);
      setTasks((prev) => prev.map((t) => (t.id === id ? res.data.assignment : t)));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to publish assignment'));
    }
  };

  const handleArchive = async (id: string) => {
    setError(null);
    try {
      const res = await api.post<{ assignment: AdminAssignmentDTO }>(`/tasks/${id}/archive`);
      setTasks((prev) => prev.map((t) => (t.id === id ? res.data.assignment : t)));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to archive assignment'));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/tasks/${deleteTarget.id}`);
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete assignment'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Assignments & Tasks</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create practical internship assignments, review student submissions, and provide
            feedback.
          </p>
        </div>

        <Link
          to="/admin/tasks/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>Create Assignment</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assignment..."
            className="w-full rounded-xl border border-[#CBD5E1] py-2 pl-10 pr-3 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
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
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | AssignmentStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Statuses</option>
          {ASSIGNMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value as '' | 'upcoming' | 'overdue' | 'none')}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Due Dates</option>
          <option value="upcoming">Upcoming</option>
          <option value="overdue">Overdue</option>
          <option value="none">No Due Date</option>
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading assignments...</div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <FileCheck2 className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No assignments found</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Create an assignment task for an internship course to start collecting work.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs transition hover:border-[#BAE6FD]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    {task.course?.track ? (
                      <Badge variant="dark">{task.course.track.name}</Badge>
                    ) : null}
                    <h2 className="pt-1 text-lg font-bold text-[#0F172A]">
                      <Link to={`/admin/tasks/${task.id}`} className="hover:text-[#0284C7]">
                        {task.title}
                      </Link>
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {task.course?.title}
                      {task.module ? ` · ${task.module.title}` : ''}
                    </p>
                  </div>
                  <CourseStatusBadge status={task.status} />
                </div>

                <p className="mt-2 line-clamp-2 text-sm text-[#64748B]">{task.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                  <div>
                    <p className="text-[#64748B]">Submissions</p>
                    <p className="font-bold text-[#0F172A]">{task._count?.submissions ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Pending / Reviewed</p>
                    <p className="font-bold text-[#0F172A]">
                      {task.pendingReviewCount ?? 0} / {task.reviewedCount ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Marks / Due</p>
                    <p className="font-bold text-[#0F172A]">
                      {task.totalMarks} ·{' '}
                      {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'None'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4 text-xs">
                <div className="flex items-center gap-3 font-semibold">
                  {task.status === 'DRAFT' ? (
                    <button
                      type="button"
                      onClick={() => void handlePublish(task.id)}
                      className="text-[#0284C7] hover:text-[#0F172A]"
                    >
                      Publish
                    </button>
                  ) : null}
                  {task.status !== 'ARCHIVED' ? (
                    <button
                      type="button"
                      onClick={() => void handleArchive(task.id)}
                      className="text-[#64748B] hover:text-[#0F172A]"
                    >
                      Archive
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <Link
                  to={`/admin/tasks/${task.id}`}
                  className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:text-[#0F172A]"
                >
                  <span>Submissions & Edit</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assignment?"
        description={`Deleting "${deleteTarget?.title ?? ''}" will permanently remove all student submissions, files, and reviews for this assignment.`}
        confirmLabel="Delete Assignment"
        isProcessing={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
