import type { CourseStatus } from '@sr-learn/shared';
import { Badge } from '../ui/Badge';

const COURSE_STATUS_MAP: Record<
  CourseStatus,
  { label: string; variant: 'purple' | 'dark' | 'neutral' | 'danger' }
> = {
  DRAFT: { label: 'Draft', variant: 'neutral' },
  PUBLISHED: { label: 'Published', variant: 'purple' },
  ARCHIVED: { label: 'Archived', variant: 'dark' },
};

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  const cfg = COURSE_STATUS_MAP[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PublishStatusBadge({ isPublished }: { isPublished: boolean }) {
  return (
    <Badge variant={isPublished ? 'purple' : 'neutral'}>
      {isPublished ? 'Published' : 'Draft'}
    </Badge>
  );
}
