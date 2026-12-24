import type { DomainUser, DomainRevision, Result } from '../types';
import { ok, fail } from '../types';
import { SYSTEM_CONFIG } from '@/lib/config';

export function canApproveRevision(user: DomainUser, revision: DomainRevision): Result {
  if (revision.status !== 'Pending') {
    return fail('ניתן לאשר רק גרסה שממתינה לאישור', 'CONFLICT');
  }
  if (user.role !== 'Admin' && user.role !== 'Senior') {
    return fail('רק מנהל מערכת או מנהל בכיר יכולים לאשר גרסה');
  }
  return ok();
}

export function canRejectRevision(
  user: DomainUser,
  revision: DomainRevision,
  rejectionNote?: string,
): Result {
  if (revision.status !== 'Pending') {
    return fail('ניתן לדחות רק גרסה שממתינה לאישור', 'CONFLICT');
  }
  if (user.role !== 'Admin' && user.role !== 'Senior') {
    return fail('רק מנהל מערכת או מנהל בכיר יכולים לדחות גרסה');
  }
  if (user.role === 'Senior' && (!rejectionNote || rejectionNote.trim().length === 0)) {
    return fail('מנהל בכיר חייב לצרף הערה לדחייה', 'VALIDATION_ERROR');
  }
  return ok();
}

export function shouldAutoApprove(agreementCount: number): boolean {
  return agreementCount >= SYSTEM_CONFIG.AGREEMENT_THRESHOLD;
}

export type CompetingRevisionPolicy = 'reject' | 'keep';

export function getCompetingRevisionPolicy(isMinorChange: boolean): CompetingRevisionPolicy {
  return isMinorChange ? 'keep' : 'reject';
}
