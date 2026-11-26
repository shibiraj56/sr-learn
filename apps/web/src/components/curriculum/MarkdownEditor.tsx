import { useState } from 'react';
import { ContentPreview } from './ContentPreview';

export function MarkdownEditor({
  value,
  onChange,
  placeholder = 'Write lesson content in Markdown...',
  rows = 12,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const [tab, setTab] = useState<'write' | 'preview'>('write');

  return (
    <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
      <div className="flex items-center justify-between border-b border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('write')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              tab === 'write'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            Write Markdown
          </button>
          <button
            type="button"
            onClick={() => setTab('preview')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              tab === 'preview'
                ? 'bg-[#0284C7] text-white'
                : 'text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            Safe Preview
          </button>
        </div>
        <span className="text-[11px] text-[#64748B]">Markdown supported · Raw HTML disabled</span>
      </div>

      {tab === 'write' ? (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full resize-y p-4 font-mono text-sm text-[#0F172A] outline-none"
        />
      ) : (
        <div className="min-h-[240px] p-5">
          <ContentPreview content={value} />
        </div>
      )}
    </div>
  );
}
