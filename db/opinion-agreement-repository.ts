import { db } from './prisma';

export interface DbOpinionAgreement {
  user: { id: string; name: string };
}

export async function createOpinionAgreement(responseId: string, userId: string): Promise<void> {
  await db().opinionAgreement.create({ data: { responseId, userId } });
}

export async function hasAgreedWithResponse(responseId: string, userId: string): Promise<boolean> {
  const agreement = await db().opinionAgreement.findUnique({
    where: { responseId_userId: { responseId, userId } },
    select: { id: true },
  });
  return agreement !== null;
}

export async function deleteOpinionAgreement(responseId: string, userId: string): Promise<boolean> {
  const { count } = await db().opinionAgreement.deleteMany({ where: { responseId, userId } });
  return count > 0;
}

export async function deleteAgreementsByResponse(responseId: string): Promise<number> {
  const { count } = await db().opinionAgreement.deleteMany({ where: { responseId } });
  return count;
}

export async function listAgreementsByResponse(responseId: string): Promise<DbOpinionAgreement[]> {
  return db().opinionAgreement.findMany({
    where: { responseId },
    select: { user: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}
