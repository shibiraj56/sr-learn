import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import {
  PROJECT_DIFFICULTIES,
  PROJECT_TYPES,
  type AdminProjectDTO,
  type InternshipTrackDTO,
  type ProjectDifficulty,
  type ProjectType,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

export function CreateProjectPage() {
  const navigate = useNavigate();
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string; trackId: string }>>([]);

  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [objectives, setObjectives] = useState('');
  const [requirements, setRequirements] = useState('');
  const [technicalRequirements, setTechnicalRequirements] = useState('');
  const [technologyStack, setTechnologyStack] = useState('');
  const [difficultyLevel, setDifficultyLevel] = useState<ProjectDifficulty>('BEGINNER');
  const [projectType, setProjectType] = useState<ProjectType>('INDIVIDUAL');
  const [trackId, setTrackId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('40');
  const [estimatedDurationDays, setEstimatedDurationDays] = useState('14');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [tRes, cRes] = await Promise.all([
          api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
          api.get<{ courses: Array<{ id: string; title: string; trackId: string }> }>('/courses'),
        ]);
        setTracks(tRes.data.tracks);
        setCourses(cRes.data.courses);
      } catch {
        // ignore metadata errors
      }
    })();
  }, []);

  const filteredCourses = trackId ? courses.filter((c) => c.trackId === trackId) : courses;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      const res = await api.post<{ project: AdminProjectDTO }>('/projects', {
        title,
        shortDescription,
        description,
        objectives,
        requirements,
        technicalRequirements,
        technologyStack,
        difficultyLevel,
        projectType,
        trackId: trackId || null,
        courseId: courseId || null,
        totalMarks: Number(totalMarks),
        passingMarks: Number(passingMarks),
        estimatedDurationDays: Number(estimatedDurationDays),
      });
      navigate(`/admin/projects/${res.data.project.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/admin/projects"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Create Internship Project</h1>
          <p className="text-sm text-[#64748B]">
            Save as a draft first, then add milestones and publish when ready.
          </p>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-[#1E293B]">Project Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Full-Stack Task & Sprint Tracker"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-[#1E293B]">Short Description *</label>
            <input
              type="text"
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Concise summary displayed on project cards"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-[#1E293B]">
              Detailed Project Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the business context, architecture expectations, and deliverables..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Learning Objectives</label>
            <textarea
              rows={3}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="What skills should interns demonstrate?"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Suggested Technology Stack
            </label>
            <textarea
              rows={3}
              value={technologyStack}
              onChange={(e) => setTechnologyStack(e.target.value)}
              placeholder="React, TypeScript, Express, PostgreSQL, Prisma..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Functional Requirements
            </label>
            <textarea
              rows={3}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="Core features and user flows required..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Technical Requirements
            </label>
            <textarea
              rows={3}
              value={technicalRequirements}
              onChange={(e) => setTechnicalRequirements(e.target.value)}
              placeholder="Auth, validation, testing, deployment standards..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Difficulty Level</label>
            <select
              value={difficultyLevel}
              onChange={(e) => setDifficultyLevel(e.target.value as ProjectDifficulty)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              {PROJECT_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Project Type</label>
            <select
              value={projectType}
              onChange={(e) => setProjectType(e.target.value as ProjectType)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Internship Track (optional)
            </label>
            <select
              value={trackId}
              onChange={(e) => {
                setTrackId(e.target.value);
                setCourseId('');
              }}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              <option value="">None</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Course (optional)</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            >
              <option value="">None</option>
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3 md:col-span-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Total Marks</label>
              <input
                type="number"
                min={1}
                required
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Passing Marks</label>
              <input
                type="number"
                min={0}
                required
                value={passingMarks}
                onChange={(e) => setPassingMarks(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Est. Days</label>
              <input
                type="number"
                min={1}
                required
                value={estimatedDurationDays}
                onChange={(e) => setEstimatedDurationDays(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#CBD5E1] pt-4">
          <Link
            to="/admin/projects"
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSaving ? 'Saving...' : 'Save Project Draft'}
          </button>
        </div>
      </form>
    </div>
  );
}
