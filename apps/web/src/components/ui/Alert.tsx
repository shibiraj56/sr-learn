import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function Alert({
  variant = 'error',
  message,
}: {
  variant?: 'error' | 'success' | 'info';
  message: string;
}) {
  const styles =
    variant === 'error'
      ? 'border-red-200 bg-red-50 text-[#DC2626]'
      : variant === 'info'
        ? 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0284C7]'
        : 'border-emerald-200 bg-emerald-50 text-[#16A34A]';

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${styles}`}
    >
      {variant === 'error' ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
      ) : variant === 'info' ? (
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
      )}
      <span>{message}</span>
    </div>
  );
}
