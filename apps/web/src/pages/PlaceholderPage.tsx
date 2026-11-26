import { Clock } from 'lucide-react';

export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#BAE6FD] bg-white p-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
        <Clock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-[#0F172A]">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">{description}</p>
      <span className="mt-4 inline-block rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white">
        Scheduled for Upcoming Milestone
      </span>
    </div>
  );
}
