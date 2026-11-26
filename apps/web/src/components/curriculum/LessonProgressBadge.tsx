import type { ProgressStatus } from '@sr-learn/shared';
import { Badge } from '../ui/Badge';

const PROGRESS_MAP: Record<
  ProgressStatus,
  { label: string; variant: 'neutral' | 'sky' | 'success' }
> = {
  NOT_STARTED: { label: 'Not Started', variant: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', variant: 'sky' },
  COMPLETED: { label: 'Completed', variant: 'success' },
};

export function LessonProgressBadge({ status }: { status: ProgressStatus }) {
  const cfg = PROGRESS_MAP[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
