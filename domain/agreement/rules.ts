import type { DomainRevision, DomainUser, Result } from '../types';
import { ok, fail } from '../types';

export function canAgree(user: DomainUser, revision: DomainRevision): Result {
  if (user.status !== 'VerifiedUser') {
    return fail('רק משתמשים מאומתים יכולים להסכים לגרסה');
  }
  if (revision.status !== 'Pending') {
    return fail('ניתן להסכים רק לגרסה שממתינה לאישור', 'CONFLICT');
  }
  if (user.id === revision.createdByUserId) {
    return fail('לא ניתן להסכים לגרסה שלך');
  }
  return ok();
}
