import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, Ban, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { PublicCertificateVerificationDTO } from '@sr-learn/shared';
import { api } from '../lib/api';

export function PublicVerifyPage() {
  const { verificationToken } = useParams<{ verificationToken: string }>();
  const [data, setData] = useState<PublicCertificateVerificationDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      try {
        const res = await api.get<{ verification: PublicCertificateVerificationDTO }>(
          `/public/certificates/verify/${verificationToken}`,
        );
        setData(res.data.verification);
      } catch {
        setData({
          valid: false,
          status: 'INVALID',
          certificateNumber: null,
          studentName: null,
          programName: null,
          trackName: null,
          duration: null,
          issueDate: null,
          completionDate: null,
          issuingOrganization: null,
          tagline: null,
          revokedAt: null,
          revocationReason: null,
        });
      } finally {
        setIsLoading(false);
      }
    })();
  }, [verificationToken]);

  return (
    <div className="min-h-screen bg-[#F1F5F9] px-4 py-12 text-[#1E293B]">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-[#0284C7]">
            <Award className="h-4 w-4" />
            SR CODE LABS · Certificate Verification
          </div>
          <p className="mt-2 text-xs font-medium uppercase tracking-widest text-[#64748B]">
            BUILD. INNOVATE. SCALE.
          </p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-8 shadow-sm">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              Verifying certificate authenticity...
            </div>
          ) : !data || data.status === 'INVALID' ? (
            <div className="py-8 text-center">
              <ShieldAlert className="mx-auto h-12 w-12 text-[#DC2626]" />
              <h1 className="mt-4 text-xl font-bold text-[#0F172A]">Invalid Certificate</h1>
              <p className="mt-2 text-sm text-[#64748B]">
                No genuine certificate was found for this verification token. Please double-check
                the QR code or verification link.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div
                className={`flex items-center gap-3 rounded-xl border p-4 ${
                  data.status === 'VALID'
                    ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                    : 'border-red-200 bg-red-50 text-[#DC2626]'
                }`}
              >
                {data.status === 'VALID' ? (
                  <CheckCircle2 className="h-7 w-7 shrink-0" />
                ) : (
                  <Ban className="h-7 w-7 shrink-0" />
                )}
                <div>
                  <h1 className="text-lg font-bold">
                    {data.status === 'VALID'
                      ? 'Verified Genuine Certificate'
                      : 'Certificate Revoked'}
                  </h1>
                  <p className="text-xs opacity-90">
                    {data.status === 'VALID'
                      ? `Issued by ${data.issuingOrganization ?? 'SR CODE LABS'}`
                      : `Revoked${data.revokedAt ? ` on ${new Date(data.revokedAt).toLocaleDateString()}` : ''}${data.revocationReason ? `: ${data.revocationReason}` : ''}`}
                  </p>
                </div>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Recipient Name</dt>
                  <dd className="mt-1 text-base font-bold text-[#0F172A]">{data.studentName}</dd>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Certificate Number</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-[#0F172A]">
                    {data.certificateNumber}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Program</dt>
                  <dd className="mt-1 text-sm font-semibold text-[#1E293B]">{data.programName}</dd>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Internship Track</dt>
                  <dd className="mt-1 text-sm font-semibold text-[#1E293B]">{data.trackName}</dd>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Completion Date</dt>
                  <dd className="mt-1 text-sm font-medium text-[#1E293B]">
                    {data.completionDate ? new Date(data.completionDate).toLocaleDateString() : '—'}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-[#64748B]">Issue Date</dt>
                  <dd className="mt-1 text-sm font-medium text-[#1E293B]">
                    {data.issueDate ? new Date(data.issueDate).toLocaleDateString() : '—'}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="mt-8 border-t border-[#E2E8F0] pt-4 text-center">
            <Link to="/login" className="text-xs font-semibold text-[#0284C7] hover:underline">
              SR Learn LMS Portal →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
