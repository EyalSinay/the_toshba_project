import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { findOrCreateSage as upsertSage, type DbSage } from '@/db/sage-repository';

export async function findOrCreateSage(user: DomainUser, text: string): Promise<DbSage> {
  assertAllowed(canContribute(user.status));
  return upsertSage(text);
}
