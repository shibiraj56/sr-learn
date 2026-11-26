import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, FileText, Layers, Video } from 'lucide-react';
import type { StudentLearningCourseResponse } from '@sr-learn/shared';
import { LessonProgressBadge } from '../../components/curriculum/LessonProgressBadge';
import { VideoProgressBar } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function MyCoursePage() {
  const [data, setData] = useState<StudentLearningCourseResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentLearningCourseResponse>('/learning/my-course');
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load your course'));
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
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading your course...</div>;
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  if (!data) return null;

  const { track, course } = data;
  const modules = course?.modules ?? [];
  const allLessons = modules.flatMap((m) => m.lessons ?? []);
  const resumeLesson =
    allLessons.find((l) => l.progress?.status === 'IN_PROGRESS') ??
    allLessons.find((l) => !l.progress || l.progress.status === 'NOT_STARTED') ??
    allLessons[0];

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-[#0F172A] p-6 text-white sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge variant="purple">{track.name}</Badge>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {course ? course.title : 'Curriculum Coming Soon'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#94A3B8]">
              {course
                ? course.description
                : 'Your track curriculum is currently being prepared by SR CODE LABS instructors.'}
            </p>
          </div>

          {resumeLesson ? (
            <Link
              to={`/student/lessons/${resumeLesson.id}`}
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
            >
              <span>
                {resumeLesson.progress?.status === 'IN_PROGRESS'
                  ? 'Continue Learning'
                  : 'Start Learning'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
        </div>

        {course?.progressSummary ? (
          <div className="mt-6 rounded-xl bg-zinc-900 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>
                Course Progress: {course.progressSummary.completedLessons} of{' '}
                {course.progressSummary.totalLessons} lessons completed
              </span>
              <span className="font-bold text-[#38BDF8]">
                {course.progressSummary.completionPercentage}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-[#F0F9FF]0 transition-all"
                style={{ width: `${course.progressSummary.completionPercentage}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {!course ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No published course yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Check back soon once your administrator publishes the curriculum for {track.name}.
          </p>
        </div>
      ) : modules.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
          No published modules are available in this course yet.
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">Course Curriculum ({modules.length})</h2>

          {modules.map((mod) => {
            const lessons = mod.lessons ?? [];
            return (
              <div
                key={mod.id}
                className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs"
              >
                <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {mod.weekNumber ? (
                        <Badge variant="dark">Week {mod.weekNumber}</Badge>
                      ) : (
                        <Badge variant="neutral">Module {mod.order}</Badge>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{mod.estimatedDurationMinutes} min</span>
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[#0F172A]">
                      <Link to={`/student/modules/${mod.id}`} className="hover:text-[#0284C7]">
                        {mod.title}
                      </Link>
                    </h3>
                    <p className="text-xs text-[#64748B]">{mod.description}</p>
                  </div>

                  <div className="flex flex-col items-end gap-2 sm:w-48">
                    <Link
                      to={`/student/modules/${mod.id}`}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Module Details</span>
                    </Link>
                    {mod.progressSummary ? (
                      <div className="w-full">
                        <VideoProgressBar
                          percentage={mod.progressSummary.completionPercentage}
                          label={`${mod.progressSummary.completedLessons}/${mod.progressSummary.totalLessons} completed`}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                {lessons.length === 0 ? (
                  <div className="px-6 py-4 text-xs text-[#64748B]">
                    No published lessons in this module yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {lessons.map((lesson) => (
                      <Link
                        key={lesson.id}
                        to={`/student/lessons/${lesson.id}`}
                        className="flex items-center justify-between gap-4 px-6 py-3.5 transition hover:bg-[#F0F9FF]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {lesson.lessonType === 'VIDEO' ? (
                            <Video className="h-4 w-4 shrink-0 text-[#0284C7]" />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-[#64748B]" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A]">{lesson.title}</p>
                            <p className="truncate text-xs text-[#64748B]">{lesson.description}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-xs text-[#64748B]">
                          <LessonProgressBadge status={lesson.progress?.status ?? 'NOT_STARTED'} />
                          <span>{lesson.estimatedDurationMinutes} min</span>
                          <ArrowRight className="h-4 w-4 text-[#0284C7]" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
