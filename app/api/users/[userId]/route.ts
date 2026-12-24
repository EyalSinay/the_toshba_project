import { notFound } from '@/domain/errors';
import { findUserById } from '@/db/user-repository';
import { findVerificationByUserId } from '@/db/verification-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getCurrentUser } from '@/lib/auth-utils';

export const GET = route<{ userId: string }>(async ({ params }) => {
  const [user, verification, viewer] = await Promise.all([
    findUserById(params.userId),
    findVerificationByUserId(params.userId),
    getCurrentUser(),
  ]);
  if (!user) throw notFound('המשתמש לא נמצא');

  const { email, ...publicProfile } = user;
  const active = user.status === 'VerifiedUser' ? verification : null;
  return apiSuccess({
    ...publicProfile,
    ...(viewer ? { email } : {}),
    verifiedBy: active ? { id: active.verifiedBy.id, name: active.verifiedBy.name } : null,
    verifiedAt: active?.createdAt ?? null,
  });
});
