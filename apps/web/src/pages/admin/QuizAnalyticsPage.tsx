import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CheckCircle2, ClipboardCheck, TrendingUp, XCircle } from 'lucide-react';
import {
  ATTEMPT_STATUSES,
  type AdminQuizDTO,
  type AttemptStatus,
  type CourseDTO,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type QuizAnalyticsItem,
  type QuizAnalyticsOverview,
  type QuizAttemptAnalyticsRow,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function QuizAnalyticsPage() {
  const [overview, setOverview] = useState<QuizAnalyticsOverview | null>(null);
  const [quizzes, setQuizzes] = useState<QuizAnalyticsItem[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [quizOptions, setQuizOptions] = useState<AdminQuizDTO[]>([]);

  const [trackFilter, setTrackFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [quizFilter, setQuizFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AttemptStatus>('');

  const [selectedQuiz, setSelectedQuiz] = useState<QuizAnalyticsItem | null>(null);
  const [attemptRows, setAttemptRows] = useState<QuizAttemptAnalyticsRow[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      api.get<{ courses: CourseDTO[] }>('/courses'),
      api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      api.get<{ quizzes: AdminQuizDTO[] }>('/quizzes'),
    ])
      .then(([tRes, cRes, bRes, qRes]) => {
        setTracks(tRes.data.tracks);
        setCourses(cRes.data.courses);
        setBatches(bRes.data.batches);
        setQuizOptions(qRes.data.quizzes);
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
      if (quizFilter) params.quizId = quizFilter;
      if (statusFilter) params.status = statusFilter;

      const [overviewRes, listRes] = await Promise.all([
        api.get<{ overview: QuizAnalyticsOverview }>('/analytics/quizzes/overview', { params }),
        api.get<{ quizzes: QuizAnalyticsItem[] }>('/analytics/quizzes', { params }),
      ]);
      setOverview(overviewRes.data.overview);
      setQuizzes(listRes.data.quizzes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz analytics'));
    } finally {
      setIsLoading(false);
    }
  }, [trackFilter, courseFilter, batchFilter, quizFilter, statusFilter]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleInspectQuiz = async (quiz: QuizAnalyticsItem) => {
    setSelectedQuiz(quiz);
    setIsLoadingDetail(true);
    try {
      const res = await api.get<{ attempts: QuizAttemptAnalyticsRow[] }>(
        `/analytics/quizzes/${quiz.quizId}`,
      );
      setAttemptRows(res.data.attempts);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz attempts'));
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const cards = overview
    ? [
        {
          label: 'Total / Published Quizzes',
          value: `${overview.totalQuizzes} / ${overview.publishedQuizzes}`,
          icon: <ClipboardCheck className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Total / Completed Attempts',
          value: `${overview.totalAttempts} / ${overview.completedAttempts}`,
          icon: <BarChart3 className="h-5 w-5 text-[#0F172A]" />,
        },
        {
          label: 'Average Score',
          value: `${overview.averagePercentage}%`,
          icon: <TrendingUp className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Pass Rate',
          value: `${overview.passPercentage}%`,
          icon: <CheckCircle2 className="h-5 w-5 text-[#0284C7]" />,
        },
        {
          label: 'Failure Rate',
          value: `${overview.failurePercentage}%`,
          icon: <XCircle className="h-5 w-5 text-[#1E293B]" />,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Quiz Analytics</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Track assessment participation, pass/fail outcomes, and student scores across tracks.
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
          value={quizFilter}
          onChange={(e) => setQuizFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Quizzes</option>
          {quizOptions.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | AttemptStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Attempt Statuses</option>
          {ATTEMPT_STATUSES.map((s) => (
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
            <p className="mt-3 text-2xl font-bold text-[#0F172A]">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Quiz-level Analytics</h2>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading quiz analytics...</div>
        ) : quizzes.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No quizzes match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Quiz</th>
                  <th className="px-6 py-3 font-semibold">Eligible / Started / Submitted</th>
                  <th className="px-6 py-3 font-semibold">Passed / Failed</th>
                  <th className="px-6 py-3 font-semibold">Avg / High / Low</th>
                  <th className="px-6 py-3 font-semibold text-right">Attempts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {quizzes.map((item) => (
                  <tr key={item.quizId} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{item.quizTitle}</p>
                      <p className="text-xs text-[#64748B]">
                        {item.courseTitle} · {item.trackName}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      {item.totalAssignedStudents} / {item.studentsStarted} /{' '}
                      {item.studentsSubmitted}
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      <span className="font-semibold text-[#0284C7]">{item.studentsPassed}</span> /{' '}
                      <span>{item.studentsFailed}</span>
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">
                      <span className="font-semibold text-[#0F172A]">
                        {item.averagePercentage}%
                      </span>{' '}
                      <span className="text-xs text-[#64748B]">
                        ({item.highestPercentage}% / {item.lowestPercentage}%)
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleInspectQuiz(item)}
                        className="text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                      >
                        View Attempts
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedQuiz ? (
        <div className="overflow-hidden rounded-2xl border border-[#BAE6FD] bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-[#BAE6FD] bg-[#F0F9FF] px-6 py-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Attempts — {selectedQuiz.quizTitle}
              </h3>
              <p className="text-xs text-[#64748B]">{selectedQuiz.courseTitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedQuiz(null)}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
            >
              Close
            </button>
          </div>

          {isLoadingDetail ? (
            <div className="p-8 text-center text-sm text-[#64748B]">Loading attempts...</div>
          ) : attemptRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              No attempts recorded for this quiz yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Student</th>
                    <th className="px-6 py-3 font-semibold">Attempt #</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold">Score</th>
                    <th className="px-6 py-3 font-semibold">Result</th>
                    <th className="px-6 py-3 font-semibold">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {attemptRows.map((row) => (
                    <tr key={row.attemptId}>
                      <td className="px-6 py-3.5">
                        <Link
                          to={`/admin/students/${row.studentId}`}
                          className="font-semibold text-[#0284C7] hover:underline"
                        >
                          {row.studentName}
                        </Link>
                        <p className="text-xs text-[#64748B]">{row.studentEmail}</p>
                      </td>
                      <td className="px-6 py-3.5 text-[#1E293B]">#{row.attemptNumber}</td>
                      <td className="px-6 py-3.5">
                        <Badge variant="neutral">{row.status}</Badge>
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-[#0F172A]">
                        {row.obtainedMarks} / {row.totalMarks} ({row.percentage}%)
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge variant={row.passed ? 'purple' : 'danger'}>
                          {row.passed ? 'Passed' : 'Failed'}
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-[#64748B]">
                        {row.submittedAt ? new Date(row.submittedAt).toLocaleString() : '—'}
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
