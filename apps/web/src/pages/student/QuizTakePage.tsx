import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import type { StudentQuizAttemptDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function QuizTakePage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<StudentQuizAttemptDTO | null>(null);
  const [answersMap, setAnswersMap] = useState<Record<string, string[]>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ attempt: StudentQuizAttemptDTO }>(
          `/learning/attempts/${attemptId}`,
        );
        if (!active) return;
        const data = res.data.attempt;
        if (data.status !== 'IN_PROGRESS') {
          navigate(`/student/attempts/${attemptId}/result`, { replace: true });
          return;
        }
        setAttempt(data);
        const initialAnswers: Record<string, string[]> = {};
        for (const a of data.answers) {
          initialAnswers[a.questionId] = a.selectedOptions;
        }
        setAnswersMap(initialAnswers);

        const expiresMs = new Date(data.expiresAt).getTime();
        const serverNowMs = new Date(data.serverNow).getTime();
        setRemainingSeconds(Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000)));
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load assessment'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attemptId, navigate]);

  // Countdown timer
  useEffect(() => {
    if (remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      navigate(`/student/attempts/${attemptId}/result`, { replace: true });
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingSeconds, attemptId, navigate]);

  const persistAnswers = useCallback(
    async (questionId: string, selectedOptions: string[]) => {
      if (!attemptId) return;
      setIsSaving(true);
      try {
        await api.patch(`/learning/attempts/${attemptId}/answers`, {
          answers: [{ questionId, selectedOptions }],
        });
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to save answer'));
      } finally {
        setIsSaving(false);
      }
    },
    [attemptId],
  );

  const handleSelectOption = (questionId: string, optionId: string, isMultiple: boolean) => {
    setAnswersMap((prev) => {
      const current = prev[questionId] ?? [];
      const next = isMultiple
        ? current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId]
        : [optionId];

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        void persistAnswers(questionId, next);
      }, 300);

      return { ...prev, [questionId]: next };
    });
  };

  const handleSubmit = async () => {
    if (!attemptId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      // Flush any unsaved answers first
      const allAnswers = Object.entries(answersMap).map(([questionId, selectedOptions]) => ({
        questionId,
        selectedOptions,
      }));
      if (allAnswers.length > 0) {
        await api.patch(`/learning/attempts/${attemptId}/answers`, { answers: allAnswers });
      }
      await api.post(`/learning/attempts/${attemptId}/submit`);
      navigate(`/student/attempts/${attemptId}/result`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit assessment'));
      setConfirmSubmitOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading assessment...</div>;
  }

  if (!attempt) {
    return <Alert variant="error" message={error ?? 'Assessment attempt not found'} />;
  }

  const questions = attempt.questions;
  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answersMap[q.id]?.length ?? 0) > 0).length;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F172A] px-6 py-4 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
            Attempt #{attempt.attemptNumber} · {answeredCount}/{questions.length} Answered
          </p>
          <h1 className="text-lg font-bold">{attempt.quizTitle}</h1>
        </div>

        <div className="flex items-center gap-4">
          {isSaving ? <span className="text-xs text-[#94A3B8]">Saving...</span> : null}
          <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-bold text-[#38BDF8]">
            <Clock className="h-4 w-4" />
            <span>{formatCountdown(remainingSeconds ?? 0)}</span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
          >
            Submit Quiz
          </button>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Navigator */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Questions</h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = (answersMap[q.id]?.length ?? 0) > 0;
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg text-xs font-bold transition ${
                      isCurrent
                        ? 'bg-[#0284C7] text-white'
                        : isAnswered
                          ? 'bg-[#0F172A] text-white'
                          : 'border border-[#CBD5E1] bg-[#F8FAFC] text-[#1E293B] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Active Question */}
        {currentQuestion ? (
          <div className="space-y-6 lg:col-span-8 xl:col-span-9">
            <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-bold text-[#0284C7]">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <span className="font-semibold">{currentQuestion.marks} marks</span>
              </div>

              <h2 className="mt-3 text-lg font-bold text-[#0F172A]">
                {currentQuestion.questionText}
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                {currentQuestion.questionType === 'MULTIPLE_CHOICE'
                  ? 'Select all that apply'
                  : 'Select one option'}
              </p>

              <div className="mt-5 space-y-3">
                {currentQuestion.options.map((opt) => {
                  const isSelected = (answersMap[currentQuestion.id] ?? []).includes(opt.id);
                  const isMultiple = currentQuestion.questionType === 'MULTIPLE_CHOICE';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(currentQuestion.id, opt.id, isMultiple)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                        isSelected
                          ? 'border-[#0284C7] bg-[#F0F9FF] font-semibold text-[#0F172A]'
                          : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:border-[#BAE6FD] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                          isMultiple ? 'rounded' : 'rounded-full'
                        } ${
                          isSelected
                            ? 'border-[#0284C7] bg-[#0284C7] text-white'
                            : 'border-zinc-400'
                        }`}
                      >
                        {isSelected ? <CheckCircle2 className="h-3 w-3" /> : null}
                      </span>
                      <span>{opt.optionText}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC] disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="rounded-xl bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
                >
                  Review & Submit
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        title="Submit Assessment?"
        description={`You have answered ${answeredCount} of ${questions.length} questions. Once submitted, you cannot change your answers.`}
        confirmLabel="Submit Now"
        isProcessing={isSubmitting}
        onConfirm={() => void handleSubmit()}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </div>
  );
}
