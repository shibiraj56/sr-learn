import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, Plus } from 'lucide-react';
import type { CertificateTemplateDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function CertificateTemplatesPage() {
  const [templates, setTemplates] = useState<CertificateTemplateDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [name, setName] = useState('');
  const [title, setTitle] = useState('Certificate of Internship Completion');
  const [organizationName, setOrganizationName] = useState('SR CODE LABS');
  const [tagline, setTagline] = useState('BUILD. INNOVATE. SCALE.');
  const [description, setDescription] = useState(
    'has successfully completed the structured internship program at SR CODE LABS.',
  );
  const [signatureName, setSignatureName] = useState('Program Director');
  const [signatureDesignation, setSignatureDesignation] = useState('SR CODE LABS');
  const [primaryColor, setPrimaryColor] = useState('#7C3AED');
  const [secondaryColor, setSecondaryColor] = useState('#09090B');
  const [footerText, setFooterText] = useState('Verified via SR Learn — SR CODE LABS');
  const [isDefault, setIsDefault] = useState(false);

  const loadTemplates = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get<{ templates: CertificateTemplateDTO[] }>('/certificate-templates');
      setTemplates(res.data.templates);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadTemplates();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/certificate-templates', {
        name,
        isDefault,
        title,
        organizationName,
        tagline,
        description,
        signatureName,
        signatureDesignation,
        primaryColor,
        secondaryColor,
        footerText,
        showVerificationQr: true,
      });
      setName('');
      setMessage('Certificate template created.');
      await loadTemplates();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handlePreviewPdf = async (templateId: string) => {
    try {
      const res = await api.post(
        `/certificate-templates/${templateId}/preview`,
        {},
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(res.data as Blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/admin/certificates"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" />
          Certificates
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Certificate Templates</h1>
          <p className="text-sm text-[#64748B]">
            Configure SR CODE LABS branding, signatures, colors, and preview printable PDFs.
          </p>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {message ? <Alert variant="success" message={message} /> : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {isLoading ? (
            <div className="rounded-2xl border border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">
              Loading templates...
            </div>
          ) : (
            templates.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border-2 bg-white p-6 shadow-sm"
                style={{ borderColor: t.primaryColor }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-[#0F172A]">{t.name}</h2>
                    {t.isDefault ? <Badge variant="purple">Default</Badge> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePreviewPdf(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview A4 PDF
                  </button>
                </div>

                <div className="mt-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center">
                  <p
                    className="text-sm font-bold tracking-widest uppercase"
                    style={{ color: t.secondaryColor }}
                  >
                    {t.organizationName}
                  </p>
                  <p
                    className="mt-0.5 text-[10px] font-bold tracking-widest uppercase"
                    style={{ color: t.primaryColor }}
                  >
                    {t.tagline}
                  </p>
                  <p className="mt-3 text-xl font-bold text-[#0F172A]">{t.title}</p>
                  <p className="mt-2 text-xs text-[#64748B]">{t.description}</p>
                  <p className="mt-3 text-xs font-medium text-[#1E293B]">
                    Signed by: {t.signatureName} ({t.signatureDesignation})
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-3.5 rounded-2xl border border-[#CBD5E1] bg-white p-5 lg:col-span-2"
        >
          <h3 className="text-base font-semibold text-[#0F172A]">New Certificate Template</h3>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Template Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Track Excellence 2026"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Certificate Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Organization</label>
              <input
                type="text"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Signature Name</label>
              <input
                type="text"
                required
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Designation</label>
              <input
                type="text"
                required
                value={signatureDesignation}
                onChange={(e) => setSignatureDesignation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Primary Color</label>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B]">Secondary Color</label>
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B]">Footer Text</label>
            <input
              type="text"
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#1E293B]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded text-[#0284C7]"
            />
            Set as default template
          </label>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
          >
            <Plus className="h-4 w-4" />
            Create Template
          </button>
        </form>
      </div>
    </div>
  );
}
