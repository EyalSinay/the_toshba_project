import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput } from '@/domain/content/snapshot';
import type { Prisma } from './generated/prisma/client';
import { fromJson, toJson } from './json';
import { db } from './prisma';
import type { MinorChangeRequestStatus } from '@/db/generated/prisma/enums';

export interface DbMinorChangeRequest {
  id: string;
  revisionId: string;
  requestingUserId: string;
  message: string | null;
  title: string | null;
  content: ContentNode | null;
  snapshotData: SnapshotInput | null;
  status: MinorChangeRequestStatus;
  reviewedByUserId: string | null;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  requestedBy: { id: string; name: string };
  reviewedBy: { id: string; name: string } | null;
}

const REQUEST_SELECT = {
  id: true,
  revisionId: true,
  requestingUserId: true,
  message: true,
  title: true,
  content: true,
  snapshotData: true,
  status: true,
  reviewedByUserId: true,
  reviewNote: true,
  createdAt: true,
  updatedAt: true,
  requestedBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
} as const;

type RequestRow = Prisma.MinorChangeRequestGetPayload<{ select: typeof REQUEST_SELECT }>;

function toDbRequest(row: RequestRow): DbMinorChangeRequest {
  return {
    ...row,
    content: fromJson<ContentNode | null>(row.content),
    snapshotData: fromJson<SnapshotInput | null>(row.snapshotData),
  };
}

export async function createMinorChangeRequest(data: {
  revisionId: string;
  requestingUserId: string;
  message?: string;
  title?: string;
  content?: ContentNode;
  snapshotData?: SnapshotInput;
}): Promise<DbMinorChangeRequest> {
  return toDbRequest(
    await db().minorChangeRequest.create({
      data: {
        revisionId: data.revisionId,
        requestingUserId: data.requestingUserId,
        message: data.message ?? null,
        title: data.title ?? null,
        content: data.content !== undefined ? toJson(data.content) : undefined,
        snapshotData: data.snapshotData !== undefined ? toJson(data.snapshotData) : undefined,
      },
      select: REQUEST_SELECT,
    }),
  );
}

export async function findMinorChangeRequestById(id: string): Promise<DbMinorChangeRequest | null> {
  const row = await db().minorChangeRequest.findUnique({
    where: { id },
    select: REQUEST_SELECT,
  });
  return row && toDbRequest(row);
}

export async function findApprovedRequestByRevision(
  revisionId: string,
): Promise<DbMinorChangeRequest | null> {
  const row = await db().minorChangeRequest.findFirst({
    where: { revisionId, status: 'Approved' },
    select: REQUEST_SELECT,
  });
  return row && toDbRequest(row);
}

export async function findPendingRequestByRevision(
  revisionId: string,
): Promise<DbMinorChangeRequest | null> {
  const row = await db().minorChangeRequest.findFirst({
    where: { revisionId, status: 'Pending' },
    select: REQUEST_SELECT,
  });
  return row && toDbRequest(row);
}

export async function listPendingMinorChangeRequests(): Promise<DbMinorChangeRequest[]> {
  const rows = await db().minorChangeRequest.findMany({
    where: { status: 'Pending' },
    select: REQUEST_SELECT,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toDbRequest);
}

export async function listMinorChangeRequestsByRevision(
  revisionId: string,
): Promise<DbMinorChangeRequest[]> {
  const rows = await db().minorChangeRequest.findMany({
    where: { revisionId },
    select: REQUEST_SELECT,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toDbRequest);
}

export async function updateMinorChangeRequestStatus(
  id: string,
  status: MinorChangeRequestStatus,
  reviewedByUserId?: string,
  reviewNote?: string,
): Promise<DbMinorChangeRequest> {
  return toDbRequest(
    await db().minorChangeRequest.update({
      where: { id },
      data: {
        status,
        ...(reviewedByUserId !== undefined ? { reviewedByUserId } : {}),
        ...(reviewNote !== undefined ? { reviewNote } : {}),
      },
      select: REQUEST_SELECT,
    }),
  );
}

/** Rejects the open requests of these revisions, if there are any. */
export async function rejectPendingRequestsOfRevisions(revisionIds: string[]): Promise<void> {
  await db().minorChangeRequest.updateMany({
    where: { revisionId: { in: revisionIds }, status: 'Pending' },
    data: { status: 'Rejected' },
  });
}

export async function updateMinorChangeRequestContent(
  id: string,
  data: {
    title?: string;
    content?: ContentNode;
    snapshotData?: SnapshotInput;
    message?: string;
  },
): Promise<DbMinorChangeRequest> {
  return toDbRequest(
    await db().minorChangeRequest.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: toJson(data.content) } : {}),
        ...(data.snapshotData !== undefined ? { snapshotData: toJson(data.snapshotData) } : {}),
        ...(data.message !== undefined ? { message: data.message } : {}),
      },
      select: REQUEST_SELECT,
    }),
  );
}

export async function deleteMinorChangeRequest(id: string): Promise<void> {
  await db().minorChangeRequest.delete({ where: { id } });
}

export async function countPendingMinorChangeRequests(): Promise<number> {
  return db().minorChangeRequest.count({ where: { status: 'Pending' } });
}
