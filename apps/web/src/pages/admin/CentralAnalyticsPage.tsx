import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FolderGit2,
  GraduationCap,
  Layers,
  Users,
} from 'lucide-react';
import {
  DATE_RANGE_PRESETS,
  type CentralDashboardKPIsDTO,
  type CompletionCertificateAnalyticsDTO,
  type DateRangePreset,
  type InternshipBatchDTO,
  type InternshipOverviewAnalyticsDTO,
  type InternshipTrackDTO,
  type LearningOverviewAnalyticsDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function CentralAnalyticsPage() {
  const [preset, setPreset] = useState<DateRangePreset>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');

  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [kpis, setKpis] = useState<CentralDashboardKPIsDTO | null>(null);
  const [internships, setInternships] = useState<InternshipOverviewAnalyticsDTO | null>(null);
  const [learning, setLearning] = useState<LearningOverviewAnalyticsDTO | null>(null);
  const [completions, setCompletions] = useState<CompletionCertificateAnalyticsDTO | null>(null);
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
        // non-fatal
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const params: Record<string, string> = { preset };
        if (preset === 'CUSTOM') {
          if (startDate) params.startDate = startDate;
          if (endDate) params.endDate = endDate;
        }
        if (trackId) params.trackId = trackId;
        if (batchId) params.batchId = batchId;

        const [kRes, iRes, lRes, cRes] = await Promise.all([
          api.get<{ kpis: CentralDashboardKPIsDTO }>('/analytics/dashboard', { params }),
          api.get<{ overview: InternshipOverviewAnalyticsDTO }>(
            '/analytics/dashboard/internships',
            { params },
          ),
          api.get<{ overview: LearningOverviewAnalyticsDTO }>('/analytics/dashboard/learning', {
            params,
          }),
          api.get<{ summary: CompletionCertificateAnalyticsDTO }>('/analytics/completions', {
            params,
          }),
        ]);
        setKpis(kRes.data.kpis);
        setInternships(iRes.data.overview);
        setLearning(lRes.data.overview);
        setCompletions(cRes.data.summary);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, [preset, startDate, endDate, trackId, batchId]);

  const kpiCards = kpis
    ? [
        { label: 'Total Students', value: kpis.totalStudents, icon: <Users className="h-4 w-4" /> },
        {
          label: 'Active Students',
          value: kpis.activeStudents,
          icon: <Users className="h-4 w-4" />,
        },
        {
          label: 'Upcoming Internships',
          value: kpis.upcomingInternships,
          icon: <GraduationCap className="h-4 w-4" />,
        },
        {
          label: 'Active Internships',
          value: kpis.activeInternships,
          icon: <GraduationCap className="h-4 w-4" />,
        },
        {
          label: 'Completed Internships',
          value: kpis.completedInternships,
          icon: <GraduationCap className="h-4 w-4" />,
        },
        { label: 'Tracks', value: kpis.totalTracks, icon: <Layers className="h-4 w-4" /> },
        {
          label: 'Published Courses',
          value: kpis.publishedCourses,
          icon: <BookOpen className="h-4 w-4" />,
        },
        { label: 'Lessons', value: kpis.totalLessons, icon: <BookOpen className="h-4 w-4" /> },
        {
          label: 'Quizzes',
          value: kpis.totalQuizzes,
          icon: <ClipboardCheck className="h-4 w-4" />,
        },
        {
          label: 'Assignments',
          value: kpis.totalAssignments,
          icon: <FileCheck2 className="h-4 w-4" />,
        },
        {
          label: 'Projects',
          value: kpis.totalProjects,
          icon: <FolderGit2 className="h-4 w-4" />,
        },
        {
          label: 'Certificates Issued',
          value: kpis.certificatesIssued,
          icon: <Award className="h-4 w-4" />,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Centralized Analytics</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Organization-wide SR CODE LABS internship KPIs, engagement metrics, and completion
            trends (IST).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/analytics/students"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Student Performance
          </Link>
          <Link
            to="/admin/analytics/tracks-batches"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Tracks, Batches & Courses
          </Link>
          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Reports & Exports
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm md:grid-cols-5">
        <select
          value={preset}
          onChange={(e) => setPreset(e.target.value as DateRangePreset)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          {DATE_RANGE_PRESETS.map((p) => (
            <option key={p} value={p}>
              {p.replace(/_/g, ' ')}
            </option>
          ))}
        </select>

        {preset === 'CUSTOM' ? (
          <>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </>
        ) : null}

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
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} — {b.name}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading analytics...
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {kpiCards.map((c) => (
              <div key={c.label} className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="text-xs font-medium">{c.label}</span>
                  {c.icon}
                </div>
                <p className="mt-2 text-2xl font-bold text-[#0F172A]">{c.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Learning Overview */}
            {learning ? (
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-[#0284C7]" />
                  <h2 className="text-base font-semibold text-[#0F172A]">Learning Overview</h2>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Lessons Completed</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {learning.totalLessonsCompleted}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Avg Video Progress (Est.)</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {learning.averageVideoProgress}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Quiz Participation / Avg</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {learning.quizParticipationCount} ({learning.averageQuizScore}%)
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Project Completion Rate</p>
                    <p className="mt-1 text-lg font-bold text-[#0284C7]">
                      {learning.projectCompletionRate}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Assignment Submission Rate</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {learning.assignmentSubmissionRate}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Assignment Review Rate</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {learning.assignmentReviewCompletionRate}%
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#64748B]">{learning.videoTelemetryNote}</p>
              </div>
            ) : null}

            {/* Completion & Certificate Analytics */}
            {completions ? (
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-[#0284C7]" />
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Completion & Certificates
                  </h2>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Eligible Students</p>
                    <p className="mt-1 text-lg font-bold text-[#0284C7]">
                      {completions.eligibleStudents}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Approved Completions</p>
                    <p className="mt-1 text-lg font-bold text-emerald-700">
                      {completions.approvedCompletions}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Rejected / Not Eligible</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {completions.rejectedCompletions} / {completions.notEligibleStudents}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Issued / Revoked / Reissued</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A]">
                      {completions.certificatesIssued} / {completions.certificatesRevoked} /{' '}
                      {completions.certificatesReissued}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Enrolment by Track & Upcoming End Dates */}
          {internships ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#0F172A]">Enrolment by Track</h2>
                  <Badge variant="purple">
                    Completion Rate: {internships.internshipCompletionRate}%
                  </Badge>
                </div>
                <div className="mt-4 space-y-3">
                  {internships.enrolmentByTrack.map((t) => {
                    const max = Math.max(
                      1,
                      ...internships.enrolmentByTrack.map((x) => x.studentCount),
                    );
                    return (
                      <div key={t.trackId} className="space-y-1 text-xs">
                        <div className="flex justify-between font-medium text-[#1E293B]">
                          <span>{t.trackName}</span>
                          <span>{t.studentCount} students</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                          <div
                            className="h-full bg-[#0284C7]"
                            style={{ width: `${Math.round((t.studentCount / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Upcoming Internship End Dates (Next 30 Days)
                </h2>
                {internships.upcomingEndDates.length === 0 ? (
                  <p className="mt-4 text-sm text-[#64748B]">
                    No active internships ending within the next 30 days.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5 text-xs">
                    {internships.upcomingEndDates.map((u) => (
                      <div
                        key={u.studentId}
                        className="flex items-center justify-between rounded-xl border border-[#CBD5E1] px-3.5 py-2.5"
                      >
                        <div>
                          <Link
                            to={`/admin/analytics/students/${u.studentId}`}
                            className="font-semibold text-[#0F172A] hover:text-[#0284C7]"
                          >
                            {u.studentName}
                          </Link>
                          <p className="text-[#64748B]">{u.trackName ?? 'No track'}</p>
                        </div>
                        <span className="font-medium text-[#1E293B]">
                          {new Date(u.endDate).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
