import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import {
  SUBMISSION_STATUSES,
  SUBMISSION_TYPES,
  updateAssignmentTaskSchema,
  type AdminAssignmentDTO,
  type AssignmentSubmissionDTO,
  type SubmissionStatus,
  type SubmissionType,
} from '@sr-learn/shared';
import { CourseStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { MarkdownEditor } from '../../components/curriculum/MarkdownEditor';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<AdminAssignmentDTO | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmissionDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | SubmissionStatus>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const [taskRes, subsRes] = await Promise.all([
        api.get<{ assignment: AdminAssignmentDTO }>(`/tasks/${id}`),
        api.get<{ submissions: AssignmentSubmissionDTO[] }>(`/tasks/${id}/submissions`, {
          params: statusFilter ? { status: statusFilter } : {},
        }),
      ]);
      const a = taskRes.data.assignment;
      setTask(a);
      setSubmissions(subsRes.data.submissions);

      setTitle(a.title);
      setDescription(a.description);
      setInstructions(a.instructions);
      setSubmissionType(a.submissionType);
      setTotalMarks(String(a.totalMarks));
      setPassingMarks(String(a.passingMarks));
      setDueDate(a.dueDate ? a.dueDate.slice(0, 16) : '');
      setAllowLateSubmission(a.allowLateSubmission);
      setAllowResubmission(a.allowResubmission);
      setMaxSubmissions(String(a.maxSubmissions));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assignment'));
    } finally {
      setIsLoading(false);
    }
  }, [id, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = updateAssignmentTaskSchema.safeParse({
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
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSaving(true);
    try {
      await api.patch(`/tasks/${id}`, parsed.data);
      await loadData();
      setSuccess('Assignment updated.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update assignment'));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!id) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post(`/tasks/${id}/publish`);
      await loadData();
      setSuccess('Assignment published!');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to publish assignment'));
    }
  };

  const handleArchive = async () => {
    if (!id) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post(`/tasks/${id}/archive`);
      await loadData();
      setSuccess('Assignment archived.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to archive assignment'));
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading assignment...</div>;
  }

  if (!task) {
    return <Alert variant="error" message={error ?? 'Assignment not found'} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/admin/tasks"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Assignments</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {task.course?.track ? <Badge variant="dark">{task.course.track.name}</Badge> : null}
            <CourseStatusBadge status={task.status} />
            <Badge variant="neutral">{task.submissionType}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">{task.title}</h1>
        </div>

        <div className="flex gap-2.5">
          {task.status !== 'PUBLISHED' ? (
            <button
              type="button"
              onClick={() => void handlePublish()}
              className="rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
            >
              Publish Assignment
            </button>
          ) : null}
          {task.status !== 'ARCHIVED' ? (
            <button
              type="button"
              onClick={() => void handleArchive()}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Archive
            </button>
          ) : null}
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Submissions Section */}
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Student Submissions ({submissions.length})
          </h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | SubmissionStatus)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#0284C7]"
          >
            <option value="">All Submission Statuses</option>
            {SUBMISSION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {submissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No student submissions received yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Student</th>
                  <th className="px-6 py-3 font-semibold">Attempt #</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Marks</th>
                  <th className="px-6 py-3 font-semibold">Submitted</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">
                        {sub.student?.fullName ?? 'Student'}
                      </p>
                      <p className="text-xs text-[#64748B]">{sub.student?.email}</p>
                    </td>
                    <td className="px-6 py-3.5 text-[#1E293B]">#{sub.submissionNumber}</td>
                    <td className="px-6 py-3.5">
                      <Badge
                        variant={
                          sub.status === 'REVIEWED'
                            ? 'purple'
                            : sub.status === 'RETURNED' || sub.status === 'LATE'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {sub.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#0F172A]">
                      {sub.latestReview
                        ? `${sub.latestReview.obtainedMarks} / ${task.totalMarks}`
                        : 'Pending'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-[#64748B]">
                      {new Date(sub.submittedAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/admin/tasks/submissions/${sub.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                      >
                        <span>Review</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Assignment Settings */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Edit Assignment Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
          <label className="block text-sm font-medium text-[#1E293B]">Description</label>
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
            Instructions (Markdown)
          </label>
          <MarkdownEditor value={instructions} onChange={setInstructions} rows={6} />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Total Marks</label>
            <input
              type="number"
              min={1}
              value={totalMarks}
              onChange={(e) => setTotalMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Passing Marks</label>
            <input
              type="number"
              min={0}
              value={passingMarks}
              onChange={(e) => setPassingMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Max Submissions</label>
            <input
              type="number"
              min={1}
              value={maxSubmissions}
              onChange={(e) => setMaxSubmissions(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Due Date</label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm text-[#1E293B]">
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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
