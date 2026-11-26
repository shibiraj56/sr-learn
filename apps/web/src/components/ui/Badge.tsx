import type { ReactNode } from 'react';

export type BadgeVariant =
  'sky' | 'info' | 'purple' | 'dark' | 'neutral' | 'danger' | 'success' | 'warning';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  sky: 'bg-[#E0F2FE] text-[#0284C7] border-[#BAE6FD]',
  info: 'bg-[#E0F2FE] text-[#0284C7] border-[#BAE6FD]',
  purple: 'bg-[#E0F2FE] text-[#0284C7] border-[#BAE6FD]',
  dark: 'bg-[#0F172A] text-white border-[#0F172A]',
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  danger: 'bg-red-50 text-[#DC2626] border-red-200',
  success: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  warning: 'bg-amber-50 text-[#D97706] border-amber-200',
};

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: ReactNode;
  variant?: BadgeVariant;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${VARIANT_CLASSES[variant]}`}
    >
      {children}
    </span>
  );
}
