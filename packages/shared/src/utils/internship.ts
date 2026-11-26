import type { InternshipStatus } from '../types/track.js';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function calculateInternshipDurationDays(
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined,
): number | null {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
  if (diffDays < 0) return null;
  return diffDays;
}

export function formatInternshipDuration(
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined,
): string | null {
  const days = calculateInternshipDurationDays(startDate, endDate);
  if (days === null) return null;
  if (days === 0) return '1 day';
  if (days % 7 === 0) {
    const weeks = days / 7;
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  }
  if (days >= 14) {
    const weeks = Math.floor(days / 7);
    const remDays = days % 7;
    return `${weeks}w ${remDays}d (${days} days)`;
  }
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export function deriveInternshipStatus(
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined,
  currentStatus?: InternshipStatus,
): InternshipStatus {
  if (currentStatus === 'CANCELLED') {
    return 'CANCELLED';
  }

  if (!startDate || !endDate) {
    return currentStatus ?? 'UPCOMING';
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return currentStatus ?? 'UPCOMING';
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());

  if (todayUtc < startUtc) return 'UPCOMING';
  if (todayUtc > endUtc) return 'COMPLETED';
  return 'ACTIVE';
}
