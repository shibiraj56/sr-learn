import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  createQuestionSchema,
  QUESTION_TYPES,
  updateQuizSchema,
  type AdminQuestionDTO,
  type AdminQuizDTO,
  type QuestionType,
} from '@sr-learn/shared';
import { CourseStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

interface OptionDraft {
  optionText: string;
  isCorrect: boolean;
}

export function QuizDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [quiz, setQuiz] = useState<AdminQuizDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Quiz Settings
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [passingMarks, setPassingMarks] = useState('0');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [showResultsImmediately, setShowResultsImmediately] = useState(true);
  const [allowReview, setAllowReview] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Question Builder
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('SINGLE_CHOICE');
  const [marks, setMarks] = useState('1');
  const [explanation, setExplanation] = useState('');
  const [options, setOptions] = useState<OptionDraft[]>([
    { optionText: '', isCorrect: true },
    { optionText: '', isCorrect: false },
  ]);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState<AdminQuestionDTO | null>(null);
  const [isDeletingQuestion, setIsDeletingQuestion] = useState(false);

  const loadQuiz = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await api.get<{ quiz: AdminQuizDTO }>(`/quizzes/${id}`);
      const q = res.data.quiz;
      setQuiz(q);
      setTitle(q.title);
      setDescription(q.description);
      setInstructions(q.instructions);
      setDurationMinutes(String(q.durationMinutes));
      setPassingMarks(String(q.passingMarks));
      setMaxAttempts(String(q.maxAttempts));
      setShuffleQuestions(q.shuffleQuestions);
      setShuffleOptions(q.shuffleOptions);
      setShowResultsImmediately(q.showResultsImmediately);
      setAllowReview(q.allowReview);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = updateQuizSchema.safeParse({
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
      setError(parsed.error.issues[0]?.message ?? 'Invalid quiz settings');
      return;
    }

    setIsSavingSettings(true);
    try {
      await api.patch(`/quizzes/${id}`, parsed.data);
      await loadQuiz();
      setSuccess('Quiz settings saved.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save quiz settings'));
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handlePublish = async () => {
    if (!id) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post(`/quizzes/${id}/publish`);
      await loadQuiz();
      setSuccess('Quiz published! Eligible students can now take this assessment.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to publish quiz'));
    }
  };

  const handleArchive = async () => {
    if (!id) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post(`/quizzes/${id}/archive`);
      await loadQuiz();
      setSuccess('Quiz archived.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to archive quiz'));
    }
  };

  const openNewQuestion = () => {
    setEditingQuestionId(null);
    setQuestionText('');
    setQuestionType('SINGLE_CHOICE');
    setMarks('1');
    setExplanation('');
    setOptions([
      { optionText: '', isCorrect: true },
      { optionText: '', isCorrect: false },
    ]);
    setShowQuestionForm(true);
  };

  const openEditQuestion = (q: AdminQuestionDTO) => {
    setEditingQuestionId(q.id);
    setQuestionText(q.questionText);
    setQuestionType(q.questionType);
    setMarks(String(q.marks));
    setExplanation(q.explanation ?? '');
    setOptions(q.options.map((o) => ({ optionText: o.optionText, isCorrect: o.isCorrect })));
    setShowQuestionForm(true);
  };

  const handleQuestionTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === 'TRUE_FALSE') {
      setOptions([
        { optionText: 'True', isCorrect: true },
        { optionText: 'False', isCorrect: false },
      ]);
    }
  };

  const handleToggleOptionCorrect = (index: number) => {
    setOptions((prev) =>
      prev.map((opt, idx) => {
        if (questionType === 'MULTIPLE_CHOICE') {
          return idx === index ? { ...opt, isCorrect: !opt.isCorrect } : opt;
        }
        return { ...opt, isCorrect: idx === index };
      }),
    );
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = createQuestionSchema.safeParse({
      questionText,
      questionType,
      marks,
      explanation,
      options,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid question');
      return;
    }

    setIsSavingQuestion(true);
    try {
      if (editingQuestionId) {
        await api.patch(`/quizzes/${id}/questions/${editingQuestionId}`, parsed.data);
        setSuccess('Question updated.');
      } else {
        await api.post(`/quizzes/${id}/questions`, parsed.data);
        setSuccess('Question added.');
      }
      setShowQuestionForm(false);
      await loadQuiz();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save question'));
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const confirmDeleteQuestion = async () => {
    if (!id || !deleteQuestionTarget) return;
    setIsDeletingQuestion(true);
    try {
      await api.delete(`/quizzes/${id}/questions/${deleteQuestionTarget.id}`);
      setDeleteQuestionTarget(null);
      await loadQuiz();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete question'));
    } finally {
      setIsDeletingQuestion(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading quiz...</div>;
  }

  if (!quiz) {
    return <Alert variant="error" message={error ?? 'Quiz not found'} />;
  }

  const questions = quiz.questions ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/admin/quizzes"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Quizzes</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            {quiz.course?.track ? <Badge variant="dark">{quiz.course.track.name}</Badge> : null}
            <CourseStatusBadge status={quiz.status} />
            <span className="text-xs font-semibold text-[#0284C7]">
              Total Marks: {quiz.totalMarks}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">{quiz.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {quiz.status !== 'PUBLISHED' ? (
            <button
              type="button"
              onClick={() => void handlePublish()}
              className="rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
            >
              Publish Quiz
            </button>
          ) : null}
          {quiz.status !== 'ARCHIVED' ? (
            <button
              type="button"
              onClick={() => void handleArchive()}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Archive Quiz
            </button>
          ) : null}
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Settings Form */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Assessment Settings</h2>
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
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Minutes</label>
              <input
                type="number"
                min={1}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Pass Marks</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={passingMarks}
                onChange={(e) => setPassingMarks(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Max Tries</label>
              <input
                type="number"
                min={1}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
            <label className="block text-sm font-medium text-[#1E293B]">Instructions</label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-sm text-[#1E293B]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Shuffle Questions</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Shuffle Options</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showResultsImmediately}
              onChange={(e) => setShowResultsImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Show Results Immediately</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={allowReview}
              onChange={(e) => setAllowReview(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Allow Answer Review</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSavingSettings}
            className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
          >
            {isSavingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Questions Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#0F172A]">Questions ({questions.length})</h2>
        <button
          type="button"
          onClick={openNewQuestion}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Question</span>
        </button>
      </div>

      {/* Question Editor Form */}
      {showQuestionForm ? (
        <form
          onSubmit={(e) => void handleSaveQuestion(e)}
          className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
        >
          <h3 className="text-base font-semibold text-[#0F172A]">
            {editingQuestionId ? 'Edit Question' : 'Add Question'}
          </h3>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Question Type</label>
              <select
                value={questionType}
                onChange={(e) => handleQuestionTypeChange(e.target.value as QuestionType)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Marks</label>
              <input
                type="number"
                min={0.5}
                step="0.5"
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Question Text *</label>
            <textarea
              rows={2}
              required
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[#1E293B]">
                Answer Options (select correct answer{questionType === 'MULTIPLE_CHOICE' ? 's' : ''}
                )
              </label>
              {questionType !== 'TRUE_FALSE' && options.length < 8 ? (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => [...prev, { optionText: '', isCorrect: false }])
                  }
                  className="text-xs font-semibold text-[#0284C7] hover:underline"
                >
                  + Add Option
                </button>
              ) : null}
            </div>

            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <input
                  type={questionType === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                  name="correctOption"
                  checked={opt.isCorrect}
                  onChange={() => handleToggleOptionCorrect(idx)}
                  className="h-4 w-4 text-[#0284C7]"
                />
                <input
                  type="text"
                  required
                  value={opt.optionText}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, optionText: e.target.value } : o)),
                    )
                  }
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-sm outline-none focus:border-[#0284C7]"
                />
                {questionType !== 'TRUE_FALSE' && options.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Explanation (optional, shown during answer review)
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowQuestionForm(false)}
              className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingQuestion}
              className="rounded-xl bg-[#0284C7] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
            >
              {isSavingQuestion
                ? 'Saving...'
                : editingQuestionId
                  ? 'Update Question'
                  : 'Add Question'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Questions List */}
      {questions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
          No questions added yet. Add at least one question before publishing.
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-2xs">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#0284C7]">Q{idx + 1}</span>
                    <Badge variant="neutral">{q.questionType}</Badge>
                    <span className="text-xs font-semibold text-[#64748B]">{q.marks} marks</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#0F172A]">{q.questionText}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditQuestion(q)}
                    className="rounded-lg border border-[#CBD5E1] p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteQuestionTarget(q)}
                    className="rounded-lg border border-[#CBD5E1] p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.options.map((opt) => (
                  <div
                    key={opt.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                      opt.isCorrect
                        ? 'border-[#BAE6FD] bg-[#F0F9FF] font-semibold text-[#0F172A]'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#1E293B]'
                    }`}
                  >
                    {opt.isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#CBD5E1]" />
                    )}
                    <span>{opt.optionText}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteQuestionTarget)}
        title="Delete Question?"
        description="Are you sure you want to remove this question from the quiz?"
        confirmLabel="Delete"
        isProcessing={isDeletingQuestion}
        onConfirm={() => void confirmDeleteQuestion()}
        onCancel={() => setDeleteQuestionTarget(null)}
      />
    </div>
  );
}
