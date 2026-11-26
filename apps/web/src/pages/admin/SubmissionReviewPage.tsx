import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink } from 'lucide-react';
import {
  createAssignmentReviewSchema,
  REVIEW_STATUSES,
  type AdminAssignmentDTO,
  type AssignmentSubmissionDTO,
  type ReviewStatus,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function SubmissionReviewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const [submission, setSubmission] = useState<AssignmentSubmissionDTO | null>(null);
  const [assignment, setAssignment] = useState<AdminAssignmentDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [obtainedMarks, setObtainedMarks] = useState('0');
  const [feedback, setFeedback] = useState('');
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>('APPROVED');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!submissionId) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<{
          submission: AssignmentSubmissionDTO;
          assignment: AdminAssignmentDTO;
        }>(`/tasks/submissions/${submissionId}`);
        if (!active) return;
        setSubmission(res.data.submission);
        setAssignment(res.data.assignment);
        if (res.data.submission.latestReview) {
          setObtainedMarks(String(res.data.submission.latestReview.obtainedMarks));
          setFeedback(res.data.submission.latestReview.feedback);
          setReviewStatus(res.data.submission.latestReview.reviewStatus);
        }
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load submission'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [submissionId]);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!submissionId || !assignment) return;
    setError(null);
    setSuccess(null);

    const parsed = createAssignmentReviewSchema.safeParse({
      obtainedMarks,
      feedback,
      reviewStatus,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid review fields');
      return;
    }

    if (parsed.data.obtainedMarks > assignment.totalMarks) {
      setError(`Obtained marks cannot exceed ${assignment.totalMarks}`);
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.post<{ submission: AssignmentSubmissionDTO }>(
        `/tasks/submissions/${submissionId}/review`,
        parsed.data,
      );
      setSubmission(res.data.submission);
      setSuccess('Evaluation saved successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save review'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading submission...</div>;
  }

  if (!submission || !assignment) {
    return <Alert variant="error" message={error ?? 'Submission not found'} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to={`/admin/tasks/${assignment.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {assignment.title}</span>
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Review Submission #{submission.submissionNumber}
          </h1>
          <Badge variant="purple">{submission.status}</Badge>
        </div>
        <p className="mt-1 text-sm text-[#64748B]">
          {submission.student?.fullName} ({submission.student?.email}) · Submitted{' '}
          {new Date(submission.submittedAt).toLocaleString()}
        </p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Submitted Work */}
      <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <h2 className="text-base font-semibold text-[#0F172A]">Submitted Work</h2>

        {submission.textContent ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Text Response
            </p>
            <div className="mt-1.5 whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#1E293B]">
              {submission.textContent}
            </div>
          </div>
        ) : null}

        {submission.externalUrl ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              External Project URL
            </p>
            <a
              href={submission.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] hover:underline"
            >
              <span>{submission.externalUrl}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        ) : null}

        {submission.files.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Uploaded Files
            </p>
            <div className="mt-2 space-y-2">
              {submission.files.map((file) => (
                <a
                  key={file.id}
                  href={`/api/tasks/files/${file.id}`}
                  className="flex items-center justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm hover:border-[#38BDF8]"
                >
                  <span className="font-medium text-[#0F172A]">{file.fileName}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
                    <span>{Math.max(1, Math.round(file.fileSize / 1024))} KB</span>
                    <Download className="h-3.5 w-3.5" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Evaluation Form */}
      <form
        onSubmit={(e) => void handleReviewSubmit(e)}
        className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Evaluation & Feedback</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Obtained Marks (out of {assignment.totalMarks}) *
            </label>
            <input
              type="number"
              min={0}
              max={assignment.totalMarks}
              step="0.5"
              required
              value={obtainedMarks}
              onChange={(e) => setObtainedMarks(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Review Outcome *</label>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as ReviewStatus)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              {REVIEW_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Feedback for Student *</label>
          <textarea
            rows={4}
            required
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Provide clear, constructive feedback..."
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Evaluation'}
          </button>
        </div>
      </form>

      {/* Review History */}
      {submission.reviews.length > 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-[#0F172A]">Review History</h2>
          <div className="mt-3 divide-y divide-[#E2E8F0]">
            {submission.reviews.map((rev) => (
              <div key={rev.id} className="py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A]">
                    {rev.obtainedMarks} / {assignment.totalMarks} · {rev.reviewStatus}
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {rev.reviewerName ?? 'Admin'} · {new Date(rev.reviewedAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#1E293B]">{rev.feedback}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
