import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, GitBranch, Send } from 'lucide-react';
import type { StudentProjectDetailDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<StudentProjectDetailDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [activeMilestoneId, setActiveMilestoneId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [deploymentUrl, setDeploymentUrl] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadDetail = async () => {
    if (!id) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get<StudentProjectDetailDTO>(`/learning/projects/${id}`);
      setDetail(res.data);
      if (!activeMilestoneId && res.data.milestones[0]) {
        setActiveMilestoneId(res.data.milestones[0].milestone.id);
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
  }, [id]);

  const handleSubmitMilestone = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault();
    if (!detail) return;
    setIsSubmitting(true);
    setError('');
    setMessage('');
    try {
      await api.post(`/learning/projects/milestones/${milestoneId}/submissions`, {
        projectAssignmentId: detail.assignment.id,
        description,
        githubUrl: githubUrl.trim() || null,
        deploymentUrl: deploymentUrl.trim() || null,
        documentUrl: documentUrl.trim() || null,
      });
      setDescription('');
      setGithubUrl('');
      setDeploymentUrl('');
      setDocumentUrl('');
      setMessage('Milestone deliverable submitted for review!');
      await loadDetail();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center text-sm text-[#64748B]">Loading project workspace...</div>
    );
  }

  if (!detail) {
    return <Alert variant="error" message={error || 'Project not found'} />;
  }

  const { assignment, project, milestones } = detail;
  const activeWorkspace =
    milestones.find((m) => m.milestone.id === activeMilestoneId) ?? milestones[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/student/projects"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            My Projects
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[#0F172A]">{project.title}</h1>
              <Badge variant={assignment.status === 'COMPLETED' ? 'success' : 'purple'}>
                {assignment.status}
              </Badge>
            </div>
            <p className="text-sm text-[#64748B]">{project.shortDescription}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-right">
          <p className="text-xs text-[#64748B]">Overall Progress</p>
          <p className="text-lg font-bold text-[#0F172A]">
            {assignment.progress.progressPercentage}% · {assignment.progress.obtainedMarks}/
            {assignment.progress.totalProjectMarks} marks
          </p>
          {assignment.progress.passed !== null ? (
            <p
              className={`text-xs font-semibold ${
                assignment.progress.passed ? 'text-emerald-600' : 'text-red-600'
              }`}
            >
              {assignment.progress.passed ? 'PASSED' : 'BELOW PASSING MARKS'}
            </p>
          ) : null}
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      {/* Project Overview */}
      <div className="grid gap-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 md:grid-cols-2">
        <div className="md:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#64748B]">
            Project Description
          </h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#1E293B]">{project.description}</p>
        </div>
        {project.objectives ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Learning Objectives
            </h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#1E293B]">{project.objectives}</p>
          </div>
        ) : null}
        {project.technologyStack ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Technology Stack
            </h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#1E293B]">
              {project.technologyStack}
            </p>
          </div>
        ) : null}
        {project.requirements ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Functional Requirements
            </h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#1E293B]">
              {project.requirements}
            </p>
          </div>
        ) : null}
        {project.technicalRequirements ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Technical Requirements
            </h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#1E293B]">
              {project.technicalRequirements}
            </p>
          </div>
        ) : null}
      </div>

      {/* Milestone Timeline & Workspace */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-2.5 rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Milestones</h2>
          {milestones.map((ws) => {
            const isSelected = activeWorkspace?.milestone.id === ws.milestone.id;
            return (
              <button
                key={ws.milestone.id}
                type="button"
                onClick={() => setActiveMilestoneId(ws.milestone.id)}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#0284C7] bg-[#F0F9FF]'
                    : 'border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#64748B]">
                    Milestone #{ws.milestone.order}
                  </span>
                  {ws.isApproved ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : ws.latestSubmission ? (
                    <Badge variant="warning">{ws.latestSubmission.status}</Badge>
                  ) : (
                    <Badge variant="neutral">Pending</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">{ws.milestone.title}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">{ws.milestone.totalMarks} marks</p>
              </button>
            );
          })}
        </div>

        {activeWorkspace ? (
          <div className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 lg:col-span-2">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  {activeWorkspace.milestone.title}
                </h2>
                <Badge variant="purple">{activeWorkspace.milestone.totalMarks} marks</Badge>
              </div>
              <p className="mt-1.5 text-sm text-[#1E293B]">
                {activeWorkspace.milestone.description}
              </p>
              {activeWorkspace.milestone.instructions ? (
                <div className="mt-3 rounded-xl bg-[#F8FAFC] p-3.5 text-xs text-[#1E293B]">
                  <span className="font-semibold text-[#0F172A]">Instructions: </span>
                  {activeWorkspace.milestone.instructions}
                </div>
              ) : null}
            </div>

            {activeWorkspace.canSubmit ? (
              <form
                onSubmit={(e) => void handleSubmitMilestone(e, activeWorkspace.milestone.id)}
                className="space-y-3.5 border-t border-[#CBD5E1] pt-4"
              >
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {activeWorkspace.latestSubmission
                    ? 'Resubmit Milestone Deliverable'
                    : 'Submit Milestone Deliverable'}
                </h3>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B]">
                    GitHub Repository URL
                  </label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username/project-repo"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#1E293B]">
                      Live Deployment URL
                    </label>
                    <input
                      type="url"
                      value={deploymentUrl}
                      onChange={(e) => setDeploymentUrl(e.target.value)}
                      placeholder="https://my-app.vercel.app"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E293B]">
                      Optional Document Link
                    </label>
                    <input
                      type="url"
                      value={documentUrl}
                      onChange={(e) => setDocumentUrl(e.target.value)}
                      placeholder="https://docs.google.com/..."
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B]">
                    Description of Completed Work *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Summarize implemented features, test coverage, and deployment notes..."
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {isSubmitting ? 'Submitting...' : 'Submit Deliverable'}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs text-[#1E293B]">
                {activeWorkspace.isApproved
                  ? 'This milestone has been approved!'
                  : 'Your latest submission is currently pending mentor review.'}
              </div>
            )}

            {activeWorkspace.submissions.length > 0 ? (
              <div className="space-y-3 border-t border-[#CBD5E1] pt-4">
                <h3 className="text-sm font-semibold text-[#0F172A]">Submission History</h3>
                {activeWorkspace.submissions.map((sub) => (
                  <div key={sub.id} className="rounded-xl border border-[#CBD5E1] p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">
                        Submission #{sub.submissionNumber} ·{' '}
                        {new Date(sub.submittedAt).toLocaleString()}
                      </span>
                      <Badge
                        variant={
                          sub.status === 'APPROVED'
                            ? 'success'
                            : sub.status === 'NEEDS_REVISION'
                              ? 'warning'
                              : 'purple'
                        }
                      >
                        {sub.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[#1E293B]">{sub.description}</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {sub.githubUrl ? (
                        <a
                          href={sub.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          GitHub
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {sub.deploymentUrl ? (
                        <a
                          href={sub.deploymentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline"
                        >
                          Live Demo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                    {sub.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="mt-2.5 rounded-lg bg-[#F8FAFC] p-2.5 text-[#1E293B]"
                      >
                        <div className="font-semibold">
                          Review: {rev.reviewStatus} · {rev.obtainedMarks}/
                          {activeWorkspace.milestone.totalMarks} marks
                        </div>
                        <p className="mt-0.5 text-[#64748B]">{rev.feedback}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
