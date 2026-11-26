import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import type {
  InternshipBatchDTO,
  InternshipTrackDTO,
  PaginationMetaDTO,
  StudentPerformanceProfileDTO,
  StudentPerformanceRowDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentAnalyticsPage() {
  const { studentId } = useParams<{ studentId: string }>();

  if (studentId) {
    return <StudentProfileAnalyticsView studentId={studentId} />;
  }

  return <StudentPerformanceTableView />;
}

function StudentPerformanceTableView() {
  const [students, setStudents] = useState<StudentPerformanceRowDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMetaDTO | null>(null);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [search, setSearch] = useState('');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [tRes, bRes] = await Promise.all([
          api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
          api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
        ]);
        setTracks(tRes.data.tracks);
        setBatches(bRes.data.batches);
      } catch {
        // ignore
      }
    })();
  }, []);

  const loadList = async (targetPage = page) => {
    setIsLoading(true);
    setError('');
    try {
      const params: Record<string, string | number> = { page: targetPage, pageSize: 15 };
      if (search.trim()) params.search = search.trim();
      if (trackId) params.trackId = trackId;
      if (batchId) params.batchId = batchId;
      const res = await api.get<{
        students: StudentPerformanceRowDTO[];
        pagination: PaginationMetaDTO;
      }>('/analytics/students', { params });
      setStudents(res.data.students);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadList(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, trackId, batchId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Analytics
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Student Performance Analytics</h1>
            <p className="text-sm text-[#64748B]">
              Cross-module performance metrics across lessons, quizzes, assignments, and projects.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          void loadList(1);
        }}
        className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 md:grid-cols-4"
      >
        <div className="relative md:col-span-2">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student..."
            className="w-full rounded-xl border border-[#CBD5E1] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>
        <select
          value={trackId}
          onChange={(e) => {
            setTrackId(e.target.value);
            setPage(1);
          }}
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
          value={batchId}
          onChange={(e) => {
            setBatchId(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} — {b.name}
            </option>
          ))}
        </select>
      </form>

      {error ? <Alert variant="error" message={error} /> : null}

      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Track / Batch</th>
                <th className="px-4 py-3">Course %</th>
                <th className="px-4 py-3">Quiz Avg</th>
                <th className="px-4 py-3">Assign Avg</th>
                <th className="px-4 py-3">Project Avg</th>
                <th className="px-4 py-3">Pending</th>
                <th className="px-4 py-3">Completion</th>
                <th className="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#64748B]">
                    Loading student performance...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#64748B]">
                    No students match the selected filters.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.studentId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F172A]">{s.fullName}</div>
                      <div className="text-xs text-[#64748B]">{s.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#1E293B]">
                      <div>{s.trackName ?? '—'}</div>
                      <div className="text-[#64748B]">{s.batchCode ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-[#1E293B]">{s.learningCompletionPercentage}%</td>
                    <td className="px-4 py-3 text-[#1E293B]">{s.averageQuizPercentage}%</td>
                    <td className="px-4 py-3 text-[#1E293B]">{s.assignmentAverageScore}%</td>
                    <td className="px-4 py-3 text-[#1E293B]">{s.projectAverageScore}%</td>
                    <td className="px-4 py-3 text-[#1E293B]">{s.pendingReviews}</td>
                    <td className="px-4 py-3">
                      <Badge variant={s.completionStatus === 'APPROVED' ? 'success' : 'purple'}>
                        {s.completionStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/admin/analytics/students/${s.studentId}`}
                        className="rounded-lg bg-[#0284C7] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0369A1]"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pagination && pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-[#CBD5E1] px-4 py-3 text-xs text-[#64748B]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} students)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-[#CBD5E1] px-3 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-[#CBD5E1] px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StudentProfileAnalyticsView({ studentId }: { studentId: string }) {
  const [profile, setProfile] = useState<StudentPerformanceProfileDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      try {
        const res = await api.get<{ profile: StudentPerformanceProfileDTO }>(
          `/analytics/students/${studentId}`,
        );
        setProfile(res.data.profile);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, [studentId]);

  if (isLoading) return <div className="p-8 text-center text-sm text-[#64748B]">Loading...</div>;
  if (!profile) return <Alert variant="error" message={error || 'Student not found'} />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/analytics/students"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Students
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">{profile.fullName}</h1>
            <p className="text-sm text-[#64748B]">
              {profile.email} · {profile.trackName ?? 'No Track'} ·{' '}
              {profile.batchCode ?? 'No Batch'}
            </p>
          </div>
        </div>
        <Badge variant={profile.completionStatus === 'APPROVED' ? 'success' : 'purple'}>
          {profile.completionStatus}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Course Progress</p>
          <p className="mt-1 text-2xl font-bold text-[#0F172A]">
            {profile.learningCompletionPercentage}%
          </p>
          <p className="text-xs text-[#64748B]">
            {profile.completedLessons}/{profile.totalPublishedLessons} lessons
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Quiz Average</p>
          <p className="mt-1 text-2xl font-bold text-[#0F172A]">{profile.averageQuizPercentage}%</p>
          <p className="text-xs text-[#64748B]">
            {profile.passedQuizzesCount}/{profile.totalQuizzesCount} passed
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Assignments Avg</p>
          <p className="mt-1 text-2xl font-bold text-[#0F172A]">
            {profile.assignmentAverageScore}%
          </p>
          <p className="text-xs text-[#64748B]">
            {profile.approvedAssignments}/{profile.totalAssignmentsCount} approved
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Projects Avg</p>
          <p className="mt-1 text-2xl font-bold text-[#0284C7]">{profile.projectAverageScore}%</p>
          <p className="text-xs text-[#64748B]">
            {profile.completedProjectsCount}/{profile.assignedProjectsCount} completed
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#64748B]">
          Calculation Methodology
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-[#64748B]">
          {profile.methodologyNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
