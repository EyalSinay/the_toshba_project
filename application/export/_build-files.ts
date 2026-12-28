import { listImageRecords } from '@/db/image-repository';
import { listArticleSlugs, listSagesByIds, listTopicsByIds } from '@/db/export-item-repository';
import { findSourcesByIds } from '@/db/source-repository';
import { collectImageUsages, type ContentNode } from '@/domain/content/document';
import { imageStatusesOf } from '@/domain/content/image-status';
import { citedSourceIds, snapshotOfContent, type Snapshot } from '@/domain/content/snapshot';
import { exportPath } from '@/domain/export/file-path';
import * as files from '@/domain/export/files';
import type { ExportItemRef } from '@/domain/export/item-type';
import type { MarkdownOptions } from '@/domain/export/markdown';
import type { Source } from '@/domain/source/catalog';

export interface ExportItems {
  articles: files.ArticleForExport[];
  revisions: files.RevisionForExport[];
  opinions: Array<Omit<files.OpinionForExport, 'snapshot'>>;
  clusters: files.ClusterForExport[];
  topics: Array<{ id: string; text: string }>;
  sages: Array<{ id: string; text: string }>;
  printLists: files.PrintListForExport[];
  /** Ordered by book. */
  sources: Source[];
}

export const NO_ITEMS: ExportItems = {
  articles: [],
  revisions: [],
  opinions: [],
  clusters: [],
  topics: [],
  sages: [],
  printLists: [],
  sources: [],
};

export interface BuildContext {
  viewerId: string | null;
  siteUrl: string;
}

export type ExportItemFile = ExportItemRef & files.ExportFile;

const NO_SOURCES: ReadonlyMap<string, Source> = new Map();

/** Looks up at once whatever all the items point at, however many they are. */
async function loadLookups(items: ExportItems) {
  const revisions = [...items.articles.map((a) => a.currentRevision), ...items.revisions];
  const contents: ContentNode[] = [...revisions, ...items.opinions].map(({ content }) => content);
  const mentioned: Snapshot[] = [
    ...revisions.map(({ snapshot }) => snapshot),
    ...contents.map((content) => snapshotOfContent(content, NO_SOURCES)),
  ];
  const ids = (read: (snapshot: Snapshot) => string[]) => [...new Set(mentioned.flatMap(read))];
  const articleIds = [
    ...ids((snapshot) => snapshot.referencesSnapshot.map(({ articleId }) => articleId)),
    ...revisions.flatMap(({ articleId }) => articleId ?? []),
    ...items.opinions.map(({ articleId }) => articleId),
    ...items.printLists.flatMap(({ settings }) => settings.articleIds ?? []),
  ];
  const imageIds = contents.flatMap((content) =>
    collectImageUsages(content).map(({ imageId }) => imageId),
  );
  const sourceIds = items.opinions.flatMap(({ content }) => citedSourceIds(content));

  const [topics, sages, articles, images, sources] = await Promise.all([
    unlessEmpty(
      ids((snapshot) => snapshot.topicsSnapshot.map(({ id }) => id)),
      listTopicsByIds,
    ),
    unlessEmpty(
      ids((snapshot) => snapshot.sagesSnapshot.map(({ id }) => id)),
      listSagesByIds,
    ),
    unlessEmpty([...new Set(articleIds)], listArticleSlugs),
    unlessEmpty([...new Set(imageIds)], listImageRecords),
    unlessEmpty([...new Set(sourceIds)], findSourcesByIds),
  ]);
  return {
    links: {
      topicPaths: new Map(topics.map((topic) => [topic.id, exportPath.topic(topic)])),
      sagePaths: new Map(sages.map((sage) => [sage.id, exportPath.sage(sage)])),
      articlePaths: new Map(articles.map((article) => [article.id, exportPath.article(article)])),
    },
    imageById: new Map(images.map((image) => [image.id, image])),
    sourceById: new Map(sources.map((source) => [source.id, source])),
  };
}

export async function unlessEmpty<T>(
  ids: string[],
  load: (ids: string[]) => Promise<T[]>,
): Promise<T[]> {
  return ids.length > 0 ? load(ids) : [];
}

function groupByBook(sources: Source[]): Array<[Source, ...Source[]]> {
  const books = new Map<string, [Source, ...Source[]]>();
  for (const source of sources) {
    const book = books.get(source.book);
    if (book) book.push(source);
    else books.set(source.book, [source]);
  }
  return [...books.values()];
}

export async function buildFiles(
  items: ExportItems,
  { viewerId, siteUrl }: BuildContext,
): Promise<ExportItemFile[]> {
  const { links, imageById, sourceById } = await loadLookups(items);
  const optionsFor = (content: ContentNode, snapshot: Snapshot, authorId: string) =>
    ({
      links,
      citationLabels: new Map(snapshot.sourcesSnapshot.map(({ id, label }) => [id, label])),
      imageStatuses: imageStatusesOf(content, imageById),
      isAuthor: authorId === viewerId,
      siteUrl,
    }) satisfies MarkdownOptions;
  const revisionOptions = ({ content, snapshot, createdBy }: files.RevisionForExport) =>
    optionsFor(content, snapshot, createdBy.id);

  return [
    ...items.articles.map((article) => ({
      type: 'article' as const,
      id: article.id,
      ...files.articleFile(article, revisionOptions(article.currentRevision)),
    })),
    ...items.revisions.map((revision) => ({
      type: 'revision' as const,
      id: revision.id,
      ...files.revisionFile(revision, revisionOptions(revision)),
    })),
    ...items.opinions.map((opinion) => {
      // An opinion has no stored snapshot: it is worked out from its text.
      const snapshot = snapshotOfContent(opinion.content, sourceById);
      const options = optionsFor(opinion.content, snapshot, opinion.user.id);
      return {
        type: 'opinion' as const,
        id: opinion.id,
        ...files.opinionFile({ ...opinion, snapshot }, options),
      };
    }),
    ...items.clusters.map((cluster) => ({
      type: 'cluster' as const,
      id: cluster.id,
      ...files.clusterFile(cluster),
    })),
    ...items.topics.map((topic) => ({
      type: 'topic' as const,
      id: topic.id,
      ...files.topicFile(topic),
    })),
    ...items.sages.map((sage) => ({
      type: 'sage' as const,
      id: sage.id,
      ...files.sageFile(sage),
    })),
    ...items.printLists.map((list) => ({
      type: 'print-list' as const,
      id: list.id,
      ...files.printListFile(list, links),
    })),
    ...groupByBook(items.sources).map((sources) => ({
      type: 'source-book' as const,
      id: sources[0].book,
      ...files.sourceBookFile(sources),
    })),
  ];
}
