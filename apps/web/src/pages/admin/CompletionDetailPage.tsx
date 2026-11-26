import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  MinusCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { CertificateTemplateDTO, InternshipCompletionDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function CompletionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [completion, setCompletion] = useState<InternshipCompletionDTO | null>(null);
  const [templates, setTemplates] = useState<CertificateTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [adminNotes, setAdminNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const loadData = async () => {
    if (!id) return;
    setIsLoading(true);
    setError('');
    try {
      const [compRes, tplRes] = await Promise.all([
        api.get<{ completion: InternshipCompletionDTO }>(`/completions/${id}`),
        api.get<{ templates: CertificateTemplateDTO[] }>('/certificate-templates'),
      ]);
      setCompletion(compRes.data.completion);
      setTemplates(tplRes.data.templates);
      const def = tplRes.data.templates.find((t) => t.isDefault) ?? tplRes.data.templates[0];
      if (def && !selectedTemplateId) setSelectedTemplateId(def.id);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleRecalculate = async () => {
    if (!id) return;
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ completion: InternshipCompletionDTO }>(
        `/completions/${id}/recalculate`,
      );
      setCompletion(res.data.completion);
      setMessage('Eligibility recalculated from latest database records.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    setIsProcessing(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ completion: InternshipCompletionDTO }>(
        `/completions/${id}/approve`,
        { adminNotes: adminNotes.trim() || null },
      );
      setCompletion(res.data.completion);
      setApproveConfirmOpen(false);
      setMessage('Internship completion approved! You can now issue a certificate.');
    } catch (err) {
      setError(getApiErrorMessage(err));
      setApproveConfirmOpen(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setIsProcessing(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ completion: InternshipCompletionDTO }>(
        `/completions/${id}/reject`,
        { rejectionReason, adminNotes: adminNotes.trim() || null },
      );
      setCompletion(res.data.completion);
      setRejectionReason('');
      setMessage('Completion rejected and feedback recorded.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleIssueCertificate = async () => {
    if (!id) return;
    setIsProcessing(true);
    setError('');
    setMessage('');
    try {
      await api.post(`/completions/${id}/certificates/issue`, {
        templateId: selectedTemplateId || null,
      });
      setMessage('Certificate issued and PDF generated successfully!');
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center text-sm text-[#64748B]">Loading completion report...</div>
    );
  }

  if (!completion) {
    return <Alert variant="error" message={error || 'Completion record not found'} />;
  }

  const activeCert = completion.certificates.find((c) => c.status === 'ISSUED');

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/completions"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Completions
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[#0F172A]">{completion.studentName}</h1>
              <Badge variant={completion.status === 'APPROVED' ? 'success' : 'purple'}>
                {completion.status}
              </Badge>
            </div>
            <p className="text-sm text-[#64748B]">
              {completion.studentEmail} · {completion.trackName ?? 'No Track'} ·{' '}
              {completion.batchCode ?? 'No Batch'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleRecalculate()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          <RefreshCw className="h-4 w-4" />
          Recalculate Eligibility
        </button>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Eligibility Progress</p>
          <p className="mt-1 text-2xl font-bold text-[#0284C7]">
            {completion.eligibilityPercentage}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Overall Score</p>
          <p className="mt-1 text-2xl font-bold text-[#0F172A]">
            {completion.totalScore} / {completion.maximumScore}
          </p>
          <p className="text-xs text-[#64748B]">{completion.breakdown.overallScorePercentage}%</p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Internship Dates</p>
          <p className="mt-1 text-xs font-medium text-[#1E293B]">
            Start:{' '}
            {completion.internshipStartDate
              ? new Date(completion.internshipStartDate).toLocaleDateString()
              : '—'}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#1E293B]">
            End:{' '}
            {completion.internshipEndDate
              ? new Date(completion.internshipEndDate).toLocaleDateString()
              : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
          <p className="text-xs text-[#64748B]">Student Profile</p>
          <Link
            to={`/admin/students/${completion.studentId}`}
            className="mt-2 inline-block text-xs font-semibold text-[#0284C7] hover:underline"
          >
            Inspect Source Records →
          </Link>
        </div>
      </div>

      {/* Criteria Breakdown */}
      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Eligibility Criteria Breakdown</h2>
        <div className="mt-4 space-y-3">
          {completion.breakdown.criteria.map((c) => {
            const criterionStatus = c.status ?? (c.met ? 'COMPLETED' : 'PENDING');
            return (
              <div
                key={c.requirementType}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] p-4"
              >
                <div className="flex items-start gap-3">
                  {criterionStatus === 'COMPLETED' ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                  ) : criterionStatus === 'NOT_CONFIGURED' ? (
                    <MinusCircle className="mt-0.5 h-5 w-5 text-[#94A3B8]" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 text-red-500" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0F172A]">{c.label}</span>
                      <Badge variant={c.isRequired ? 'purple' : 'neutral'}>
                        {c.isRequired ? 'Required' : 'Optional'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Current: {c.currentValue} · Target: {c.targetValue}
                    </p>
                    {c.missingReason ? (
                      <p className="mt-1 text-xs font-medium text-red-600">{c.missingReason}</p>
                    ) : null}
                  </div>
                </div>
                <Badge
                  variant={
                    criterionStatus === 'COMPLETED'
                      ? 'success'
                      : criterionStatus === 'NOT_CONFIGURED'
                        ? 'neutral'
                        : 'warning'
                  }
                >
                  {criterionStatus === 'NOT_CONFIGURED' ? 'NOT CONFIGURED' : criterionStatus}
                </Badge>
              </div>
            );
          })}
        </div>
      </div>

      {/* Approval & Certificate Issuance */}
      <div className="grid gap-6 lg:grid-cols-2">
        {completion.status !== 'APPROVED' ? (
          <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">Completion Decision</h2>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">
                Admin Notes (optional)
              </label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>

            <button
              type="button"
              disabled={completion.breakdown.missingRequirements.length > 0 || isProcessing}
              onClick={() => setApproveConfirmOpen(true)}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {completion.breakdown.missingRequirements.length > 0
                ? 'Cannot Approve (Requirements Incomplete)'
                : 'Approve Internship Completion'}
            </button>

            <form
              onSubmit={(e) => void handleReject(e)}
              className="space-y-2.5 border-t border-[#CBD5E1] pt-4"
            >
              <label className="block text-xs font-medium text-[#1E293B]">
                Reject Completion (Reason required)
              </label>
              <input
                type="text"
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason for rejecting completion..."
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
              <button
                type="submit"
                disabled={isProcessing}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Reject Completion
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6">
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-base font-semibold">Completion Approved</h2>
            </div>
            <p className="text-xs text-[#1E293B]">
              Approved by {completion.reviewedByName ?? 'Admin'} on{' '}
              {completion.reviewedAt ? new Date(completion.reviewedAt).toLocaleString() : '—'}
            </p>

            {!activeCert ? (
              <div className="space-y-3 border-t border-emerald-200 pt-4">
                <label className="block text-xs font-medium text-[#1E293B]">
                  Certificate Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.isDefault ? '(Default)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleIssueCertificate()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
                >
                  <Award className="h-4 w-4" />
                  {isProcessing ? 'Generating PDF...' : 'Issue Certificate'}
                </button>
              </div>
            ) : (
              <div className="space-y-2 border-t border-emerald-200 pt-4 text-xs">
                <p className="font-semibold text-[#0F172A]">
                  Certificate Issued: {activeCert.certificateNumber}
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/certificates/${activeCert.id}/download`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 font-semibold text-white hover:bg-[#1E293B]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </a>
                  <Link
                    to="/admin/certificates"
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
                  >
                    Manage in Certificates
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Certificate History */}
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Certificates ({completion.certificates.length})
          </h2>
          {completion.certificates.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748B]">No certificates issued yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {completion.certificates.map((cert) => (
                <div key={cert.id} className="rounded-xl border border-[#CBD5E1] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">{cert.certificateNumber}</span>
                    <Badge variant={cert.status === 'ISSUED' ? 'success' : 'danger'}>
                      {cert.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[#64748B]">
                    Issued {new Date(cert.issueDate).toLocaleDateString()} ·{' '}
                    <Link
                      to={`/verify/${cert.verificationToken}`}
                      className="text-[#0284C7] hover:underline"
                    >
                      Verify Link
                    </Link>
                  </p>
                  {cert.revocationReason ? (
                    <p className="mt-1 text-red-600">Revoked: {cert.revocationReason}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={approveConfirmOpen}
        title="Approve Internship Completion?"
        description={`Confirm that ${completion.studentName} has satisfied all internship requirements and is approved for certificate issuance.`}
        confirmLabel="Approve Completion"
        isProcessing={isProcessing}
        onConfirm={() => void handleApprove()}
        onCancel={() => setApproveConfirmOpen(false)}
      />
    </div>
  );
}
