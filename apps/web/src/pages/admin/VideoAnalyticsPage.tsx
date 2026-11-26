import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CheckCircle2, Eye, PlayCircle, Video } from 'lucide-react';
import {
  PROGRESS_STATUSES,
  type CourseDTO,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type LessonStudentProgressRow,
  type LessonVideoAnalyticsItem,
  type ProgressStatus,
  type VideoAnalyticsOverview,
} from '@sr-learn/shared';
import { LessonProgressBadge } from '../../components/curriculum/LessonProgressBadge';
import { formatSeconds } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

export function VideoAnalyticsPage() {
  const [overview, setOverview] = useState<VideoAnalyticsOverview | null>(null);
  const [lessons, setLessons] = useState<LessonVideoAnalyticsItem[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);

  const [trackFilter, setTrackFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ProgressStatus>('');

  const [selectedLesson, setSelectedLesson] = useState<LessonVideoAnalyticsItem | null>(null);
  const [studentRows, setStudentRows] = useState<LessonStudentProgressRow[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      api.get<{ courses: CourseDTO[] }>('/courses'),
      api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
    ])
      .then(([tRes, cRes, bRes]) => {
        setTracks(tRes.data.tracks);
        setCourses(cRes.data.courses);
        setBatches(bRes.data.batches);
      })
      .catch(() => {});
  }, []);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (trackFilter) params.trackId = trackFilter;
      if (courseFilter) params.courseId = courseFilter;
      if (batchFilter) params.batchId = batchFilter;
      if (statusFilter) params.status = statusFilter;

      const [overviewRes, lessonsRes] = await Promise.all([
        api.get<{ overview: VideoAnalyticsOverview }>('/analytics/video/overview', { params }),
        api.get<{ lessons: LessonVideoAnalyticsItem[] }>('/analytics/video/lessons', { params }),
      ]);
      setOverview(overviewRes.data.overview);
      setLessons(lessonsRes.data.lessons);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load video analytics'));
    } finally {
      setIsLoading(false);
    }
  }, [trackFilter, courseFilter, batchFilter, statusFilter]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleInspectLesson = async (lesson: LessonVideoAnalyticsItem) => {
    setSelectedLesson(lesson);
    setIsLoadingDetail(true);
    try {
      const res = await api.get<{ students: LessonStudentProgressRow[] }>(
        `/analytics/video/lessons/${lesson.lessonId}`,
      );
      setStudentRows(res.data.students);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load lesson student progress'));
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const summaryCards = overview
    ? [
        {
          label: 'Published Video Lessons',
          value: overview.totalPublishedVideoLessons,
          icon: <Video className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Total Student Video Views',
          value: overview.totalStudentViews,
          icon: <Eye className="h-5 w-5 text-[#0F172A]" />,
        },
        {
          label: 'Videos Completed',
          value: overview.totalCompletedVideos,
          icon: <CheckCircle2 className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Videos In Progress',
          value: overview.totalInProgressVideos,
          icon: <PlayCircle className="h-5 w-5 text-[#0F172A]" />,
        },
        {
          label: 'Avg. Observed Progress',
          value: `${overview.averageProgressPercentage}%`,
          icon: <BarChart3 className="h-5 w-5 text-[#0284C7]" />,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Video Analytics</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Monitor student video engagement, watched durations, and lesson completion across tracks.
        </p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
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
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} — {b.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | ProgressStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Progress Statuses</option>
          {PROGRESS_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B]">{card.label}</span>
              {card.icon}
            </div>
            <p className="mt-3 text-2xl font-bold text-[#0F172A]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Lesson-wise Analytics Table */}
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Lesson-wise Video Analytics</h2>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading analytics...</div>
        ) : lessons.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No published video lessons match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Lesson</th>
                  <th className="px-6 py-3 font-semibold">Course / Track</th>
                  <th className="px-6 py-3 font-semibold">Started</th>
                  <th className="px-6 py-3 font-semibold">In Progress</th>
                  <th className="px-6 py-3 font-semibold">Completed</th>
                  <th className="px-6 py-3 font-semibold">Avg. Progress</th>
                  <th className="px-6 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {lessons.map((item) => (
                  <tr key={item.lessonId} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{item.lessonTitle}</p>
                      {item.videoDurationSeconds ? (
                        <p className="text-xs text-[#64748B]">
                          Duration: {formatSeconds(item.videoDurationSeconds)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      <p>{item.courseTitle}</p>
                      <p className="text-xs text-[#64748B]">{item.trackName}</p>
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#0F172A]">
                      {item.studentsStarted}
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">{item.studentsInProgress}</td>
                    <td className="px-6 py-3.5 text-[#1E293B]">{item.studentsCompleted}</td>
                    <td className="px-6 py-3.5 font-semibold text-[#0284C7]">
                      {item.averageProgressPercentage}%
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleInspectLesson(item)}
                        className="text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                      >
                        View Students
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Per-Lesson Student Breakdown */}
      {selectedLesson ? (
        <div className="overflow-hidden rounded-2xl border border-[#BAE6FD] bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-[#BAE6FD] bg-[#F0F9FF] px-6 py-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Student Progress — {selectedLesson.lessonTitle}
              </h3>
              <p className="text-xs text-[#64748B]">{selectedLesson.courseTitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedLesson(null)}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
            >
              Close
            </button>
          </div>

          {isLoadingDetail ? (
            <div className="p-8 text-center text-sm text-[#64748B]">Loading student rows...</div>
          ) : studentRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              No students have opened this video lesson yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Student</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold">Watched</th>
                    <th className="px-6 py-3 font-semibold">Progress</th>
                    <th className="px-6 py-3 font-semibold">Last Watched</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {studentRows.map((row) => (
                    <tr key={row.studentId}>
                      <td className="px-6 py-3.5">
                        <Link
                          to={`/admin/students/${row.studentId}`}
                          className="font-semibold text-[#0284C7] hover:underline"
                        >
                          {row.studentName}
                        </Link>
                        <p className="text-xs text-[#64748B]">{row.studentEmail}</p>
                      </td>
                      <td className="px-6 py-3.5">
                        <LessonProgressBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5 text-[#1E293B]">
                        {formatSeconds(row.watchedSeconds)}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-[#0F172A]">
                        {row.progressPercentage}%
                      </td>
                      <td className="px-6 py-3.5 text-xs text-[#64748B]">
                        {row.lastWatchedAt ? new Date(row.lastWatchedAt).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
