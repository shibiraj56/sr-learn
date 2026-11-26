import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  GitBranch,
  RotateCcw,
} from 'lucide-react';
import {
  PROJECT_REVIEW_STATUSES,
  type MilestoneSubmissionDTO,
  type ProjectMilestoneDTO,
  type ProjectReviewStatus,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

interface SubmissionReviewDetail {
  submission: MilestoneSubmissionDTO;
  milestone: ProjectMilestoneDTO;
  project: { id: string; title: string; totalMarks: number; passingMarks: number };
  student: { id: string; fullName: string; email: string };
  history: MilestoneSubmissionDTO[];
}

export function ProjectReviewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const [data, setData] = useState<SubmissionReviewDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [obtainedMarks, setObtainedMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reviewStatus, setReviewStatus] = useState<ProjectReviewStatus>('APPROVED');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadDetail = async () => {
    if (!submissionId) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get<SubmissionReviewDetail>(`/projects/submissions/${submissionId}`);
      setData(res.data);
      const latest = res.data.submission.latestReview;
      if (latest) {
        setObtainedMarks(String(latest.obtainedMarks));
        setFeedback(latest.feedback);
        setReviewStatus(latest.reviewStatus);
      } else {
        setObtainedMarks(String(res.data.milestone.totalMarks));
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submissionId]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submissionId) return;
    setIsSubmitting(true);
    setError('');
    setMessage('');
    try {
      await api.post(`/projects/submissions/${submissionId}/review`, {
        obtainedMarks: Number(obtainedMarks),
        feedback,
        reviewStatus,
      });
      setMessage('Evaluation saved successfully.');
      await loadDetail();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-[#64748B]">Loading submission...</div>;
  }

  if (!data) {
    return <Alert variant="error" message={error || 'Submission not found'} />;
  }

  const { submission, milestone, project, student, history } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/admin/projects/${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Project
          </Link>
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">{milestone.title}</h1>
            <p className="text-sm text-[#64748B]">
              {project.title} · {student.fullName} ({student.email})
            </p>
          </div>
        </div>
        <Badge variant={submission.status === 'APPROVED' ? 'success' : 'purple'}>
          {submission.status} · Attempt #{submission.submissionNumber}
        </Badge>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Submitted Deliverables</h2>
          <p className="text-xs text-[#64748B]">
            Submitted on {new Date(submission.submittedAt).toLocaleString()}
          </p>

          <div className="flex flex-wrap gap-2.5">
            {submission.githubUrl ? (
              <a
                href={submission.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <GitBranch className="h-4 w-4" />
                GitHub Repository
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {submission.deploymentUrl ? (
              <a
                href={submission.deploymentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2 text-xs font-semibold text-[#0284C7] hover:bg-[#E0F2FE]"
              >
                Live Deployment
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {submission.documentUrl ? (
              <a
                href={submission.documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <FileText className="h-4 w-4" />
                Document Link
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>

          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Work Description
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-[#1E293B]">
              {submission.description}
            </p>
          </div>

          {history.length > 0 ? (
            <div className="space-y-2.5 pt-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Submission & Review History ({history.length})
              </h3>
              {history.map((item) => (
                <div key={item.id} className="rounded-xl border border-[#CBD5E1] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">
                      Attempt #{item.submissionNumber}
                    </span>
                    <Badge variant={item.status === 'APPROVED' ? 'success' : 'warning'}>
                      {item.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[#64748B]">{item.description}</p>
                  {item.reviews.map((rev) => (
                    <div key={rev.id} className="mt-2 rounded-lg bg-[#F8FAFC] p-2 text-[#1E293B]">
                      <span className="font-semibold">
                        {rev.reviewStatus} · {rev.obtainedMarks}/{milestone.totalMarks} marks
                      </span>
                      <p className="mt-0.5">{rev.feedback}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <form
          onSubmit={(e) => void handleReviewSubmit(e)}
          className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-2"
        >
          <h2 className="text-base font-semibold text-[#0F172A]">Evaluate Milestone</h2>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">
              Obtained Marks (Max: {milestone.totalMarks})
            </label>
            <input
              type="number"
              min={0}
              max={milestone.totalMarks}
              step="0.5"
              required
              value={obtainedMarks}
              onChange={(e) => setObtainedMarks(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Decision</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {PROJECT_REVIEW_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReviewStatus(st)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    reviewStatus === st
                      ? st === 'APPROVED'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-amber-600 bg-amber-600 text-white'
                      : 'border-[#CBD5E1] text-[#1E293B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {st === 'APPROVED' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  {st === 'APPROVED' ? 'Approve' : 'Needs Revision'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Detailed Feedback *</label>
            <textarea
              required
              rows={5}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Code quality, architecture, UI polish, or specific items to revise..."
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSubmitting ? 'Saving Evaluation...' : 'Submit Evaluation'}
          </button>
        </form>
      </div>
    </div>
  );
}
