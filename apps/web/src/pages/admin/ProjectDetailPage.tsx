import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Plus,
  Rocket,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  MILESTONE_STATUSES,
  type AdminProjectDTO,
  type InternshipBatchDTO,
  type MilestoneStatus,
  type ProjectAssignmentDTO,
  type ProjectMilestoneDTO,
  type StudentDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<AdminProjectDTO | null>(null);
  const [assignments, setAssignments] = useState<ProjectAssignmentDTO[]>([]);
  const [students, setStudents] = useState<StudentDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Milestone form
  const [mTitle, setMTitle] = useState('');
  const [mDescription, setMDescription] = useState('');
  const [mInstructions, setMInstructions] = useState('');
  const [mMarks, setMMarks] = useState('25');
  const [mDueDate, setMDueDate] = useState('');
  const [mRequired, setMRequired] = useState(true);
  const [mStatus, setMStatus] = useState<MilestoneStatus>('PUBLISHED');
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);

  // Assign form
  const [assignMode, setAssignMode] = useState<'student' | 'batch'>('student');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [reassignExisting, setReassignExisting] = useState(false);

  const loadAll = async () => {
    if (!id) return;
    setIsLoading(true);
    setError('');
    try {
      const [projRes, assignRes, stuRes, batchRes] = await Promise.all([
        api.get<{ project: AdminProjectDTO }>(`/projects/${id}`),
        api.get<{ assignments: ProjectAssignmentDTO[] }>(
          `/projects/${id}/assignments?includeHistory=true`,
        ),
        api.get<{ students: StudentDTO[] }>('/students'),
        api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      ]);
      setProject(projRes.data.project);
      setAssignments(assignRes.data.assignments);
      setStudents(stuRes.data.students.filter((s) => s.isActive));
      setBatches(batchRes.data.batches);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handlePublish = async () => {
    if (!id) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/projects/${id}/publish`);
      setMessage('Project published and ready for assignment.');
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleArchive = async () => {
    if (!id) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/projects/${id}/archive`);
      setMessage('Project archived.');
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const resetMilestoneForm = () => {
    setMTitle('');
    setMDescription('');
    setMInstructions('');
    setMMarks('25');
    setMDueDate('');
    setMRequired(true);
    setMStatus('PUBLISHED');
    setEditingMilestoneId(null);
  };

  const startEditMilestone = (m: ProjectMilestoneDTO) => {
    setEditingMilestoneId(m.id);
    setMTitle(m.title);
    setMDescription(m.description);
    setMInstructions(m.instructions);
    setMMarks(String(m.totalMarks));
    setMDueDate(m.dueDate ? m.dueDate.slice(0, 10) : '');
    setMRequired(m.isRequired);
    setMStatus(m.status);
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError('');
    setMessage('');
    try {
      const payload = {
        title: mTitle,
        description: mDescription,
        instructions: mInstructions,
        totalMarks: Number(mMarks),
        dueDate: mDueDate ? new Date(mDueDate).toISOString() : null,
        isRequired: mRequired,
        status: mStatus,
      };
      if (editingMilestoneId) {
        await api.patch(`/projects/${id}/milestones/${editingMilestoneId}`, payload);
        setMessage('Milestone updated.');
      } else {
        await api.post(`/projects/${id}/milestones`, payload);
        setMessage('Milestone added.');
      }
      resetMilestoneForm();
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!id) return;
    setError('');
    try {
      await api.delete(`/projects/${id}/milestones/${milestoneId}`);
      setMessage('Milestone deleted.');
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleMoveMilestone = async (index: number, direction: -1 | 1) => {
    if (!id || !project?.milestones) return;
    const list = [...project.milestones];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[index];
    const target = list[targetIdx];
    if (!temp || !target) return;
    list[index] = target;
    list[targetIdx] = temp;
    try {
      await api.patch(`/projects/${id}/milestones/reorder`, {
        milestoneIds: list.map((m) => m.id),
      });
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((s) => s !== studentId) : [...prev, studentId],
    );
  };

  const handleAssignProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/projects/${id}/assign`, {
        ...(assignMode === 'student'
          ? { studentIds: selectedStudentIds }
          : { batchId: selectedBatchId || null }),
        dueDate: assignDueDate ? new Date(assignDueDate).toISOString() : null,
        reassign: reassignExisting,
      });
      setMessage('Project assigned successfully.');
      setSelectedStudentIds([]);
      setSelectedBatchId('');
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-[#64748B]">Loading project...</div>;
  }

  if (!project) {
    return <Alert variant="error" message={error || 'Project not found'} />;
  }

  const milestones = project.milestones ?? [];
  const publishedMarksSum = milestones
    .filter((m) => m.status === 'PUBLISHED')
    .reduce((sum, m) => sum + m.totalMarks, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/projects"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Projects
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[#0F172A]">{project.title}</h1>
              <Badge variant={project.status === 'PUBLISHED' ? 'success' : 'warning'}>
                {project.status}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-[#64748B]">{project.shortDescription}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.status === 'DRAFT' ? (
            <button
              type="button"
              onClick={() => void handlePublish()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Rocket className="h-4 w-4" />
              Publish Project
            </button>
          ) : null}
          {project.status !== 'ARCHIVED' ? (
            <button
              type="button"
              onClick={() => void handleArchive()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              <Archive className="h-4 w-4" />
              Archive
            </button>
          ) : null}
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Marks Configuration</p>
          <p className="mt-1 text-xl font-bold text-[#0F172A]">
            {publishedMarksSum} / {project.totalMarks}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Published milestones sum · Pass: {project.passingMarks}
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Difficulty & Type</p>
          <p className="mt-1 text-base font-semibold text-[#0F172A]">
            {project.difficultyLevel} · {project.projectType}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">Est. {project.estimatedDurationDays} days</p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Track / Course</p>
          <p className="mt-1 text-sm font-semibold text-[#0F172A]">
            {project.trackName ?? 'Any Track'}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">{project.courseTitle ?? 'No Course'}</p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Active Assignments</p>
          <p className="mt-1 text-xl font-bold text-[#0F172A]">{project.assignedCount}</p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {project.completedCount} completed ({project.completionRate}%)
          </p>
        </div>
      </div>

      {/* Milestone Builder */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Milestones ({milestones.length})
            </h2>
            {publishedMarksSum !== project.totalMarks ? (
              <span className="text-xs font-medium text-amber-700">
                Published sum ({publishedMarksSum}) must equal {project.totalMarks} to publish
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Marks balanced
              </span>
            )}
          </div>

          {milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#64748B]">
              No milestones added yet. Use the builder form to add milestones.
            </p>
          ) : (
            <div className="space-y-3">
              {milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#CBD5E1] p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-bold text-[#1E293B]">
                        #{m.order}
                      </span>
                      <span className="font-semibold text-[#0F172A]">{m.title}</span>
                      <Badge variant={m.status === 'PUBLISHED' ? 'success' : 'warning'}>
                        {m.status}
                      </Badge>
                      <Badge variant="neutral">{m.totalMarks} marks</Badge>
                      {m.isRequired ? <Badge variant="purple">Required</Badge> : null}
                    </div>
                    <p className="text-xs text-[#64748B]">{m.description}</p>
                    {m.dueDate ? (
                      <p className="text-xs text-[#64748B]">
                        Due: {new Date(m.dueDate).toLocaleDateString()}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveMilestone(idx, -1)}
                      className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === milestones.length - 1}
                      onClick={() => void handleMoveMilestone(idx, 1)}
                      className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditMilestone(m)}
                      className="rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs font-medium text-[#1E293B] hover:bg-[#F1F5F9]"
                    >
                      Edit
                    </button>
                    {(m.submissionCount ?? 0) === 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMilestone(m.id)}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => void handleSaveMilestone(e)}
          className="space-y-3.5 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-2"
        >
          <h3 className="text-base font-semibold text-[#0F172A]">
            {editingMilestoneId ? 'Edit Milestone' : 'Add Milestone'}
          </h3>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Title *</label>
            <input
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Description *</label>
            <textarea
              required
              rows={2}
              value={mDescription}
              onChange={(e) => setMDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Instructions</label>
            <textarea
              rows={2}
              value={mInstructions}
              onChange={(e) => setMInstructions(e.target.value)}
              placeholder="Deliverables, repo structure, deployment notes..."
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Marks *</label>
              <input
                type="number"
                min={1}
                required
                value={mMarks}
                onChange={(e) => setMMarks(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Status</label>
              <select
                value={mStatus}
                onChange={(e) => setMStatus(e.target.value as MilestoneStatus)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              >
                {MILESTONE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 items-center gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Due Date</label>
              <input
                type="date"
                value={mDueDate}
                onChange={(e) => setMDueDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <label className="mt-5 flex items-center gap-2 text-xs font-medium text-[#1E293B]">
              <input
                type="checkbox"
                checked={mRequired}
                onChange={(e) => setMRequired(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
              />
              Required Milestone
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
            >
              <Plus className="h-4 w-4" />
              {editingMilestoneId ? 'Update Milestone' : 'Add Milestone'}
            </button>
            {editingMilestoneId ? (
              <button
                type="button"
                onClick={resetMilestoneForm}
                className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm text-[#64748B] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </div>

      {/* Assign Project & Assigned Students */}
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={(e) => void handleAssignProject(e)}
          className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-2"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#0284C7]" />
            <h2 className="text-base font-semibold text-[#0F172A]">Assign Project</h2>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAssignMode('student')}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold ${
                assignMode === 'student'
                  ? 'bg-[#0284C7] text-white'
                  : 'border border-[#CBD5E1] text-[#1E293B]'
              }`}
            >
              Students
            </button>
            <button
              type="button"
              onClick={() => setAssignMode('batch')}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold ${
                assignMode === 'batch'
                  ? 'bg-[#0284C7] text-white'
                  : 'border border-[#CBD5E1] text-[#1E293B]'
              }`}
            >
              Batch
            </button>
          </div>

          {assignMode === 'student' ? (
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#CBD5E1] p-2.5">
              {students.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-[#F8FAFC]"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.includes(s.id)}
                    onChange={() => toggleStudentSelection(s.id)}
                    className="h-3.5 w-3.5 rounded text-[#0284C7]"
                  />
                  <span className="font-medium text-[#0F172A]">{s.fullName}</span>
                  <span className="text-[#64748B]">({s.email})</span>
                </label>
              ))}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Select Batch</label>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              >
                <option value="">Choose batch...</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Due Date (optional)</label>
            <input
              type="date"
              value={assignDueDate}
              onChange={(e) => setAssignDueDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#1E293B]">
            <input
              type="checkbox"
              checked={reassignExisting}
              onChange={(e) => setReassignExisting(e.target.checked)}
              className="h-4 w-4 rounded text-[#0284C7]"
            />
            Reassign if already active (preserves history)
          </label>

          <button
            type="submit"
            disabled={project.status !== 'PUBLISHED'}
            className="w-full rounded-xl bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
          >
            {project.status === 'PUBLISHED' ? 'Assign Project' : 'Publish Project Before Assigning'}
          </button>
        </form>

        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-3">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Project Assignments ({assignments.length})
          </h2>

          {assignments.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748B]">No students assigned yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {assignments.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-4 ${
                    a.isActive ? 'border-[#CBD5E1]' : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0F172A]">
                          {a.studentName ??
                            (a.members.length > 0
                              ? `Group (${a.members.map((m) => m.studentName).join(', ')})`
                              : 'Group')}
                        </span>
                        <Badge variant={a.status === 'COMPLETED' ? 'success' : 'purple'}>
                          {a.status}
                        </Badge>
                        {!a.isActive ? <Badge variant="neutral">Historical</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Progress: {a.progress.completedMilestones}/{a.progress.totalMilestones}{' '}
                        milestones ({a.progress.progressPercentage}%) · Score:{' '}
                        {a.progress.obtainedMarks}/{a.progress.totalProjectMarks}
                      </p>
                    </div>
                    {a.submissionsCount > 0 ? (
                      <span className="text-xs font-medium text-[#64748B]">
                        {a.submissionsCount} submission(s) · {a.pendingReviewCount} pending
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submissions & Review Queue */}
      <ProjectSubmissionsQueue assignments={assignments} />
    </div>
  );
}

function ProjectSubmissionsQueue({ assignments }: { assignments: ProjectAssignmentDTO[] }) {
  const submissions = assignments.flatMap((a) =>
    (a.submissions ?? []).map((sub) => ({
      id: sub.id,
      milestoneTitle: sub.milestoneTitle,
      studentName: sub.submittedByName || a.studentName || 'Student',
      submissionNumber: sub.submissionNumber,
      status: sub.status,
      submittedAt: sub.submittedAt,
    })),
  );

  if (submissions.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5">
      <h2 className="text-base font-semibold text-[#0F172A]">Milestone Submissions</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#64748B]">
            <tr>
              <th className="py-2.5 pr-4">Student</th>
              <th className="py-2.5 pr-4">Milestone</th>
              <th className="py-2.5 pr-4">Attempt</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Submitted</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {submissions.map((s) => (
              <tr key={s.id}>
                <td className="py-2.5 pr-4 font-medium text-[#0F172A]">{s.studentName}</td>
                <td className="py-2.5 pr-4 text-[#1E293B]">{s.milestoneTitle}</td>
                <td className="py-2.5 pr-4 text-[#64748B]">#{s.submissionNumber}</td>
                <td className="py-2.5 pr-4">
                  <Badge
                    variant={
                      s.status === 'APPROVED'
                        ? 'success'
                        : s.status === 'NEEDS_REVISION'
                          ? 'warning'
                          : 'purple'
                    }
                  >
                    {s.status}
                  </Badge>
                </td>
                <td className="py-2.5 pr-4 text-xs text-[#64748B]">
                  {new Date(s.submittedAt).toLocaleString()}
                </td>
                <td className="py-2.5 text-right">
                  <Link
                    to={`/admin/projects/submissions/${s.id}`}
                    className="rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    Review
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
