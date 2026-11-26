import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Ban, Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { CERTIFICATE_STATUSES, type CertificateDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function CertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [issueDate, setIssueDate] = useState('');

  const [revokeTarget, setRevokeTarget] = useState<CertificateDTO | null>(null);
  const [revocationReason, setRevocationReason] = useState('');
  const [reissueTarget, setReissueTarget] = useState<CertificateDTO | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctedStudentName, setCorrectedStudentName] = useState('');

  const loadCertificates = async () => {
    setIsLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (issueDate) params.issueDate = issueDate;
      const res = await api.get<{ certificates: CertificateDTO[] }>('/certificates', { params });
      setCertificates(res.data.certificates);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadCertificates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, issueDate]);

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/certificates/${revokeTarget.id}/revoke`, { revocationReason });
      setRevokeTarget(null);
      setRevocationReason('');
      setMessage('Certificate revoked.');
      await loadCertificates();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleReissue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reissueTarget) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/certificates/${reissueTarget.id}/reissue`, {
        correctionReason,
        ...(correctedStudentName.trim()
          ? { studentNameSnapshot: correctedStudentName.trim() }
          : {}),
      });
      setReissueTarget(null);
      setCorrectionReason('');
      setCorrectedStudentName('');
      setMessage('Replacement certificate issued. Historical record preserved.');
      await loadCertificates();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Issued Certificates</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Search, download, revoke, or reissue SR CODE LABS internship certificates.
          </p>
        </div>
        <Link
          to="/admin/certificates/templates"
          className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          Manage Templates
        </Link>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadCertificates();
          }}
          className="grid gap-3 md:grid-cols-4"
        >
          <div className="relative md:col-span-2">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search certificate number or student..."
              className="w-full rounded-xl border border-[#CBD5E1] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Status</option>
            {CERTIFICATE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          />
        </form>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading certificates...
        </div>
      ) : certificates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
          <Award className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F172A]">No certificates found</h3>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Certificate No.</th>
                  <th className="px-4 py-3">Student & Program</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {certificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0F172A]">
                      {cert.certificateNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#0F172A]">{cert.studentNameSnapshot}</div>
                      <div className="text-xs text-[#64748B]">
                        {cert.programNameSnapshot} · {cert.trackNameSnapshot}
                      </div>
                      {cert.revocationReason ? (
                        <div className="mt-0.5 text-xs text-red-600">
                          Revoked: {cert.revocationReason}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {new Date(cert.issueDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={cert.status === 'ISSUED' ? 'success' : 'danger'}>
                        {cert.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/api/certificates/${cert.id}/download`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-[#F1F5F9]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
                        </a>
                        <Link
                          to={`/verify/${cert.verificationToken}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#0284C7] hover:bg-[#F0F9FF]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Verify
                        </Link>
                        {cert.status === 'ISSUED' ? (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(cert)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Revoke
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setReissueTarget(cert);
                            setCorrectedStudentName(cert.studentNameSnapshot);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-[#F1F5F9]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reissue
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Revoke Modal */}
      {revokeTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => void handleRevoke(e)}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              Revoke Certificate {revokeTarget.certificateNumber}?
            </h3>
            <p className="text-xs text-[#64748B]">
              Public verification will immediately display this certificate as revoked.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">
                Revocation Reason *
              </label>
              <textarea
                required
                rows={3}
                value={revocationReason}
                onChange={(e) => setRevocationReason(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-sm text-[#1E293B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Confirm Revoke
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Reissue Modal */}
      {reissueTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => void handleReissue(e)}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              Reissue Certificate ({reissueTarget.certificateNumber})
            </h3>
            <p className="text-xs text-[#64748B]">
              Generates a new certificate number & PDF while preserving the original record.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">
                Correction Reason *
              </label>
              <input
                type="text"
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="e.g., Spelling correction on student name"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">
                Student Name Snapshot
              </label>
              <input
                type="text"
                value={correctedStudentName}
                onChange={(e) => setCorrectedStudentName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReissueTarget(null)}
                className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-sm text-[#1E293B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
              >
                Reissue Certificate
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
