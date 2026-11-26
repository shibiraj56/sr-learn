import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  DATE_RANGE_PRESETS,
  REPORT_TYPES,
  type DateRangePreset,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type ReportType,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

interface PreviewReport {
  title: string;
  filterSummary: string;
  summaryStats: Array<{ label: string; value: string | number }>;
  columns: Array<{ header: string; key: string }>;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

export function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('students');
  const [preset, setPreset] = useState<DateRangePreset>('ALL');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');

  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [report, setReport] = useState<PreviewReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [tRes, bRes] = await Promise.all([
          api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
          api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
        ]);
        setTracks(tRes.data.tracks);
        setBatches(bRes.data.batches);
      } catch {
        // non-fatal
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      setError('');
      try {
        const params: Record<string, string> = { preset, format: 'json' };
        if (trackId) params.trackId = trackId;
        if (batchId) params.batchId = batchId;
        const res = await api.get<{ report: PreviewReport }>(`/reports/${reportType}`, { params });
        setReport(res.data.report);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    })();
  }, [reportType, preset, trackId, batchId]);

  const buildDownloadUrl = (format: 'csv' | 'pdf') => {
    const qs = new URLSearchParams({ preset, format });
    if (trackId) qs.set('trackId', trackId);
    if (batchId) qs.set('batchId', batchId);
    return `/api/reports/${reportType}?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Reports & Exports</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Generate formal SR CODE LABS reports in CSV, A4 PDF, or print-ready format (IST).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={buildDownloadUrl('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </a>
          <a
            href={buildDownloadUrl('pdf')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
          >
            <Download className="h-4 w-4" />
            Export PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm md:grid-cols-4 print:hidden">
        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value as ReportType)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#0284C7]"
        >
          {REPORT_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {rt.charAt(0).toUpperCase() + rt.slice(1)} Report
            </option>
          ))}
        </select>

        <select
          value={preset}
          onChange={(e) => setPreset(e.target.value as DateRangePreset)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          {DATE_RANGE_PRESETS.filter((p) => p !== 'CUSTOM').map((p) => (
            <option key={p} value={p}>
              {p.replace(/_/g, ' ')}
            </option>
          ))}
        </select>

        <select
          value={trackId}
          onChange={(e) => setTrackId(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Tracks</option>
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} — {b.name}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Building report...
        </div>
      ) : report ? (
        <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="border-b border-[#CBD5E1] p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#0284C7] uppercase">
              <FileText className="h-4 w-4" />
              SR CODE LABS · BUILD. INNOVATE. SCALE.
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#0F172A]">{report.title}</h2>
            <p className="text-xs text-[#64748B]">{report.filterSummary}</p>
            {report.summaryStats.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-3">
                {report.summaryStats.map((s) => (
                  <span
                    key={s.label}
                    className="rounded-lg bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-[#1E293B]"
                  >
                    {s.label}: {s.value}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  {report.columns.map((c) => (
                    <th key={c.key} className="px-4 py-3">
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={report.columns.length} className="p-8 text-center text-[#64748B]">
                      No records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#F8FAFC]">
                      {report.columns.map((col) => (
                        <td key={col.key} className="px-4 py-3 text-xs text-[#1E293B]">
                          {String(row[col.key] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
