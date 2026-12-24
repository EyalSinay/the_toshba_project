import type { DomainUser, DomainRevision, MinorChangeRequestStatus, Result } from '../types';
import { ok, fail } from '../types';

export function canManageMinorChangeRequest(user: DomainUser, revision: DomainRevision): boolean {
  return revision.createdByUserId === user.id || user.role === 'Admin' || user.role === 'Senior';
}

export function canRequestMinorChange(user: DomainUser, revision: DomainRevision): Result {
  if (!canManageMinorChangeRequest(user, revision)) {
    return fail('רק יוצר הגרסה, מנהל מערכת או מנהל בכיר יכולים לבקש שינוי מינורי');
  }
  if (revision.status !== 'Pending') {
    return fail('ניתן לבקש שינוי מינורי רק בגרסה שממתינה לאישור', 'CONFLICT');
  }
  return ok();
}

const VALID_TRANSITIONS: Record<string, MinorChangeRequestStatus[]> = {
  Pending: ['Approved', 'Rejected'],
};

export function validateMinorChangeTransition(
  current: MinorChangeRequestStatus,
  target: MinorChangeRequestStatus,
): Result {
  const allowed = VALID_TRANSITIONS[current];
  if (!allowed || !allowed.includes(target)) {
    return fail('הבקשה לשינוי מינורי כבר טופלה', 'CONFLICT');
  }
  return ok();
}
