import Markdown from 'react-markdown';

/**
 * Safely renders Markdown content to React elements.
 * react-markdown does not execute raw HTML or scripts by default.
 */
export function ContentPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-sm italic text-[#94A3B8]">No content provided yet.</p>;
  }

  return (
    <div className="space-y-4 text-sm leading-relaxed text-[#1E293B]">
      <Markdown
        components={{
          h1: ({ children }) => (
            <h1 className="mt-6 text-2xl font-bold tracking-tight text-[#0F172A]">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-5 text-xl font-bold tracking-tight text-[#0F172A]">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-4 text-base font-bold text-[#0F172A]">{children}</h3>
          ),
          p: ({ children }) => <p className="text-sm leading-7 text-[#1E293B]">{children}</p>,
          ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-6">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1.5 pl-6">{children}</ol>,
          li: ({ children }) => <li className="text-[#1E293B]">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#0284C7] bg-[#F0F9FF]/50 py-2 pl-4 italic text-[#1E293B]">
              {children}
            </blockquote>
          ),
          code: ({ children, className }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <code className="block overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-xs text-zinc-100">
                  {children}
                </code>
              );
            }
            return (
              <code className="rounded bg-[#F0F9FF] px-1.5 py-0.5 font-mono text-xs font-medium text-[#0F172A]">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-3 overflow-x-auto">{children}</pre>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0284C7] underline hover:text-[#0F172A]"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
