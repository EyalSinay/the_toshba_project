import { conflict } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockOpinionResponse } from '@/db/locks';
import { deleteOpinionAgreement } from '@/db/opinion-agreement-repository';
import { withTransaction } from '@/db/prisma';
import { loadVisibleResponse } from './_load';

export interface WithdrawAgreementInput {
  user: DomainUser;
  responseId: string;
}

/** Allowed while unverified too, like withdrawing anything else one wrote. */
export async function withdrawAgreement({
  user,
  responseId,
}: WithdrawAgreementInput): Promise<void> {
  await withTransaction(async () => {
    await lockOpinionResponse(responseId);
    await loadVisibleResponse(responseId, user.id);
    if (!(await deleteOpinionAgreement(responseId, user.id))) {
      throw conflict('אין הסכמה שלך לדעה הזאת');
    }
    await createAuditLog({
      action: 'OPINION_AGREEMENT_WITHDRAWN',
      entityType: 'OpinionResponse',
      entityId: responseId,
      userId: user.id,
    });
  });
}
