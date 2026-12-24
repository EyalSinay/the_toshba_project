import type { RevisionStatus, Result } from '../types';
import { ok, fail } from '../types';

const VALID_TRANSITIONS: Record<RevisionStatus, readonly RevisionStatus[]> = {
  Draft: ['Pending', 'Obsolete'],
  Pending: ['Draft', 'Approved', 'Rejected', 'Obsolete'],
  Approved: [],
  Rejected: [],
  Obsolete: [],
};

export function canTransition(from: RevisionStatus, to: RevisionStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function validateTransition(from: RevisionStatus, to: RevisionStatus): Result {
  if (canTransition(from, to)) {
    return ok();
  }
  return fail(`לא ניתן להעביר גרסה ממצב ${from} למצב ${to}`, 'CONFLICT');
}
