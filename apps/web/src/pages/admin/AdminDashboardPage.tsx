import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FolderGit2,
  Layers,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminDashboardSummary,
  CentralDashboardKPIsDTO,
  CompletionCertificateAnalyticsDTO,
  LearningOverviewAnalyticsDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Card, LoadingSkeleton, PageHeader, StatCard } from '../../components/ui/Primitives';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardSummary | null>(null);
  const [kpis, setKpis] = useState<CentralDashboardKPIsDTO | null>(null);
  const [learning, setLearning] = useState<LearningOverviewAnalyticsDTO | null>(null);
  const [completions, setCompletions] = useState<CompletionCertificateAnalyticsDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [dashRes, kpiRes, learnRes, compRes] = await Promise.all([
          api.get<AdminDashboardSummary>('/dashboard/admin'),
          api.get<{ kpis: CentralDashboardKPIsDTO }>('/analytics/dashboard'),
          api.get<{ overview: LearningOverviewAnalyticsDTO }>('/analytics/dashboard/learning'),
          api.get<{ summary: CompletionCertificateAnalyticsDTO }>('/analytics/completions'),
        ]);
        if (!active) return;
        setData(dashRes.data);
        setKpis(kpiRes.data.kpis);
        setLearning(learnRes.data.overview);
        setCompletions(compRes.data.summary);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load dashboard summary'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-[#E2E8F0]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#E2E8F0]" />
          ))}
        </div>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Unable to load dashboard'} />;
  }

  const maxTrackCount = Math.max(1, ...data.trackDistribution.map((t) => t.studentCount));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="SR CODE LABS internship operations, learning engagement, and completion overview."
        actions={
          <>
            <Link
              to="/admin/analytics"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] transition hover:bg-[#F1F5F9]"
            >
              <BarChart3 className="h-4 w-4 text-[#0284C7]" />
              <span>Central Analytics</span>
            </Link>
            <Link
              to="/admin/students/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0369A1]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Add Student</span>
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={kpis?.totalStudents ?? data.stats.totalStudents}
          hint={`${kpis?.activeStudents ?? data.stats.activeStudents} active accounts`}
          icon={<Users className="h-4 w-4" />}
          tone="sky"
        />
        <StatCard
          label="Active Internships"
          value={kpis?.activeInternships ?? data.stats.activeInternships}
          hint={`${kpis?.upcomingInternships ?? data.stats.upcomingInternships} upcoming · ${kpis?.completedInternships ?? data.stats.completedInternships} completed`}
          icon={<CalendarRange className="h-4 w-4" />}
          tone="sky"
        />
        <StatCard
          label="Published Courses"
          value={kpis?.publishedCourses ?? 0}
          hint={`${kpis?.totalLessons ?? 0} published lessons · ${kpis?.totalTracks ?? data.stats.totalTracks} tracks`}
          icon={<BookOpen className="h-4 w-4" />}
          tone="silver"
        />
        <StatCard
          label="Certificates Issued"
          value={kpis?.certificatesIssued ?? 0}
          hint={`${completions?.approvedCompletions ?? 0} approved completions`}
          icon={<Award className="h-4 w-4" />}
          tone="success"
        />
      </div>

      {/* Secondary Module KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Published Quizzes"
          value={kpis?.totalQuizzes ?? 0}
          hint={learning ? `Avg score: ${learning.averageQuizScore}%` : undefined}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="silver"
        />
        <StatCard
          label="Published Assignments"
          value={kpis?.totalAssignments ?? 0}
          hint={learning ? `Submission rate: ${learning.assignmentSubmissionRate}%` : undefined}
          icon={<FileCheck2 className="h-4 w-4" />}
          tone="silver"
        />
        <StatCard
          label="Published Projects"
          value={kpis?.totalProjects ?? 0}
          hint={learning ? `Completion rate: ${learning.projectCompletionRate}%` : undefined}
          icon={<FolderGit2 className="h-4 w-4" />}
          tone="sky"
        />
        <StatCard
          label="Eligible for Graduation"
          value={completions?.eligibleStudents ?? 0}
          hint={`${completions?.pendingApprovals ?? 0} pending review`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      {/* Charts & Learning Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0284C7]" />
              <h2 className="text-base font-bold text-[#0F172A]">Student Enrolment by Track</h2>
            </div>
            <Link
              to="/admin/tracks"
              className="text-xs font-semibold text-[#0284C7] hover:underline"
            >
              Manage Tracks →
            </Link>
          </div>
          <div className="mt-5 space-y-3.5">
            {data.trackDistribution.length === 0 ? (
              <p className="text-sm text-[#64748B]">No active track assignments yet.</p>
            ) : (
              data.trackDistribution.map((track) => (
                <div key={track.trackId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E293B]">{track.trackName}</span>
                    <span className="font-bold text-[#0284C7]">
                      {track.studentCount} student{track.studentCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                      style={{
                        width: `${Math.max(4, Math.round((track.studentCount / maxTrackCount) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {learning ? (
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#0284C7]" />
                <h2 className="text-base font-bold text-[#0F172A]">Learning & Assessment Pulse</h2>
              </div>
              <Link
                to="/admin/reports"
                className="text-xs font-semibold text-[#0284C7] hover:underline"
              >
                Export Reports →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Lessons Completed</p>
                <p className="mt-1 text-lg font-bold text-[#0F172A]">
                  {learning.totalLessonsCompleted}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Video Engagement</p>
                <p className="mt-1 text-lg font-bold text-[#0284C7]">
                  {learning.averageVideoProgress}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Quiz Avg Score</p>
                <p className="mt-1 text-lg font-bold text-[#0F172A]">
                  {learning.averageQuizScore}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Task Submission</p>
                <p className="mt-1 text-lg font-bold text-[#0F172A]">
                  {learning.assignmentSubmissionRate}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Task Review Rate</p>
                <p className="mt-1 text-lg font-bold text-[#0F172A]">
                  {learning.assignmentReviewCompletionRate}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Project Completion</p>
                <p className="mt-1 text-lg font-bold text-[#16A34A]">
                  {learning.projectCompletionRate}%
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[#94A3B8]">{learning.videoTelemetryNote}</p>
          </Card>
        ) : null}
      </div>

      {/* Recent Students & Assignments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <h2 className="text-base font-bold text-[#0F172A]">Recent Students</h2>
            <Link
              to="/admin/students"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {data.recentStudents.length === 0 ? (
              <p className="p-6 text-sm text-[#64748B]">No students registered yet.</p>
            ) : (
              data.recentStudents.map((s) => (
                <Link
                  key={s.id}
                  to={`/admin/students/${s.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#F8FAFC]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">{s.fullName}</p>
                    <p className="truncate text-xs text-[#64748B]">{s.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <InternshipStatusBadge
                      status={s.studentProfile?.internshipStatus ?? 'UPCOMING'}
                    />
                    <Badge variant={s.isActive ? 'success' : 'neutral'}>
                      {s.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <h2 className="text-base font-bold text-[#0F172A]">Recent Track Assignments</h2>
            <Link
              to="/admin/assignments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              <span>Manage</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {data.recentAssignments.length === 0 ? (
              <p className="p-6 text-sm text-[#64748B]">No recent track assignments.</p>
            ) : (
              data.recentAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {a.student?.fullName ?? 'Student'}
                    </p>
                    <p className="truncate text-xs text-[#64748B]">
                      {a.track.name}
                      {a.batch ? ` · ${a.batch.code}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                    <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>{new Date(a.assignedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
