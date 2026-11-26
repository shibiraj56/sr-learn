import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  createQuizSchema,
  type AdminQuizDTO,
  type CourseDTO,
  type CourseModuleDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

export function CreateQuizPage() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [modules, setModules] = useState<CourseModuleDTO[]>([]);

  const [courseId, setCourseId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [passingMarks, setPassingMarks] = useState('5');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [showResultsImmediately, setShowResultsImmediately] = useState(true);
  const [allowReview, setAllowReview] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    void api
      .get<{ courses: CourseDTO[] }>('/courses')
      .then((res) => setCourses(res.data.courses))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!courseId) {
      setModules([]);
      setModuleId('');
      setLessonId('');
      return;
    }
    void api
      .get<{ modules: CourseModuleDTO[] }>(`/courses/${courseId}/modules`)
      .then((res) => setModules(res.data.modules))
      .catch(() => setModules([]));
  }, [courseId]);

  const selectedModule = modules.find((m) => m.id === moduleId);
  const lessons = selectedModule?.lessons ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = createQuizSchema.safeParse({
      courseId,
      moduleId,
      lessonId,
      title,
      description,
      instructions,
      durationMinutes,
      passingMarks,
      maxAttempts,
      shuffleQuestions,
      shuffleOptions,
      showResultsImmediately,
      allowReview,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{ quiz: AdminQuizDTO }>('/quizzes', parsed.data);
      navigate(`/admin/quizzes/${res.data.quiz.id}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create quiz'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/admin/quizzes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Quizzes</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">Create Quiz</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Configure assessment rules and link it to a course, module, or lesson.
        </p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Course *</label>
            <select
              required
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setModuleId('');
                setLessonId('');
              }}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              <option value="">Select course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Module (optional)</label>
            <select
              value={moduleId}
              onChange={(e) => {
                setModuleId(e.target.value);
                setLessonId('');
              }}
              disabled={!courseId}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] disabled:bg-[#F1F5F9]"
            >
              <option value="">Course-wide</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Lesson (optional)</label>
            <select
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              disabled={!moduleId}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] disabled:bg-[#F1F5F9]"
            >
              <option value="">Module-wide</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Quiz Title *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Week 1 Assessment — HTML & CSS"
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Description *</label>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Instructions</label>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Rules, time limit reminders, and grading instructions..."
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Duration (minutes)</label>
            <input
              type="number"
              min={1}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Passing Marks</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={passingMarks}
              onChange={(e) => setPassingMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Max Attempts</label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
        </div>

        <div className="grid gap-3 rounded-xl bg-[#F8FAFC] p-4 sm:grid-cols-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E293B]">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Shuffle questions per attempt</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E293B]">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Shuffle answer options</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E293B]">
            <input
              type="checkbox"
              checked={showResultsImmediately}
              onChange={(e) => setShowResultsImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Show score immediately after submit</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E293B]">
            <input
              type="checkbox"
              checked={allowReview}
              onChange={(e) => setAllowReview(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Allow answer & explanation review</span>
          </label>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/admin/quizzes"
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSubmitting ? 'Creating...' : 'Create Draft Quiz'}
          </button>
        </div>
      </form>
    </div>
  );
}
