import { describe, expect, it } from 'vitest';
import { EMPTY_SNAPSHOT } from '../content/snapshot';
import { exportPath, wikiLink } from '../export/file-path';
import {
  articleFile,
  clusterFile,
  printListFile,
  revisionFile,
  sourceBookFile,
  topicFile,
  type RevisionForExport,
} from '../export/files';
import type { MarkdownOptions } from '../export/markdown';

const DATE = new Date('2026-12-28T10:00:00.000Z');
const OPTIONS: MarkdownOptions = {
  links: {
    topicPaths: new Map([['t1', 'topics/שבת.md']]),
    sagePaths: new Map(),
    articlePaths: new Map([['a1', 'articles/shabbat.md']]),
  },
  citationLabels: new Map(),
  imageStatuses: {},
  isAuthor: false,
  siteUrl: 'https://example.com',
};
const revision: RevisionForExport = {
  id: 'r1',
  articleId: 'a1',
  title: 'שבת: "הלכות"',
  content: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'א' }] }],
  },
  status: 'Approved',
  createdBy: { id: 'u1', name: 'דנה' },
  createdAt: DATE,
  updatedAt: DATE,
  agreementCount: 2,
  snapshot: {
    ...EMPTY_SNAPSHOT,
    topicsSnapshot: [
      { id: 't1', text: 'שבת' },
      { id: 'gone', text: 'נמחק' },
    ],
  },
};

describe('file names', () => {
  const topic = (text: string) => exportPath.topic({ id: 'clx0abc123', text });

  it('are the text itself when it can be a name', () => {
    expect(topic('רש״י על שבת')).toBe('topics/רש״י על שבת.md');
  });

  it('are changed, and marked with the id, when it cannot', () => {
    expect(topic('א/ב: "ג"?')).toBe('topics/א-ב- -ג--abc123.md');
    expect(topic('../../etc')).toBe('topics/-..-etc-abc123.md');
    expect(topic('Con')).toBe('topics/-con-abc123.md');
    expect(topic('א'.repeat(300))).toBe(`topics/${'א'.repeat(80)}-abc123.md`);
  });

  it('separate drafts from what everybody sees', () => {
    expect(exportPath.revision({ id: 'r', status: 'Draft' })).toBe('drafts/r.md');
    expect(exportPath.revision({ id: 'r', status: 'Obsolete' })).toBe('revisions/r.md');
  });

  it('are linked without the extension', () => {
    expect(wikiLink('topics/שבת.md')).toBe('[[topics/שבת]]');
  });
});

describe('files', () => {
  it('hold the details of an article and its current text', () => {
    const { path, markdown } = articleFile(
      {
        id: 'a1',
        title: 'שבת',
        slug: 'shabbat',
        createdAt: DATE,
        updatedAt: DATE,
        currentRevision: revision,
      },
      OPTIONS,
    );
    expect(path).toBe('articles/shabbat.md');
    expect(markdown).toBe(
      [
        '---',
        'type: "article"',
        'id: "a1"',
        'title: "שבת"',
        'slug: "shabbat"',
        'revisionId: "r1"',
        'author: "דנה"',
        'authorId: "u1"',
        'agreements: 2',
        'createdAt: "2026-12-28T10:00:00.000Z"',
        'updatedAt: "2026-12-28T10:00:00.000Z"',
        'topics: ["[[topics/שבת]]", "נמחק"]',
        'sages: []',
        'references: []',
        'sources: []',
        '---',
        '',
        'א ^b1',
        '',
      ].join('\n'),
    );
  });

  it('leave out the article of a revision that has none yet', () => {
    const { markdown } = revisionFile({ ...revision, articleId: null }, OPTIONS);
    expect(markdown).not.toContain('article:');
    expect(markdown).toContain('title: "שבת: \\"הלכות\\""');
  });

  it('list what belongs to a cluster, a print list, a topic and a book', () => {
    const cluster = clusterFile({
      id: 'c1',
      title: 'שלי',
      introduction: 'א\n\nב',
      visibility: 'Public',
      owner: { id: 'u1', name: 'דנה' },
      createdAt: DATE,
    });
    expect(cluster.markdown).toMatch(/---\n\nא\n\nב\n$/);

    const settings = { articleIds: ['a1', 'gone'] };
    const list = printListFile({ id: 'p1', settings, createdAt: DATE }, OPTIONS.links);
    expect(list.markdown).toMatch(/---\n\n- \[\[articles\/shabbat\]\]\n$/);

    expect(topicFile({ id: 't1', text: 'שבת' })).toEqual({
      path: 'topics/שבת.md',
      markdown: '---\ntype: "topic"\nid: "t1"\ntitle: "שבת"\n---\n',
    });

    const source = { id: 'sefaria:Genesis.1.1', label: 'בראשית א׳:א׳', path: 'Genesis.1.1' };
    const book = sourceBookFile([{ ...source, book: 'בראשית', bookIndex: 0, sourceIndex: 0 }]);
    expect(book.path).toBe('sources/בראשית.md');
    expect(book.markdown).toMatch(/---\n\n- בראשית א׳:א׳ \(sefaria:Genesis\.1\.1\)\n$/);
  });
});
