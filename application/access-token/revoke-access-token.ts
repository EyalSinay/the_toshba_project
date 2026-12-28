import { revokeToken } from '@/db/access-token-repository';
import { notFound } from '@/domain/errors';

/** Another user's token is reported as missing. */
export async function revokeAccessToken(id: string, userId: string): Promise<void> {
  if (!(await revokeToken(id, userId, new Date()))) throw notFound('ההתחברות לא נמצאה');
}
