import { USER_ROLE_LABELS } from '@/domain/labels';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockFirstAdmin } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import {
  adminExists,
  normalizeEmail,
  updateUserRole,
  updateUserStatus,
  type DbUser,
} from '@/db/user-repository';
import {
  findPendingRequestByRequester,
  updateVerificationRequestStatus,
} from '@/db/verification-repository';

export interface GrantFirstAdminInput {
  user: DbUser;
  /** The address Google confirmed in this sign-in. */
  email: string;
  /** The address configured for the first admin, if there is one. */
  adminEmail?: string;
}

/**
 * Makes the owner of the configured address a verified admin, as long as the
 * system has no admin. After that, roles are changed only by an admin.
 */
export async function grantFirstAdmin({
  user,
  email,
  adminEmail,
}: GrantFirstAdminInput): Promise<void> {
  if (!adminEmail || normalizeEmail(email) !== normalizeEmail(adminEmail)) return;

  await withTransaction(async () => {
    await lockFirstAdmin();
    if (await adminExists()) return;

    await updateUserStatus(user.id, 'VerifiedUser');
    await updateUserRole(user.id, 'Admin');
    const pendingRequest = await findPendingRequestByRequester(user.id);
    if (pendingRequest) await updateVerificationRequestStatus(pendingRequest.id, 'Approved');

    await createAuditLog({
      action: 'FIRST_ADMIN_GRANTED',
      entityType: 'User',
      entityId: user.id,
      userId: user.id,
      metadata: { previousRole: user.role, previousStatus: user.status },
    });
    await createNotification({
      userId: user.id,
      type: 'ROLE_CHANGED',
      entityType: 'User',
      entityId: user.id,
      message: `תפקידך עודכן ל${USER_ROLE_LABELS.Admin}`,
    });
  });
}
