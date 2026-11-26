import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, Plus, Search, Trash2 } from 'lucide-react';
import {
  QUIZ_STATUSES,
  type AdminQuizDTO,
  type CourseDTO,
  type InternshipTrackDTO,
  type QuizStatus,
} from '@sr-learn/shared';
import { CourseStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<AdminQuizDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);

  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | QuizStatus>('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminQuizDTO | null>(null);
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

  const loadQuizzes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (trackFilter) params.trackId = trackFilter;
      if (courseFilter) params.courseId = courseFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<{ quizzes: AdminQuizDTO[] }>('/quizzes', { params });
      setQuizzes(res.data.quizzes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quizzes'));
    } finally {
      setIsLoading(false);
    }
  }, [search, trackFilter, courseFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadQuizzes();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadQuizzes]);

  const handlePublish = async (quizId: string) => {
    setError(null);
    try {
      const res = await api.post<{ quiz: AdminQuizDTO }>(`/quizzes/${quizId}/publish`);
      setQuizzes((prev) => prev.map((q) => (q.id === quizId ? res.data.quiz : q)));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to publish quiz'));
    }
  };

  const handleArchive = async (quizId: string) => {
    setError(null);
    try {
      const res = await api.post<{ quiz: AdminQuizDTO }>(`/quizzes/${quizId}/archive`);
      setQuizzes((prev) => prev.map((q) => (q.id === quizId ? res.data.quiz : q)));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to archive quiz'));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/quizzes/${deleteTarget.id}`);
      setQuizzes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete quiz'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Quiz Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create assessments, build question banks, and publish quizzes for internship tracks.
          </p>
        </div>

        <Link
          to="/admin/quizzes/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>Create Quiz</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quiz title..."
            className="w-full rounded-xl border border-[#CBD5E1] py-2 pl-10 pr-3 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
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
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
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
          onChange={(e) => setStatusFilter(e.target.value as '' | QuizStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Statuses</option>
          {QUIZ_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading quizzes...</div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No quizzes found</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Create your first assessment to start evaluating students.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs transition hover:border-[#BAE6FD]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    {quiz.course?.track ? (
                      <Badge variant="dark">{quiz.course.track.name}</Badge>
                    ) : null}
                    <h2 className="pt-1 text-lg font-bold text-[#0F172A]">
                      <Link to={`/admin/quizzes/${quiz.id}`} className="hover:text-[#0284C7]">
                        {quiz.title}
                      </Link>
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {quiz.course?.title}
                      {quiz.module ? ` · ${quiz.module.title}` : ''}
                    </p>
                  </div>
                  <CourseStatusBadge status={quiz.status} />
                </div>

                <p className="mt-2 line-clamp-2 text-sm text-[#64748B]">{quiz.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                  <div>
                    <p className="text-[#64748B]">Questions</p>
                    <p className="font-bold text-[#0F172A]">{quiz._count?.questions ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Marks / Pass</p>
                    <p className="font-bold text-[#0F172A]">
                      {quiz.totalMarks} / {quiz.passingMarks}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Duration</p>
                    <p className="font-bold text-[#0F172A]">{quiz.durationMinutes} min</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4 text-xs">
                <div className="flex items-center gap-3 font-semibold">
                  {quiz.status === 'DRAFT' ? (
                    <button
                      type="button"
                      onClick={() => void handlePublish(quiz.id)}
                      className="text-[#0284C7] hover:text-[#0F172A]"
                    >
                      Publish
                    </button>
                  ) : null}
                  {quiz.status !== 'ARCHIVED' ? (
                    <button
                      type="button"
                      onClick={() => void handleArchive(quiz.id)}
                      className="text-[#64748B] hover:text-[#0F172A]"
                    >
                      Archive
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(quiz)}
                    className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <Link
                  to={`/admin/quizzes/${quiz.id}`}
                  className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:text-[#0F172A]"
                >
                  <span>Questions & Settings</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Quiz?"
        description={`Deleting "${deleteTarget?.title ?? ''}" will permanently remove all questions and student attempts for this quiz.`}
        confirmLabel="Delete Quiz"
        isProcessing={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
