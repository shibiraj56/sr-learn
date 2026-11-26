import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  createAssignmentTaskSchema,
  SUBMISSION_TYPES,
  type AdminAssignmentDTO,
  type CourseDTO,
  type CourseModuleDTO,
  type SubmissionType,
} from '@sr-learn/shared';
import { MarkdownEditor } from '../../components/curriculum/MarkdownEditor';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

interface AttachmentDraft {
  fileName: string;
  fileUrl: string;
}

export function CreateTaskPage() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [modules, setModules] = useState<CourseModuleDTO[]>([]);

  const [courseId, setCourseId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [submissionType, setSubmissionType] = useState<SubmissionType>('TEXT');
  const [totalMarks, setTotalMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('40');
  const [dueDate, setDueDate] = useState('');
  const [allowLateSubmission, setAllowLateSubmission] = useState(false);
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [maxSubmissions, setMaxSubmissions] = useState('3');
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);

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

    const parsed = createAssignmentTaskSchema.safeParse({
      courseId,
      moduleId,
      lessonId,
      title,
      description,
      instructions,
      submissionType,
      totalMarks,
      passingMarks,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      allowLateSubmission,
      allowResubmission,
      maxSubmissions,
      attachments: attachments.map((a) => ({
        fileName: a.fileName,
        fileUrl: a.fileUrl,
        fileType: 'link',
        fileSize: 0,
      })),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{ assignment: AdminAssignmentDTO }>('/tasks', parsed.data);
      navigate(`/admin/tasks/${res.data.assignment.id}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create assignment'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to="/admin/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Assignments</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">Create Assignment</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Define practical internship tasks, submission requirements, and grading rules.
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Assignment Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Build a Responsive Portfolio Page"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Submission Type</label>
            <select
              value={submissionType}
              onChange={(e) => setSubmissionType(e.target.value as SubmissionType)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              {SUBMISSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Short Description *</label>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
            Detailed Instructions (Markdown) *
          </label>
          <MarkdownEditor
            value={instructions}
            onChange={setInstructions}
            placeholder="Write step-by-step task requirements, deliverables, and evaluation criteria..."
            rows={8}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Total Marks</label>
            <input
              type="number"
              min={1}
              value={totalMarks}
              onChange={(e) => setTotalMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Passing Marks</label>
            <input
              type="number"
              min={0}
              value={passingMarks}
              onChange={(e) => setPassingMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Max Submissions</label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxSubmissions}
              onChange={(e) => setMaxSubmissions(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Due Date (optional)</label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#1E293B]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={allowLateSubmission}
              onChange={(e) => setAllowLateSubmission(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Allow late submissions</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={allowResubmission}
              onChange={(e) => setAllowResubmission(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Allow resubmissions</span>
          </label>
        </div>

        {/* Reference Material Links */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-[#1E293B]">
              Reference Material Links (optional)
            </label>
            <button
              type="button"
              onClick={() => setAttachments((prev) => [...prev, { fileName: '', fileUrl: '' }])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Reference Link</span>
            </button>
          </div>
          {attachments.map((att, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                required
                value={att.fileName}
                onChange={(e) =>
                  setAttachments((prev) =>
                    prev.map((a, i) => (i === idx ? { ...a, fileName: e.target.value } : a)),
                  )
                }
                placeholder="Resource title"
                className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-sm sm:col-span-4"
              />
              <input
                type="url"
                required
                value={att.fileUrl}
                onChange={(e) =>
                  setAttachments((prev) =>
                    prev.map((a, i) => (i === idx ? { ...a, fileUrl: e.target.value } : a)),
                  )
                }
                placeholder="https://..."
                className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-sm sm:col-span-7"
              />
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                className="flex items-center justify-center rounded-xl border border-[#CBD5E1] text-red-600 hover:bg-red-50 sm:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link
            to="/admin/tasks"
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSubmitting ? 'Creating...' : 'Create Draft Assignment'}
          </button>
        </div>
      </form>
    </div>
  );
}
