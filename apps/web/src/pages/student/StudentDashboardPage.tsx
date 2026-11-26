import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FolderGit2,
  Layers,
  PlayCircle,
} from 'lucide-react';
import {
  formatInternshipDuration,
  type CertificateDTO,
  type InternshipCompletionDTO,
  type StudentAssignmentDTO,
  type StudentDashboardData,
  type StudentLearningCourseResponse,
  type StudentProjectSummaryDTO,
  type StudentQuizSummaryDTO,
} from '@sr-learn/shared';
import { VideoProgressBar } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Card, LoadingSkeleton, StatCard } from '../../components/ui/Primitives';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentDashboardPage() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [courseData, setCourseData] = useState<StudentLearningCourseResponse | null>(null);
  const [quizzes, setQuizzes] = useState<StudentQuizSummaryDTO[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignmentDTO[]>([]);
  const [projects, setProjects] = useState<StudentProjectSummaryDTO[]>([]);
  const [completion, setCompletion] = useState<InternshipCompletionDTO | null>(null);
  const [certificates, setCertificates] = useState<CertificateDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const dashRes = await api.get<StudentDashboardData>('/dashboard/student');
        if (!active) return;
        setData(dashRes.data);

        const [cRes, qRes, aRes, pRes, compRes, certRes] = await Promise.allSettled([
          api.get<StudentLearningCourseResponse>('/learning/my-course'),
          api.get<{ quizzes: StudentQuizSummaryDTO[] }>('/learning/quizzes'),
          api.get<{ assignments: StudentAssignmentDTO[] }>('/learning/assignments'),
          api.get<{ projects: StudentProjectSummaryDTO[] }>('/learning/projects'),
          api.get<{ completion: InternshipCompletionDTO | null }>('/learning/completion'),
          api.get<{ certificates: CertificateDTO[] }>('/learning/certificates'),
        ]);
        if (!active) return;
        if (cRes.status === 'fulfilled') setCourseData(cRes.value.data);
        if (qRes.status === 'fulfilled') setQuizzes(qRes.value.data.quizzes);
        if (aRes.status === 'fulfilled') setAssignments(aRes.value.data.assignments);
        if (pRes.status === 'fulfilled') setProjects(pRes.value.data.projects);
        if (compRes.status === 'fulfilled') setCompletion(compRes.value.data.completion);
        if (certRes.status === 'fulfilled') setCertificates(certRes.value.data.certificates);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load student dashboard'));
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
        <div className="h-32 animate-pulse rounded-xl bg-[#E2E8F0]" />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Unable to load dashboard'} />;
  }

  const profile = data.student.studentProfile;
  const durationLabel = formatInternshipDuration(
    profile?.internshipStartDate ?? null,
    profile?.internshipEndDate ?? null,
  );

  // Find next incomplete lesson for "Continue Learning"
  const nextLesson = courseData?.course?.modules
    ?.flatMap((m) => m.lessons ?? [])
    .find((l) => l.progress?.status !== 'COMPLETED');

  const coursePct = courseData?.course?.progressSummary?.completionPercentage ?? 0;
  const pendingAssignments = assignments.filter((a) => !a.latestSubmission);
  const pendingQuizzes = quizzes.filter((q) => q.attemptsUsed === 0);

  return (
    <div className="space-y-6">
      {/* Welcome & Continue Learning Banner */}
      <Card className="border-[#BAE6FD] bg-[#F0F9FF] p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="sky">SR CODE LABS Intern</Badge>
              <InternshipStatusBadge status={profile?.internshipStatus ?? 'UPCOMING'} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Welcome back, {data.student.fullName}
            </h1>
            <p className="text-sm text-[#64748B]">
              {data.assignedTrack
                ? `Track: ${data.assignedTrack.track.name}${data.assignedBatch ? ` · Batch ${data.assignedBatch.code}` : ''} · Duration: ${durationLabel}`
                : 'No internship track assigned yet. Contact your mentor.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {nextLesson ? (
              <Link
                to={`/student/lessons/${nextLesson.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0369A1]"
              >
                <PlayCircle className="h-4 w-4" />
                <span>Continue Learning</span>
              </Link>
            ) : (
              <Link
                to="/student/course"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0369A1]"
              >
                <BookOpen className="h-4 w-4" />
                <span>Open My Course</span>
              </Link>
            )}
            <Link
              to="/student/completion"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E293B] transition hover:bg-[#F8FAFC]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#0284C7]" />
              <span>Completion Status</span>
            </Link>
          </div>
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Course Progress"
          value={`${coursePct}%`}
          hint={
            courseData?.course?.progressSummary
              ? `${courseData.course.progressSummary.completedLessons}/${courseData.course.progressSummary.totalLessons} lessons`
              : 'No published course'
          }
          icon={<BookOpen className="h-4 w-4" />}
          tone="sky"
        />
        <StatCard
          label="Quizzes"
          value={`${quizzes.length - pendingQuizzes.length}/${quizzes.length}`}
          hint={`${pendingQuizzes.length} awaiting attempt`}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="silver"
        />
        <StatCard
          label="Assignments"
          value={`${assignments.length - pendingAssignments.length}/${assignments.length}`}
          hint={`${pendingAssignments.length} pending submission`}
          icon={<FileCheck2 className="h-4 w-4" />}
          tone="silver"
        />
        <StatCard
          label="Certificates"
          value={certificates.filter((c) => c.status === 'ISSUED').length}
          hint={completion ? `Eligibility: ${completion.status}` : 'Track required'}
          icon={<Award className="h-4 w-4" />}
          tone="success"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Course & Next Lesson */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0284C7]" />
              <h2 className="text-base font-bold text-[#0F172A]">Course & Learning Progress</h2>
            </div>
            <Link
              to="/student/course"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              <span>View Curriculum</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {courseData?.course ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{courseData.course.title}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">{courseData.course.description}</p>
              </div>
              <VideoProgressBar percentage={coursePct} label="Overall Curriculum Completion" />
              {nextLesson ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                      Next Recommended Lesson
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                      {nextLesson.title}
                    </p>
                  </div>
                  <Link
                    to={`/student/lessons/${nextLesson.id}`}
                    className="rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    Start Lesson →
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#64748B]">
              No published course is currently available for your track.
            </p>
          )}
        </Card>

        {/* Internship & Completion Summary */}
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#0284C7]" />
            <h2 className="text-base font-bold text-[#0F172A]">Internship & Completion</h2>
          </div>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2">
              <span className="text-[#64748B]">Track</span>
              <span className="font-semibold text-[#0F172A]">
                {data.assignedTrack?.track.name ?? 'Not Assigned'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2">
              <span className="text-[#64748B]">Batch</span>
              <span className="font-semibold text-[#0F172A]">
                {data.assignedBatch ? `${data.assignedBatch.code}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2">
              <span className="text-[#64748B]">Eligibility</span>
              <Badge variant={completion?.status === 'APPROVED' ? 'success' : 'sky'}>
                {completion?.status ?? 'PENDING'}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2">
              <span className="text-[#64748B]">Projects</span>
              <span className="font-semibold text-[#0F172A]">
                {projects.filter((p) => p.status === 'COMPLETED').length}/{projects.length}{' '}
                completed
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Link
              to="/student/projects"
              className="inline-flex items-center justify-between rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-2">
                <FolderGit2 className="h-3.5 w-3.5 text-[#0284C7]" />
                My Projects
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/student/certificates"
              className="inline-flex items-center justify-between rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-2">
                <Award className="h-3.5 w-3.5 text-[#0284C7]" />
                My Certificates
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
