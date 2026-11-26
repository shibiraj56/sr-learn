import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type {
  BatchAnalyticsRowDTO,
  CourseAnalyticsRowDTO,
  CourseDetailAnalyticsDTO,
  TrackAnalyticsRowDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function TrackBatchAnalyticsPage() {
  const [tracks, setTracks] = useState<TrackAnalyticsRowDTO[]>([]);
  const [batches, setBatches] = useState<BatchAnalyticsRowDTO[]>([]);
  const [courses, setCourses] = useState<CourseAnalyticsRowDTO[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<CourseDetailAnalyticsDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const [tRes, bRes, cRes] = await Promise.all([
          api.get<{ tracks: TrackAnalyticsRowDTO[] }>('/analytics/tracks'),
          api.get<{ batches: BatchAnalyticsRowDTO[] }>('/analytics/batches'),
          api.get<{ courses: CourseAnalyticsRowDTO[] }>('/analytics/courses'),
        ]);
        setTracks(tRes.data.tracks);
        setBatches(bRes.data.batches);
        setCourses(cRes.data.courses);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const loadCourseDetail = async (courseId: string) => {
    try {
      const res = await api.get<CourseDetailAnalyticsDTO>(`/analytics/courses/${courseId}`);
      setSelectedCourse(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/admin/analytics"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" />
          Analytics
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Track, Batch & Course Analytics</h1>
          <p className="text-sm text-[#64748B]">
            Compare performance across internship tracks, batches, courses, and individual lessons.
          </p>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading comparison analytics...
        </div>
      ) : (
        <>
          {/* Tracks */}
          <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
            <div className="border-b border-[#CBD5E1] px-5 py-3.5">
              <h2 className="text-base font-semibold text-[#0F172A]">Track Comparison</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Enrolled</th>
                    <th className="px-4 py-3">Active / Completed</th>
                    <th className="px-4 py-3">Course %</th>
                    <th className="px-4 py-3">Quiz Avg %</th>
                    <th className="px-4 py-3">Assign Sub %</th>
                    <th className="px-4 py-3">Project %</th>
                    <th className="px-4 py-3">Certs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {tracks.map((t) => (
                    <tr key={t.trackId}>
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">{t.trackName}</td>
                      <td className="px-4 py-3">{t.totalEnrolled}</td>
                      <td className="px-4 py-3">
                        {t.activeStudents} / {t.completedStudents}
                      </td>
                      <td className="px-4 py-3">{t.averageCourseProgress}%</td>
                      <td className="px-4 py-3">{t.averageQuizPerformance}%</td>
                      <td className="px-4 py-3">{t.assignmentSubmissionRate}%</td>
                      <td className="px-4 py-3">{t.projectCompletionRate}%</td>
                      <td className="px-4 py-3 font-medium text-[#0284C7]">
                        {t.certificatesIssued}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Batches */}
          <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
            <div className="border-b border-[#CBD5E1] px-5 py-3.5">
              <h2 className="text-base font-semibold text-[#0F172A]">Batch Comparison</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Students</th>
                    <th className="px-4 py-3">Course %</th>
                    <th className="px-4 py-3">Quiz Avg %</th>
                    <th className="px-4 py-3">Pending Work</th>
                    <th className="px-4 py-3">Certs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {batches.map((b) => (
                    <tr key={b.batchId}>
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">
                        {b.code} — {b.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">{b.trackName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{b.status}</Badge>
                      </td>
                      <td className="px-4 py-3">{b.totalStudents}</td>
                      <td className="px-4 py-3">{b.averageCourseProgress}%</td>
                      <td className="px-4 py-3">{b.averageQuizPerformance}%</td>
                      <td className="px-4 py-3">{b.pendingWorkCount}</td>
                      <td className="px-4 py-3 font-medium text-[#0284C7]">
                        {b.certificatesIssued}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Courses */}
          <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
            <div className="border-b border-[#CBD5E1] px-5 py-3.5">
              <h2 className="text-base font-semibold text-[#0F172A]">Course Analytics</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Enrolled</th>
                    <th className="px-4 py-3">Lessons</th>
                    <th className="px-4 py-3">Learning %</th>
                    <th className="px-4 py-3">Video Eng %</th>
                    <th className="px-4 py-3">Quiz Avg %</th>
                    <th className="px-4 py-3 text-right">Lessons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {courses.map((c) => (
                    <tr key={c.courseId}>
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">{c.title}</td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">{c.trackName}</td>
                      <td className="px-4 py-3">{c.enrolledStudents}</td>
                      <td className="px-4 py-3">{c.publishedLessonsCount}</td>
                      <td className="px-4 py-3">{c.averageLearningProgress}%</td>
                      <td className="px-4 py-3">{c.averageVideoEngagement}%</td>
                      <td className="px-4 py-3">{c.averageQuizScore}%</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void loadCourseDetail(c.courseId)}
                          className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#0284C7] hover:bg-[#F0F9FF]"
                        >
                          Lesson Breakdown
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedCourse ? (
            <div className="rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Lesson Engagement — {selectedCourse.course.title}
                  </h3>
                  <p className="text-xs text-[#64748B]">{selectedCourse.telemetryNote}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCourse(null)}
                  className="text-xs text-[#64748B] hover:text-[#0F172A]"
                >
                  Close
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#CBD5E1] text-[#64748B] uppercase">
                    <tr>
                      <th className="py-2 pr-4">Lesson</th>
                      <th className="py-2 pr-4">Module</th>
                      <th className="py-2 pr-4">Opened</th>
                      <th className="py-2 pr-4">Started</th>
                      <th className="py-2 pr-4">Completed</th>
                      <th className="py-2 pr-4">Observed Progress</th>
                      <th className="py-2">Completion %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {selectedCourse.lessons.map((l) => (
                      <tr key={l.lessonId}>
                        <td className="py-2 pr-4 font-medium text-[#0F172A]">{l.title}</td>
                        <td className="py-2 pr-4 text-[#64748B]">{l.moduleTitle}</td>
                        <td className="py-2 pr-4">{l.openedCount}</td>
                        <td className="py-2 pr-4">{l.startedCount}</td>
                        <td className="py-2 pr-4">{l.completedCount}</td>
                        <td className="py-2 pr-4">{l.averageObservedProgress}%</td>
                        <td className="py-2 font-semibold text-[#0284C7]">
                          {l.completionPercentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
