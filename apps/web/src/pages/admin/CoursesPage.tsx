import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Layers, Plus } from 'lucide-react';
import {
  COURSE_STATUSES,
  type CourseDTO,
  type CourseStatus,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { CourseStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function CoursesPage() {
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [trackFilter, setTrackFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | CourseStatus>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCourses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (trackFilter) params.trackId = trackFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<{ courses: CourseDTO[] }>('/courses', { params });
      setCourses(res.data.courses);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load courses'));
    } finally {
      setIsLoading(false);
    }
  }, [trackFilter, statusFilter]);

  useEffect(() => {
    void api
      .get<{ tracks: InternshipTrackDTO[] }>('/tracks')
      .then((res) => setTracks(res.data.tracks))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void fetchCourses();
  }, [fetchCourses]);

  const handleStatusChange = async (courseId: string, status: CourseStatus) => {
    setError(null);
    try {
      const res = await api.patch<{ course: CourseDTO }>(`/courses/${courseId}/status`, { status });
      setCourses((prev) => prev.map((c) => (c.id === courseId ? res.data.course : c)));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update course status'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Course Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Build and publish structured weekly curricula for each internship track.
          </p>
        </div>

        <Link
          to="/admin/courses/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>Create Course</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2">
        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Internship Tracks</option>
          {tracks.map((track) => (
            <option key={track.id} value={track.id}>
              {track.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | CourseStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Statuses</option>
          {COURSE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading courses...</div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No courses found</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Create a curriculum course for an internship track to start adding modules and lessons.
          </p>
          <Link
            to="/admin/courses/new"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
          >
            <Plus className="h-4 w-4" />
            <span>Create Course</span>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs transition hover:border-[#BAE6FD]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    {course.track ? <Badge variant="dark">{course.track.name}</Badge> : null}
                    <h2 className="pt-1 text-lg font-bold text-[#0F172A]">
                      <Link to={`/admin/courses/${course.id}`} className="hover:text-[#0284C7]">
                        {course.title}
                      </Link>
                    </h2>
                  </div>
                  <CourseStatusBadge status={course.status} />
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-[#64748B]">{course.description}</p>
              </div>

              <div className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-4">
                <div className="flex items-center gap-4 text-xs font-medium text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>{course._count?.modules ?? 0} modules</span>
                  </span>
                  <span>{course._count?.lessons ?? 0} lessons</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    {course.status !== 'PUBLISHED' ? (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(course.id, 'PUBLISHED')}
                        className="text-[#0284C7] hover:text-[#0F172A]"
                      >
                        Publish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(course.id, 'DRAFT')}
                        className="text-[#64748B] hover:text-[#0F172A]"
                      >
                        Unpublish
                      </button>
                    )}
                    {course.status !== 'ARCHIVED' ? (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(course.id, 'ARCHIVED')}
                        className="text-[#64748B] hover:text-[#0F172A]"
                      >
                        Archive
                      </button>
                    ) : null}
                  </div>

                  <Link
                    to={`/admin/courses/${course.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                  >
                    <span>Manage Curriculum</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
