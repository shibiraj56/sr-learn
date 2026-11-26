import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, Copy, Download, ExternalLink } from 'lucide-react';
import type { CertificateDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentCertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await api.get<{ certificates: CertificateDTO[] }>('/learning/certificates');
        setCertificates(res.data.certificates);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const handleCopyVerifyUrl = async (cert: CertificateDTO) => {
    const url = `${window.location.origin}/verify/${cert.verificationToken}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(cert.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">My Certificates</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Download your official SR CODE LABS internship certificates and share your verification
            link.
          </p>
        </div>
        <Link
          to="/student/completion"
          className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          View Completion Status
        </Link>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Loading certificates...
        </div>
      ) : certificates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
          <Award className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
            No certificates issued yet
          </h3>
          <p className="mt-1 text-sm text-[#64748B]">
            Once your internship completion is approved by SR CODE LABS, your certificate will
            appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={cert.status === 'ISSUED' ? 'success' : 'danger'}>
                      {cert.status}
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-[#64748B]">
                      {cert.certificateNumber}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#0F172A]">{cert.title}</h2>
                  <p className="mt-0.5 text-sm text-[#64748B]">
                    {cert.programNameSnapshot} · {cert.trackNameSnapshot}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Issued on {new Date(cert.issueDate).toLocaleDateString()} · Completed{' '}
                    {new Date(cert.completionDate).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/learning/certificates/${cert.id}/download`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyVerifyUrl(cert)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
                  >
                    {copiedId === cert.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Verify Link
                      </>
                    )}
                  </button>
                  <Link
                    to={`/verify/${cert.verificationToken}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#0284C7] hover:bg-[#F0F9FF]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Verify Page
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
