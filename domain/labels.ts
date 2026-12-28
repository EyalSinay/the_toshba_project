import type { ClusterVisibility, ImageStatus, UserRole } from './types';

/** Hebrew names of values shown in the interface and in notifications. */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  User: 'משתמש רגיל',
  Moderator: 'מנהל תוכן',
  Senior: 'מנהל בכיר',
  Admin: 'מנהל מערכת',
};

export function agreementCountLabel(count: number): string {
  return count === 1 ? 'הסכמה אחת' : `${count} הסכמות`;
}

export const IMAGE_STATUS_LABELS: Record<ImageStatus, string> = {
  PendingApproval: 'ממתין לאישור',
  Approved: 'אושר',
  Rejected: 'נדחה',
};

export const CLUSTER_VISIBILITY_LABELS: Record<ClusterVisibility, string> = {
  Private: 'פרטי',
  Shared: 'משותף',
  Public: 'ציבורי',
};
