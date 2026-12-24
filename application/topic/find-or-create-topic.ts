import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { findOrCreateTopic as upsertTopic, type DbTopic } from '@/db/topic-repository';

export async function findOrCreateTopic(user: DomainUser, text: string): Promise<DbTopic> {
  assertAllowed(canContribute(user.status));
  return upsertTopic(text);
}
