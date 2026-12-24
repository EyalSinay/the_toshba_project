import { fail, ok, type Result, type UserRole, type UserStatus } from '../types';

// ─── Status-based permissions ───────────────────────────

// ─── Role-based permissions (hierarchical) ──────────────
// Hierarchy: Admin > Senior > Moderator > User.
// Each role inherits the permissions of the roles below it.

export function canApproveRevision(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior';
}

export function canRejectRevision(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior';
}

export function canApproveImage(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior' || role === 'Moderator';
}

export function canApproveMinorChange(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior' || role === 'Moderator';
}

export function canMergeTopicsAndSages(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior' || role === 'Moderator';
}

export function canManageRoles(role: UserRole): boolean {
  return role === 'Admin';
}

export function canDirectlyVerifyUsers(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior';
}

export function canRevokeVerification(role: UserRole): boolean {
  return role === 'Admin' || role === 'Senior';
}

/** Unverified users, including those whose verification was revoked, are read-only. */
export function canContribute(status: UserStatus): Result {
  return status === 'VerifiedUser' ? ok() : fail('רק משתמשים מאומתים יכולים לכתוב ולערוך תוכן');
}
