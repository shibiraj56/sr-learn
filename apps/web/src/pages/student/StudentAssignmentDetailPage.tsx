import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Download, ExternalLink, Upload } from 'lucide-react';
import { createSubmissionSchema, type StudentAssignmentDTO } from '@sr-learn/shared';
import { ContentPreview } from '../../components/curriculum/ContentPreview';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentAssignmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [assignment, setAssignment] = useState<StudentAssignmentDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [textContent, setTextContent] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAssignment = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await api.get<{ assignment: StudentAssignmentDTO }>(
        `/learning/assignments/${id}`,
      );
      setAssignment(res.data.assignment);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assignment'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadAssignment();
  }, [loadAssignment]);

  const handleOpenConfirm = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = createSubmissionSchema.safeParse({ textContent, externalUrl });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid submission');
      return;
    }
    setConfirmOpen(true);
  };

  const handleSubmitConfirmed = async () => {
    if (!id) return;
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const formData = new FormData();
      if (textContent.trim()) formData.append('textContent', textContent.trim());
      if (externalUrl.trim()) formData.append('externalUrl', externalUrl.trim());
      for (const file of selectedFiles) {
        formData.append('files', file);
      }

      await api.post(`/learning/assignments/${id}/submissions`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setConfirmOpen(false);
      setTextContent('');
      setExternalUrl('');
      setSelectedFiles([]);
      setSuccess('Assignment submitted successfully!');
      await loadAssignment();
    } catch (err) {
      setConfirmOpen(false);
      setError(getApiErrorMessage(err, 'Failed to submit assignment'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading assignment...</div>;
  }

  if (!assignment) {
    return <Alert variant="error" message={error ?? 'Assignment not found'} />;
  }

  const needsText =
    assignment.submissionType === 'TEXT' || assignment.submissionType === 'TEXT_AND_FILE';
  const needsUrl =
    assignment.submissionType === 'LINK' || assignment.submissionType === 'FILE_AND_LINK';
  const needsFile =
    assignment.submissionType === 'FILE' ||
    assignment.submissionType === 'TEXT_AND_FILE' ||
    assignment.submissionType === 'FILE_AND_LINK';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to="/student/assignments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to My Assignments</span>
        </Link>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="dark">{assignment.course.title}</Badge>
          {assignment.module ? <Badge variant="neutral">{assignment.module.title}</Badge> : null}
          <Badge variant="purple">{assignment.submissionType}</Badge>
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
          {assignment.title}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">{assignment.description}</p>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-[#64748B]">
          <span>
            Marks: {assignment.totalMarks} (Passing: {assignment.passingMarks})
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>
              {assignment.dueDate
                ? `Due: ${new Date(assignment.dueDate).toLocaleString()}`
                : 'No due date'}
            </span>
          </span>
          <span>
            Submissions: {assignment.submissionsUsed} / {assignment.maxSubmissions}
          </span>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Instructions & Reference Links */}
      <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <h2 className="text-base font-semibold text-[#0F172A]">Instructions</h2>
        <ContentPreview content={assignment.instructions} />

        {assignment.attachments.length > 0 ? (
          <div className="border-t border-[#E2E8F0] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Reference Materials
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {assignment.attachments.map((att) => (
                <a
                  key={att.id}
                  href={att.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-1.5 text-xs font-semibold text-[#0284C7] hover:bg-[#E0F2FE]"
                >
                  <span>{att.fileName}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Submission Form */}
      {assignment.canSubmit ? (
        <form
          onSubmit={handleOpenConfirm}
          className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
        >
          <h2 className="text-base font-semibold text-[#0F172A]">
            {assignment.submissionsUsed > 0 ? 'Submit New Attempt' : 'Submit Your Work'}
          </h2>

          {needsText ? (
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">
                Written Solution / Notes *
              </label>
              <textarea
                rows={6}
                required
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Write your response, code explanation, or solution notes..."
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] p-3.5 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          ) : null}

          {needsUrl ? (
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">
                External Project / Repository URL *
              </label>
              <input
                type="url"
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          ) : null}

          {needsFile ? (
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">
                Upload Files * (.pdf, .zip, .txt, .md, .png, .jpg, .csv, .json — max 10 MB)
              </label>
              <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 text-sm text-[#64748B] hover:border-[#0284C7]">
                <Upload className="h-4 w-4 text-[#0284C7]" />
                <span>
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} file(s) selected: ${selectedFiles.map((f) => f.name).join(', ')}`
                    : 'Choose file(s) to upload'}
                </span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                />
              </label>
            </div>
          ) : null}

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
            >
              Submit Assignment
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 text-sm text-[#64748B]">
          {assignment.isOverdue && !assignment.allowLateSubmission
            ? 'The deadline for this assignment has passed and late submissions are disabled.'
            : 'You have reached the submission limit for this assignment.'}
        </div>
      )}

      {/* Submission History & Feedback */}
      <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Submission History ({assignment.submissions.length})
        </h2>

        {assignment.submissions.length === 0 ? (
          <p className="text-sm text-[#64748B]">You have not submitted anything yet.</p>
        ) : (
          <div className="space-y-4">
            {assignment.submissions.map((sub) => (
              <div key={sub.id} className="rounded-xl border border-[#CBD5E1] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0F172A]">
                      Submission #{sub.submissionNumber}
                    </span>
                    <Badge
                      variant={
                        sub.status === 'REVIEWED'
                          ? 'purple'
                          : sub.status === 'RETURNED' || sub.status === 'LATE'
                            ? 'danger'
                            : 'dark'
                      }
                    >
                      {sub.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    {new Date(sub.submittedAt).toLocaleString()}
                  </span>
                </div>

                {sub.textContent ? (
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#1E293B]">
                    {sub.textContent}
                  </p>
                ) : null}

                {sub.externalUrl ? (
                  <a
                    href={sub.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
                  >
                    <span>{sub.externalUrl}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}

                {sub.files.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {sub.files.map((f) => (
                      <a
                        key={f.id}
                        href={`/api/learning/files/${f.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:border-[#38BDF8]"
                      >
                        <span>{f.fileName}</span>
                        <Download className="h-3 w-3 text-[#0284C7]" />
                      </a>
                    ))}
                  </div>
                ) : null}

                {sub.latestReview ? (
                  <div className="mt-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A]">
                        Marks: {sub.latestReview.obtainedMarks} / {assignment.totalMarks} ·{' '}
                        {sub.latestReview.reviewStatus} (
                        {sub.latestReview.obtainedMarks >= assignment.passingMarks
                          ? 'Passed'
                          : 'Needs Improvement'}
                        )
                      </span>
                      <span className="text-[#64748B]">
                        Reviewed {new Date(sub.latestReview.reviewedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#1E293B]">{sub.latestReview.feedback}</p>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Assignment Submission?"
        description="Once submitted, this attempt will be recorded with a server timestamp."
        confirmLabel="Confirm & Submit"
        isProcessing={isSubmitting}
        onConfirm={() => void handleSubmitConfirmed()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
