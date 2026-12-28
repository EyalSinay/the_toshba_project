import { citedSourceIds, splitSnapshot } from '@/domain/content/snapshot';
import { canManageMinorChangeRequest } from '@/domain/minor-change/rules';
import type { EditorMode } from '@/lib/revision-paths';
import type { DomainUser } from '@/domain/types';
import { findPendingRequestByRevision } from '@/db/minor-change-repository';
import { findRevisionById } from '@/db/revision-repository';
import { findSourcesByIds } from '@/db/source-repository';
import { toDomainRevision } from './_load-revision';

export type EditorData = NonNullable<Awaited<ReturnType<typeof loadEditorData>>>;

/**
 * What the revision editor opens with, or null when the viewer may not edit.
 * Only a draft is edited directly: a pending revision is first returned to
 * draft, after a warning that its agreements are lost. In minor-change mode an
 * open request, if there is one, replaces the revision's own text.
 */
export async function loadEditorData(revisionId: string, viewer: DomainUser, mode: EditorMode) {
  const revision = await findRevisionById(revisionId);
  if (!revision) return null;

  const isOwner = revision.createdByUserId === viewer.id;
  const mayEdit =
    mode === 'mcr'
      ? revision.status === 'Pending' &&
        canManageMinorChangeRequest(viewer, toDomainRevision(revision))
      : isOwner && revision.status === 'Draft';
  if (!mayEdit) return null;

  const request = mode === 'mcr' ? await findPendingRequestByRevision(revisionId) : null;
  const content = request?.content ?? revision.content;
  const snapshot = request?.snapshotData ?? revision.snapshot;

  return {
    revision: {
      id: revision.id,
      status: revision.status,
      article: revision.article && { slug: revision.article.slug },
    },
    isAuthor: isOwner,
    title: request?.title ?? revision.title,
    content,
    /** The sources that the text cites. */
    sources: await findSourcesByIds(citedSourceIds(content)),
    /** Entries that are attached to the revision without being in its text. */
    attached: splitSnapshot(snapshot, content).abstract,
    minorChange: request && { id: request.id, message: request.message ?? '' },
  };
}
