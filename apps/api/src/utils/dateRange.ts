import type { DateRangePreset } from '@sr-learn/shared';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface ResolvedDateRange {
  preset: DateRangePreset;
  startDate: Date | null;
  endDate: Date | null;
  label: string;
}

function getIstDayStartUtc(date: Date): Date {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  return new Date(Date.UTC(y, m, d, 0, 0, 0, 0) - IST_OFFSET_MS);
}

function getIstDayEndUtc(date: Date): Date {
  const start = getIstDayStartUtc(date);
  return new Date(start.getTime() + 86400000 - 1);
}

export function resolveIstDateRange(
  preset: DateRangePreset = 'ALL',
  customStart?: string,
  customEnd?: string,
): ResolvedDateRange {
  const now = new Date();

  if (preset === 'TODAY') {
    return {
      preset,
      startDate: getIstDayStartUtc(now),
      endDate: getIstDayEndUtc(now),
      label: 'Today (IST)',
    };
  }

  if (preset === 'LAST_7_DAYS') {
    const start = new Date(getIstDayStartUtc(now).getTime() - 6 * 86400000);
    return {
      preset,
      startDate: start,
      endDate: getIstDayEndUtc(now),
      label: 'Last 7 Days (IST)',
    };
  }

  if (preset === 'LAST_30_DAYS') {
    const start = new Date(getIstDayStartUtc(now).getTime() - 29 * 86400000);
    return {
      preset,
      startDate: start,
      endDate: getIstDayEndUtc(now),
      label: 'Last 30 Days (IST)',
    };
  }

  if (preset === 'THIS_MONTH') {
    const ist = new Date(now.getTime() + IST_OFFSET_MS);
    const start = new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1, 0, 0, 0, 0) - IST_OFFSET_MS,
    );
    return {
      preset,
      startDate: start,
      endDate: getIstDayEndUtc(now),
      label: 'This Month (IST)',
    };
  }

  if (preset === 'LAST_MONTH') {
    const ist = new Date(now.getTime() + IST_OFFSET_MS);
    const firstOfThisMonth = new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1, 0, 0, 0, 0) - IST_OFFSET_MS,
    );
    const firstOfLastMonth = new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 1, 1, 0, 0, 0, 0) - IST_OFFSET_MS,
    );
    return {
      preset,
      startDate: firstOfLastMonth,
      endDate: new Date(firstOfThisMonth.getTime() - 1),
      label: 'Last Month (IST)',
    };
  }

  if (preset === 'CUSTOM' && (customStart || customEnd)) {
    const startDate = customStart ? getIstDayStartUtc(new Date(customStart)) : null;
    const endDate = customEnd ? getIstDayEndUtc(new Date(customEnd)) : null;
    return {
      preset,
      startDate,
      endDate,
      label: `Custom (${customStart ?? '...'} to ${customEnd ?? '...'} IST)`,
    };
  }

  return {
    preset: 'ALL',
    startDate: null,
    endDate: null,
    label: 'All Time',
  };
}

export function buildDateFilter(range: ResolvedDateRange) {
  if (!range.startDate && !range.endDate) return undefined;
  return {
    ...(range.startDate ? { gte: range.startDate } : {}),
    ...(range.endDate ? { lte: range.endDate } : {}),
  };
}

export function formatIstDateTime(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatIstDate(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}
