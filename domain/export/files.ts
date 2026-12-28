import type { Snapshot } from '../content/snapshot';
import type { ContentNode } from '../content/document';
import type { PrintListSettings } from '../print-list/settings';
import type { Source } from '../source/catalog';
import type { ClusterVisibility, RevisionStatus } from '../types';
import { exportPath, wikiLink } from './file-path';
import { frontmatter } from './frontmatter';
import { escapeText, type DocumentLinks } from './inline';
import { toMarkdown, type MarkdownOptions } from './markdown';

export interface ExportFile {
  path: string;
  markdown: string;
}

interface Named {
  id: string;
  name: string;
}

/** Links to the entries that still exist, and the text of the others. */
function linkAll<T>(
  entries: T[],
  paths: ReadonlyMap<string, string>,
  read: (entry: T) => { id: string; text: string },
): string[] {
  return entries.map((entry) => {
    const { id, text } = read(entry);
    const path = paths.get(id);
    return path ? wikiLink(path) : text;
  });
}

/** What a text mentions, including what is attached to it without a mention. */
function snapshotFields(snapshot: Snapshot, links: DocumentLinks) {
  return {
    topics: linkAll(snapshot.topicsSnapshot, links.topicPaths, (entry) => entry),
    sages: linkAll(snapshot.sagesSnapshot, links.sagePaths, (entry) => entry),
    references: linkAll(snapshot.referencesSnapshot, links.articlePaths, (entry) => ({
      id: entry.articleId,
      text: entry.title,
    })),
    sources: snapshot.sourcesSnapshot.map(({ label }) => label),
  };
}

const articleLink = (id: string | null, links: DocumentLinks) => {
  const path = id === null ? undefined : links.articlePaths.get(id);
  return path && wikiLink(path);
};

export interface RevisionForExport {
  id: string;
  articleId: string | null;
  title: string;
  content: ContentNode;
  status: RevisionStatus;
  createdBy: Named;
  createdAt: Date;
  updatedAt: Date;
  agreementCount: number;
  snapshot: Snapshot;
}

export interface ArticleForExport {
  id: string;
  title: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  currentRevision: RevisionForExport;
}

export function articleFile(article: ArticleForExport, options: MarkdownOptions): ExportFile {
  const revision = article.currentRevision;
  const fields = frontmatter({
    type: 'article',
    id: article.id,
    title: article.title,
    slug: article.slug,
    revisionId: revision.id,
    author: revision.createdBy.name,
    authorId: revision.createdBy.id,
    agreements: revision.agreementCount,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    ...snapshotFields(revision.snapshot, options.links),
  });
  return {
    path: exportPath.article(article),
    markdown: `${fields}\n${toMarkdown(revision.content, options)}`,
  };
}

export function revisionFile(revision: RevisionForExport, options: MarkdownOptions): ExportFile {
  const fields = frontmatter({
    type: 'revision',
    id: revision.id,
    title: revision.title,
    status: revision.status,
    article: articleLink(revision.articleId, options.links),
    author: revision.createdBy.name,
    authorId: revision.createdBy.id,
    agreements: revision.agreementCount,
    createdAt: revision.createdAt,
    updatedAt: revision.updatedAt,
    ...snapshotFields(revision.snapshot, options.links),
  });
  return {
    path: exportPath.revision(revision),
    markdown: `${fields}\n${toMarkdown(revision.content, options)}`,
  };
}

export interface OpinionForExport {
  id: string;
  articleId: string;
  /** The article's current revision when the opinion was last saved. */
  savedAtRevisionId: string;
  cluster: { id: string; title: string };
  user: Named;
  published: boolean;
  content: ContentNode;
  createdAt: Date;
  updatedAt: Date;
  agreementCount: number;
  snapshot: Snapshot;
}

export function opinionFile(opinion: OpinionForExport, options: MarkdownOptions): ExportFile {
  const fields = frontmatter({
    type: 'opinion',
    id: opinion.id,
    article: articleLink(opinion.articleId, options.links),
    writtenOnRevision: opinion.savedAtRevisionId,
    cluster: wikiLink(exportPath.cluster(opinion.cluster.id), opinion.cluster.title),
    author: opinion.user.name,
    authorId: opinion.user.id,
    published: opinion.published,
    agreements: opinion.agreementCount,
    createdAt: opinion.createdAt,
    updatedAt: opinion.updatedAt,
    ...snapshotFields(opinion.snapshot, options.links),
  });
  return {
    path: exportPath.opinion(opinion.id),
    markdown: `${fields}\n${toMarkdown(opinion.content, options)}`,
  };
}

export interface ClusterForExport {
  id: string;
  title: string;
  introduction: string | null;
  visibility: ClusterVisibility;
  owner: Named;
  createdAt: Date;
}

export function clusterFile(cluster: ClusterForExport): ExportFile {
  const fields = frontmatter({
    type: 'cluster',
    id: cluster.id,
    title: cluster.title,
    visibility: cluster.visibility,
    owner: cluster.owner.name,
    ownerId: cluster.owner.id,
    createdAt: cluster.createdAt,
  });
  const paragraphs = (cluster.introduction ?? '').split(/\n+/).map(escapeText).filter(Boolean);
  return {
    path: exportPath.cluster(cluster.id),
    markdown: [fields, ...paragraphs.map((text) => `${text}\n`)].join('\n'),
  };
}

interface TagForExport {
  id: string;
  text: string;
}

export function topicFile(topic: TagForExport): ExportFile {
  return {
    path: exportPath.topic(topic),
    markdown: frontmatter({ type: 'topic', id: topic.id, title: topic.text }),
  };
}

export function sageFile(sage: TagForExport): ExportFile {
  return {
    path: exportPath.sage(sage),
    markdown: frontmatter({ type: 'sage', id: sage.id, title: sage.text }),
  };
}

export interface PrintListForExport {
  id: string;
  settings: PrintListSettings;
  createdAt: Date;
}

export function printListFile(list: PrintListForExport, links: DocumentLinks): ExportFile {
  const { articleIds = [], includeClusters = false, ordering = 'custom' } = list.settings;
  const fields = frontmatter({
    type: 'print-list',
    id: list.id,
    includeClusters,
    ordering,
    createdAt: list.createdAt,
  });
  const lines = articleIds.flatMap((id) => {
    const link = articleLink(id, links);
    return link ? [`- ${link}\n`] : [];
  });
  return {
    path: exportPath.printList(list.id),
    markdown: lines.length > 0 ? `${fields}\n${lines.join('')}` : fields,
  };
}

/** One file for a whole book. Its sources must come in their order. */
export function sourceBookFile(sources: [Source, ...Source[]]): ExportFile {
  const [{ book, bookIndex }] = sources;
  const fields = frontmatter({ type: 'source-book', title: book, sources: sources.length });
  const lines = sources.map(({ id, label }) => `- ${escapeText(label)} (${id})\n`);
  return {
    path: exportPath.sourceBook({ book, bookIndex }),
    markdown: `${fields}\n${lines.join('')}`,
  };
}
