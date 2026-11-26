import type { InternshipStatus } from '@sr-learn/shared';
import { Badge } from './Badge';

const STATUS_CONFIG: Record<
  InternshipStatus,
  { label: string; variant: 'purple' | 'dark' | 'neutral' | 'danger' }
> = {
  UPCOMING: { label: 'Upcoming', variant: 'neutral' },
  ACTIVE: { label: 'Active', variant: 'purple' },
  COMPLETED: { label: 'Completed', variant: 'dark' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
};

export function InternshipStatusBadge({ status }: { status: InternshipStatus }) {
  const config = STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
