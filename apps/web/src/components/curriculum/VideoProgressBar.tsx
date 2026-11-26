// eslint-disable-next-line react-refresh/only-export-components
export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VideoProgressBar({ percentage, label }: { percentage: number; label?: string }) {
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#64748B]">{label ?? 'Progress'}</span>
        <span className="font-bold text-[#0F172A]">{clamped}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <div
          className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
