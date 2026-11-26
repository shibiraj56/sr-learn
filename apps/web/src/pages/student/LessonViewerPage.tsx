import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Target } from 'lucide-react';
import type {
  LessonProgressDTO,
  StudentLearningCourseResponse,
  StudentLearningLessonResponse,
} from '@sr-learn/shared';
import { ContentPreview } from '../../components/curriculum/ContentPreview';
import { LessonProgressBadge } from '../../components/curriculum/LessonProgressBadge';
import { formatSeconds, VideoProgressBar } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { VideoPlayer } from '../../components/video/VideoPlayer';
import type { ProgressSyncPayload } from '../../components/video/YouTubePlayer';
import { api, getApiErrorMessage } from '../../lib/api';

export function LessonViewerPage() {
  const { id } = useParams<{ id: string }>();
  const [lessonData, setLessonData] = useState<StudentLearningLessonResponse | null>(null);
  const [courseData, setCourseData] = useState<StudentLearningCourseResponse | null>(null);
  const [progress, setProgress] = useState<LessonProgressDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeMessage, setCompleteMessage] = useState<string | null>(null);
  const [completeError, setCompleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    setCompleteMessage(null);
    setCompleteError(null);
    async function load() {
      try {
        const [lessonRes, courseRes] = await Promise.all([
          api.get<StudentLearningLessonResponse>(`/learning/lessons/${id}`),
          api.get<StudentLearningCourseResponse>('/learning/my-course'),
        ]);
        if (!active) return;
        setLessonData(lessonRes.data);
        setCourseData(courseRes.data);
        setProgress(lessonRes.data.progress);

        // Initialize/open progress record when student opens the lesson
        const initRes = await api.post<{ progress: LessonProgressDTO }>(
          `/learning/lessons/${id}/progress`,
        );
        if (active) {
          setProgress(initRes.data.progress);
        }
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load lesson'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleProgressSync = useCallback(
    async (payload: ProgressSyncPayload) => {
      if (!id) return;
      try {
        const res = await api.patch<{ progress: LessonProgressDTO }>(
          `/learning/lessons/${id}/progress`,
          payload,
        );
        setProgress(res.data.progress);
      } catch {
        // Keep playback uninterrupted on transient network errors
      }
    },
    [id],
  );

  const handleManualComplete = async () => {
    if (!id) return;
    setIsCompleting(true);
    setCompleteError(null);
    setCompleteMessage(null);
    try {
      const res = await api.post<{ progress: LessonProgressDTO }>(
        `/learning/lessons/${id}/complete`,
      );
      setProgress(res.data.progress);
      setConfirmCompleteOpen(false);
      setCompleteMessage('Lesson marked as completed! Your course progress has been updated.');
      const courseRes = await api.get<StudentLearningCourseResponse>('/learning/my-course');
      setCourseData(courseRes.data);
    } catch (err) {
      setCompleteError(getApiErrorMessage(err, 'Failed to mark lesson as completed'));
      setConfirmCompleteOpen(false);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading lesson...</div>;
  }

  if (error || !lessonData) {
    return <Alert variant="error" message={error ?? 'Lesson not found'} />;
  }

  const { course, module: mod, lesson, previousLessonId, nextLessonId } = lessonData;
  const sidebarModules = courseData?.course?.modules ?? [];
  const objectives = lesson.learningObjectives
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Curriculum Sidebar */}
      <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
          <Link
            to="/student/course"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Course Overview</span>
          </Link>
          <h2 className="mt-2 text-sm font-bold text-[#0F172A]">{course.title}</h2>

          <div className="mt-4 space-y-4">
            {sidebarModules.map((m) => (
              <div key={m.id} className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  {m.weekNumber ? `Week ${m.weekNumber}: ` : ''}
                  {m.title}
                </p>
                <div className="space-y-1">
                  {(m.lessons ?? []).map((l) => {
                    const isCurrent = l.id === lesson.id;
                    const status = isCurrent
                      ? (progress?.status ?? l.progress?.status ?? 'NOT_STARTED')
                      : (l.progress?.status ?? 'NOT_STARTED');
                    return (
                      <Link
                        key={l.id}
                        to={`/student/lessons/${l.id}`}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          isCurrent
                            ? 'bg-[#0284C7] text-white'
                            : 'text-[#1E293B] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <span className="truncate">{l.title}</span>
                        {status === 'COMPLETED' ? (
                          <span className="shrink-0 text-[10px] font-bold opacity-80">✓</span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Lesson Content */}
      <div className="space-y-6 lg:col-span-8 xl:col-span-9">
        <article className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8">
          <div className="space-y-3 border-b border-[#CBD5E1] pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="dark">
                  {mod.weekNumber ? `Week ${mod.weekNumber} · ` : ''}
                  {mod.title}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
                  <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>{lesson.estimatedDurationMinutes} min</span>
                </span>
              </div>
              <LessonProgressBadge status={progress?.status ?? 'NOT_STARTED'} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {lesson.title}
            </h1>
            <p className="text-sm text-[#64748B]">{lesson.description}</p>
          </div>

          {lesson.lessonType === 'VIDEO' && lesson.videoProvider && lesson.videoId ? (
            <div className="space-y-4">
              <VideoPlayer
                provider={lesson.videoProvider}
                videoId={lesson.videoId}
                initialPositionSeconds={progress?.lastPositionSeconds ?? 0}
                onProgressSync={handleProgressSync}
              />

              {lesson.videoProvider === 'GOOGLE_DRIVE' ? (
                <div className="space-y-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#1E293B]">
                      Watch the training video and mark this lesson as completed when finished.
                    </p>
                    <button
                      type="button"
                      disabled={progress?.status === 'COMPLETED' || isCompleting}
                      onClick={() => setConfirmCompleteOpen(true)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                        progress?.status === 'COMPLETED'
                          ? 'cursor-default border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-60'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {progress?.status === 'COMPLETED' ? 'Completed' : 'Mark as Completed'}
                      </span>
                    </button>
                  </div>
                  {completeMessage ? <Alert variant="success" message={completeMessage} /> : null}
                  {completeError ? <Alert variant="error" message={completeError} /> : null}
                </div>
              ) : (
                <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
                  <VideoProgressBar
                    percentage={progress?.progressPercentage ?? 0}
                    label="Video Watched Progress"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>Watched: {formatSeconds(progress?.watchedSeconds ?? 0)}</span>
                    <span>
                      Last saved position: {formatSeconds(progress?.lastPositionSeconds ?? 0)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {objectives.length > 0 ? (
            <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                <Target className="h-4 w-4" />
                <span>Learning Objectives</span>
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#1E293B]">
                {objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {lesson.content ? <ContentPreview content={lesson.content} /> : null}
        </article>

        {/* Previous / Next Navigation */}
        <div className="flex items-center justify-between gap-4">
          {previousLessonId ? (
            <Link
              to={`/student/lessons/${previousLessonId}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous Lesson</span>
            </Link>
          ) : (
            <div />
          )}

          {nextLessonId ? (
            <Link
              to={`/student/lessons/${nextLessonId}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
            >
              <span>Next Lesson</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to="/student/course"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B]"
            >
              <span>Back to Course</span>
            </Link>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCompleteOpen}
        title="Mark Lesson as Completed?"
        description="Confirm that you have finished watching this Google Drive training video."
        confirmLabel="Mark as Completed"
        isProcessing={isCompleting}
        onConfirm={() => void handleManualComplete()}
        onCancel={() => setConfirmCompleteOpen(false)}
      />
    </div>
  );
}
