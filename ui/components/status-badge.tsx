import { IMAGE_STATUS_LABELS, USER_ROLE_LABELS } from '@/domain/labels';

const VARIANT_CLASSES = {
  green: 'bg-green-100 text-green-900',
  yellow: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-900',
  gray: 'bg-gray-200 text-gray-700',
  blue: 'bg-blue-100 text-blue-800',
} as const;

type Variant = keyof typeof VARIANT_CLASSES;
type BadgeType = 'userStatus' | 'userRole' | 'requestStatus' | 'imageStatus';

const BADGES: Record<BadgeType, Record<string, { label: string; variant: Variant }>> = {
  userStatus: {
    VerifiedUser: { label: 'מאומת', variant: 'green' },
    PendingVerification: { label: 'ממתין לאימות', variant: 'yellow' },
  },
  userRole: {
    Admin: { label: USER_ROLE_LABELS.Admin, variant: 'red' },
    Moderator: { label: USER_ROLE_LABELS.Moderator, variant: 'blue' },
    Senior: { label: USER_ROLE_LABELS.Senior, variant: 'blue' },
    User: { label: USER_ROLE_LABELS.User, variant: 'gray' },
  },
  requestStatus: {
    Draft: { label: 'טיוטה', variant: 'gray' },
    Pending: { label: 'ממתין', variant: 'yellow' },
    Approved: { label: 'אושר', variant: 'green' },
    Rejected: { label: 'נדחה', variant: 'red' },
    Obsolete: { label: 'מיושן', variant: 'gray' },
    Current: { label: 'נוכחית', variant: 'blue' },
  },
  imageStatus: {
    PendingApproval: { label: IMAGE_STATUS_LABELS.PendingApproval, variant: 'yellow' },
    Approved: { label: IMAGE_STATUS_LABELS.Approved, variant: 'green' },
    Rejected: { label: IMAGE_STATUS_LABELS.Rejected, variant: 'red' },
  },
};

interface StatusBadgeProps {
  type: BadgeType;
  value: string;
}

export function StatusBadge({ type, value }: StatusBadgeProps) {
  const { label, variant } = BADGES[type][value] ?? { label: value, variant: 'gray' };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}
