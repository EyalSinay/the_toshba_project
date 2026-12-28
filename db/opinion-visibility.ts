import type { Prisma } from './generated/prisma/client';

// The rules of `domain/opinion/rules.ts` as conditions, for queries that must
// not load what the viewer may not see.

export function visibleClusters(viewerId: string | null): Prisma.OpinionClusterWhereInput {
  if (!viewerId) return { visibility: 'Public' };
  return {
    OR: [
      { visibility: 'Public' },
      { ownerUserId: viewerId },
      { visibility: 'Shared', access: { some: { userId: viewerId } } },
    ],
  };
}

export function visibleResponses(viewerId: string | null): Prisma.OpinionResponseWhereInput {
  const published = { published: true, cluster: visibleClusters(viewerId) };
  return viewerId ? { OR: [published, { published: false, userId: viewerId }] } : published;
}
