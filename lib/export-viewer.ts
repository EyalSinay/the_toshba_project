import { after, type NextRequest } from 'next/server';
import { authenticateToken } from '@/application/access-token/authenticate-token';
import { recordTokenUse } from '@/db/access-token-repository';
import { unauthorized } from '@/domain/errors';
import { getCurrentUser } from './auth-utils';

/**
 * Who asks for the export: the owner of the access token, or else the user who
 * is signed in to the site, or null for a guest. A token that isn't good is an
 * error and never a guest, or the workspace would take the private items for
 * removed ones and delete them. No other route accepts a token.
 */
export async function getExportViewerId(request: NextRequest): Promise<string | null> {
  const authorization = request.headers.get('Authorization');
  if (authorization === null) return (await getCurrentUser())?.id ?? null;

  const token = /^Bearer +(\S+)$/i.exec(authorization)?.[1];
  if (!token) throw unauthorized('כותרת ההתחברות אינה תקינה');
  const { tokenId, userId, recordUse } = await authenticateToken(token);
  // After the response, so that nobody waits for it.
  if (recordUse) after(() => recordTokenUse(tokenId, new Date()));
  return userId;
}
