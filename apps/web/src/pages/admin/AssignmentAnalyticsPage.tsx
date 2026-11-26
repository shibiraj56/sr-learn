import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CheckCircle2, Clock, FileCheck2, TrendingUp } from 'lucide-react';
import {
  SUBMISSION_STATUSES,
  type AdminAssignmentDTO,
  type AssignmentAnalyticsItem,
  type AssignmentAnalyticsOverview,
  type CourseDTO,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type SubmissionStatus,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

export function AssignmentAnalyticsPage() {
  const [overview, setOverview] = useState<AssignmentAnalyticsOverview | null>(null);
  const [items, setItems] = useState<AssignmentAnalyticsItem[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [assignmentOptions, setAssignmentOptions] = useState<AdminAssignmentDTO[]>([]);

  const [trackFilter, setTrackFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | SubmissionStatus>('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      api.get<{ courses: CourseDTO[] }>('/courses'),
      api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      api.get<{ assignments: AdminAssignmentDTO[] }>('/tasks'),
    ])
      .then(([tRes, cRes, bRes, aRes]) => {
        setTracks(tRes.data.tracks);
        setCourses(cRes.data.courses);
        setBatches(bRes.data.batches);
        setAssignmentOptions(aRes.data.assignments);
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
      if (assignmentFilter) params.assignmentId = assignmentFilter;
      if (statusFilter) params.status = statusFilter;

      const [ovRes, listRes] = await Promise.all([
        api.get<{ overview: AssignmentAnalyticsOverview }>('/analytics/assignments/overview', {
          params,
        }),
        api.get<{ assignments: AssignmentAnalyticsItem[] }>('/analytics/assignments', { params }),
      ]);
      setOverview(ovRes.data.overview);
      setItems(listRes.data.assignments);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assignment analytics'));
    } finally {
      setIsLoading(false);
    }
  }, [trackFilter, courseFilter, batchFilter, assignmentFilter, statusFilter]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const cards = overview
    ? [
        {
          label: 'Total / Published Tasks',
          value: `${overview.totalAssignments} / ${overview.publishedAssignments}`,
          icon: <FileCheck2 className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Total Submissions',
          value: overview.totalSubmissions,
          icon: <BarChart3 className="h-5 w-5 text-[#0F172A]" />,
        },
        {
          label: 'Pending / Reviewed',
          value: `${overview.pendingReviews} / ${overview.reviewedSubmissions}`,
          icon: <Clock className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Late Submissions',
          value: overview.lateSubmissions,
          icon: <Clock className="h-5 w-5 text-[#1E293B]" />,
        },
        {
          label: 'Avg. Score / Pass Rate',
          value: `${overview.averageMarksPercentage}% / ${overview.passPercentage}%`,
          icon: <TrendingUp className="h-5 w-5 text-[#0284C7]" />,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Assignment Analytics</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Monitor task submission volume, pending reviews, late submissions, and student scores.
        </p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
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
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} — {b.name}
            </option>
          ))}
        </select>

        <select
          value={assignmentFilter}
          onChange={(e) => setAssignmentFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Assignments</option>
          {assignmentOptions.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | SubmissionStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Submission Statuses</option>
          {SUBMISSION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B]">{card.label}</span>
              {card.icon}
            </div>
            <p className="mt-3 text-xl font-bold text-[#0F172A]">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-[#CBD5E1] px-6 py-4">
          <CheckCircle2 className="h-4 w-4 text-[#0284C7]" />
          <h2 className="text-base font-semibold text-[#0F172A]">Assignment-level Analytics</h2>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading analytics...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No assignments match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Assignment</th>
                  <th className="px-6 py-3 font-semibold">Assigned / Submitted</th>
                  <th className="px-6 py-3 font-semibold">Pending / Reviewed / Late</th>
                  <th className="px-6 py-3 font-semibold">Avg / High / Low</th>
                  <th className="px-6 py-3 font-semibold text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((item) => (
                  <tr key={item.assignmentId} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{item.title}</p>
                      <p className="text-xs text-[#64748B]">
                        {item.courseTitle} · {item.trackName}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      {item.assignedStudentCount} / {item.submissionCount}
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      {item.pendingCount} / {item.reviewedCount} / {item.lateCount}
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      <span className="font-semibold text-[#0284C7]">{item.averageScore}</span>{' '}
                      <span className="text-xs text-[#64748B]">
                        ({item.highestScore} / {item.lowestScore} of {item.totalMarks})
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/admin/tasks/${item.assignmentId}`}
                        className="text-xs font-semibold text-[#0284C7] hover:underline"
                      >
                        Submissions
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
