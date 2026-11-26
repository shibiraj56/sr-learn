import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Clock, Edit3, Eye, Plus, Trash2 } from 'lucide-react';
import {
  createModuleSchema,
  type CourseDTO,
  type CourseModuleDTO,
  type CourseStatus,
  type LessonDTO,
} from '@sr-learn/shared';
import {
  CourseStatusBadge,
  PublishStatusBadge,
} from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add/Edit Module form
  const [showModuleForm, setShowModuleForm] = useState(false);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modDescription, setModDescription] = useState('');
  const [modWeekNumber, setModWeekNumber] = useState('');
  const [modDuration, setModDuration] = useState('60');
  const [isSavingModule, setIsSavingModule] = useState(false);

  // Delete confirmations
  const [deleteModuleTarget, setDeleteModuleTarget] = useState<CourseModuleDTO | null>(null);
  const [deleteLessonTarget, setDeleteLessonTarget] = useState<LessonDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCourse = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await api.get<{ course: CourseDTO }>(`/courses/${id}`);
      setCourse(res.data.course);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load course'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const handleCourseStatus = async (status: CourseStatus) => {
    if (!id) return;
    setError(null);
    setSuccess(null);
    try {
      await api.patch(`/courses/${id}/status`, { status });
      await loadCourse();
      setSuccess(`Course status updated to ${status}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update course status'));
    }
  };

  const openCreateModule = () => {
    setEditingModuleId(null);
    setModTitle('');
    setModDescription('');
    setModWeekNumber('');
    setModDuration('60');
    setShowModuleForm(true);
  };

  const openEditModule = (mod: CourseModuleDTO) => {
    setEditingModuleId(mod.id);
    setModTitle(mod.title);
    setModDescription(mod.description);
    setModWeekNumber(mod.weekNumber ? String(mod.weekNumber) : '');
    setModDuration(String(mod.estimatedDurationMinutes));
    setShowModuleForm(true);
  };

  const handleSaveModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = createModuleSchema.safeParse({
      title: modTitle,
      description: modDescription,
      weekNumber: modWeekNumber,
      estimatedDurationMinutes: modDuration,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid module fields');
      return;
    }

    setIsSavingModule(true);
    try {
      if (editingModuleId) {
        await api.patch(`/modules/${editingModuleId}`, {
          title: parsed.data.title,
          description: parsed.data.description,
          weekNumber: parsed.data.weekNumber,
          estimatedDurationMinutes: parsed.data.estimatedDurationMinutes,
        });
        setSuccess('Module updated.');
      } else {
        await api.post(`/courses/${id}/modules`, parsed.data);
        setSuccess('Module created.');
      }
      setShowModuleForm(false);
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save module'));
    } finally {
      setIsSavingModule(false);
    }
  };

  const handleToggleModulePublish = async (mod: CourseModuleDTO) => {
    setError(null);
    setSuccess(null);
    try {
      await api.patch(`/modules/${mod.id}/status`, { isPublished: !mod.isPublished });
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update module publish status'));
    }
  };

  const handleMoveModule = async (index: number, direction: -1 | 1) => {
    if (!course?.modules || !id) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= course.modules.length) return;

    const reordered = [...course.modules];
    const currentItem = reordered[index];
    const swapItem = reordered[targetIndex];
    if (!currentItem || !swapItem) return;

    reordered[index] = swapItem;
    reordered[targetIndex] = currentItem;

    setError(null);
    try {
      await api.patch(`/courses/${id}/modules/reorder`, {
        orderedIds: reordered.map((m) => m.id),
      });
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to reorder modules'));
    }
  };

  const handleToggleLessonPublish = async (lesson: LessonDTO) => {
    setError(null);
    setSuccess(null);
    try {
      await api.patch(`/lessons/${lesson.id}/status`, { isPublished: !lesson.isPublished });
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update lesson publish status'));
    }
  };

  const handleMoveLesson = async (mod: CourseModuleDTO, index: number, direction: -1 | 1) => {
    if (!mod.lessons) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= mod.lessons.length) return;

    const reordered = [...mod.lessons];
    const currentItem = reordered[index];
    const swapItem = reordered[targetIndex];
    if (!currentItem || !swapItem) return;

    reordered[index] = swapItem;
    reordered[targetIndex] = currentItem;

    setError(null);
    try {
      await api.patch(`/modules/${mod.id}/lessons/reorder`, {
        orderedIds: reordered.map((l) => l.id),
      });
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to reorder lessons'));
    }
  };

  const confirmDeleteModule = async () => {
    if (!deleteModuleTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/modules/${deleteModuleTarget.id}`);
      setDeleteModuleTarget(null);
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete module'));
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteLesson = async () => {
    if (!deleteLessonTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/lessons/${deleteLessonTarget.id}`);
      setDeleteLessonTarget(null);
      await loadCourse();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete lesson'));
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading curriculum...</div>;
  }

  if (!course) {
    return <Alert variant="error" message={error ?? 'Course not found'} />;
  }

  const modules = course.modules ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/admin/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Courses</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            {course.track ? <Badge variant="dark">{course.track.name}</Badge> : null}
            <CourseStatusBadge status={course.status} />
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">{course.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#64748B]">{course.description}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to={`/admin/courses/${course.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Course</span>
          </Link>
          {course.status !== 'PUBLISHED' ? (
            <button
              type="button"
              onClick={() => void handleCourseStatus('PUBLISHED')}
              className="rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
            >
              Publish Course
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleCourseStatus('DRAFT')}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Unpublish to Draft
            </button>
          )}
          {course.status !== 'ARCHIVED' ? (
            <button
              type="button"
              onClick={() => void handleCourseStatus('ARCHIVED')}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC]"
            >
              Archive
            </button>
          ) : null}
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Modules Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#0F172A]">Modules & Lessons ({modules.length})</h2>
        <button
          type="button"
          onClick={openCreateModule}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Module</span>
        </button>
      </div>

      {/* Add / Edit Module Form */}
      {showModuleForm ? (
        <form
          onSubmit={(e) => void handleSaveModule(e)}
          className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
        >
          <h3 className="text-base font-semibold text-[#0F172A]">
            {editingModuleId ? 'Edit Module' : 'Add New Module'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#1E293B]">Module Title *</label>
              <input
                type="text"
                required
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                placeholder="e.g., HTML & Semantic Markup"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-[#1E293B]">Week #</label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={modWeekNumber}
                  onChange={(e) => setModWeekNumber(e.target.value)}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1E293B]">Minutes</label>
                <input
                  type="number"
                  min={1}
                  value={modDuration}
                  onChange={(e) => setModDuration(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Description *</label>
            <textarea
              rows={2}
              required
              value={modDescription}
              onChange={(e) => setModDescription(e.target.value)}
              placeholder="What students will learn in this module..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowModuleForm(false)}
              className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingModule}
              className="rounded-xl bg-[#0284C7] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
            >
              {isSavingModule ? 'Saving...' : editingModuleId ? 'Update Module' : 'Create Module'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Modules List */}
      {modules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#1E293B]">No modules added yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Add your first module (e.g., Week 1) to start building lessons.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {modules.map((mod, modIndex) => {
            const lessons = mod.lessons ?? [];
            return (
              <div
                key={mod.id}
                className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs"
              >
                <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {mod.weekNumber ? (
                        <Badge variant="dark">Week {mod.weekNumber}</Badge>
                      ) : (
                        <Badge variant="neutral">Module {mod.order}</Badge>
                      )}
                      <PublishStatusBadge isPublished={mod.isPublished} />
                      <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{mod.estimatedDurationMinutes} min</span>
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[#0F172A]">{mod.title}</h3>
                    <p className="text-xs text-[#64748B]">{mod.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={modIndex === 0}
                      onClick={() => void handleMoveModule(modIndex, -1)}
                      className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                      title="Move module up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={modIndex === modules.length - 1}
                      onClick={() => void handleMoveModule(modIndex, 1)}
                      className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                      title="Move module down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleModulePublish(mod)}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0284C7] hover:bg-[#F0F9FF]"
                    >
                      {mod.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModule(mod)}
                      className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                      title="Edit module"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteModuleTarget(mod)}
                      className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-red-600 hover:bg-red-50"
                      title="Delete module"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      to={`/admin/modules/${mod.id}/lessons/new`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Lesson</span>
                    </Link>
                  </div>
                </div>

                {/* Lessons inside module */}
                {lessons.length === 0 ? (
                  <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                    No lessons in this module yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {lessons.map((lesson, lessonIndex) => (
                      <div
                        key={lesson.id}
                        className="flex flex-col gap-3 px-5 py-3.5 hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#94A3B8]">
                              #{lesson.order}
                            </span>
                            <span className="font-semibold text-sm text-[#0F172A]">
                              {lesson.title}
                            </span>
                            <Badge variant={lesson.lessonType === 'VIDEO' ? 'purple' : 'neutral'}>
                              {lesson.lessonType}
                            </Badge>
                            <PublishStatusBadge isPublished={lesson.isPublished} />
                            <span className="text-xs text-[#64748B]">
                              {lesson.estimatedDurationMinutes} min
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#64748B]">
                            {lesson.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={lessonIndex === 0}
                            onClick={() => void handleMoveLesson(mod, lessonIndex, -1)}
                            className="rounded-lg border border-[#CBD5E1] p-1 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                            title="Move lesson up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={lessonIndex === lessons.length - 1}
                            onClick={() => void handleMoveLesson(mod, lessonIndex, 1)}
                            className="rounded-lg border border-[#CBD5E1] p-1 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-30"
                            title="Move lesson down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleLessonPublish(lesson)}
                            className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-semibold text-[#0284C7] hover:bg-[#F0F9FF]"
                          >
                            {lesson.isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                          <Link
                            to={`/admin/lessons/${lesson.id}/preview`}
                            className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                            title="Preview lesson"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/admin/lessons/${lesson.id}/edit`}
                            className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                            title="Edit lesson"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteLessonTarget(lesson)}
                            className="rounded-lg border border-[#CBD5E1] p-1.5 text-red-600 hover:bg-red-50"
                            title="Delete lesson"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteModuleTarget)}
        title="Delete Module?"
        description={`Deleting "${deleteModuleTarget?.title ?? ''}" will permanently remove this module and all of its lessons.`}
        confirmLabel="Delete Module"
        isProcessing={isDeleting}
        onConfirm={() => void confirmDeleteModule()}
        onCancel={() => setDeleteModuleTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteLessonTarget)}
        title="Delete Lesson?"
        description={`Are you sure you want to delete "${deleteLessonTarget?.title ?? ''}"?`}
        confirmLabel="Delete Lesson"
        isProcessing={isDeleting}
        onConfirm={() => void confirmDeleteLesson()}
        onCancel={() => setDeleteLessonTarget(null)}
      />
    </div>
  );
}
