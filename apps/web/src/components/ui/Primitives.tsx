import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border border-[#CBD5E1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'sky',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'sky' | 'silver' | 'success' | 'warning';
}) {
  const iconTone =
    tone === 'sky'
      ? 'bg-[#E0F2FE] text-[#0284C7] border-[#BAE6FD]'
      : tone === 'success'
        ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
        : tone === 'warning'
          ? 'bg-amber-50 text-[#D97706] border-amber-200'
          : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]';

  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#94A3B8]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#64748B]">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#0F172A]">{value}</p>
          {hint ? <p className="mt-0.5 text-xs text-[#94A3B8]">{hint}</p> : null}
        </div>
        {icon ? (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconTone}`}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-[#0284C7] text-white hover:bg-[#0369A1] border border-[#0284C7] shadow-xs',
    secondary: 'bg-white text-[#1E293B] hover:bg-[#F1F5F9] border border-[#CBD5E1]',
    danger: 'bg-[#DC2626] text-white hover:bg-red-700 border border-[#DC2626] shadow-xs',
    ghost:
      'bg-transparent text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] border border-transparent',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#0284C7]/30 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder-[#94A3B8] outline-none transition focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 disabled:bg-[#F1F5F9] ${className}`}
    />
  );
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#1E293B] outline-none transition focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 disabled:bg-[#F1F5F9] ${className}`}
    />
  );
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder-[#94A3B8] outline-none transition focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 disabled:bg-[#F1F5F9] ${className}`}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0F9FF] text-[#0284C7]">
        {icon}
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1 text-sm text-[#64748B]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-6">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-[#E2E8F0]" />
      ))}
    </div>
  );
}
