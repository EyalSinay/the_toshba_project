import type { DomainUser, VerificationRequestStatus, Result } from '../types';
import { ok, fail } from '../types';

const VALID_VERIFICATION_TRANSITIONS: Record<
  VerificationRequestStatus,
  readonly VerificationRequestStatus[]
> = {
  Pending: ['Approved', 'Rejected'],
  Approved: [],
  Rejected: [],
};

export function canVerify(verifier: DomainUser): Result {
  if (verifier.status !== 'VerifiedUser') {
    return fail('רק משתמשים מאומתים יכולים לאמת אחרים');
  }
  return ok();
}

export function canRequestVerification(user: DomainUser): Result {
  if (user.status !== 'PendingVerification') {
    return fail('רק משתמש שטרם אומת יכול לבקש אימות', 'CONFLICT');
  }
  return ok();
}

export function validateVerificationTransition(
  from: VerificationRequestStatus,
  to: VerificationRequestStatus,
): Result {
  if (VALID_VERIFICATION_TRANSITIONS[from].includes(to)) {
    return ok();
  }
  return fail('בקשת האימות כבר טופלה', 'CONFLICT');
}
