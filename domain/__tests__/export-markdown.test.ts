import { describe, expect, it } from 'vitest';
import type { ContentNode } from '../content/document';
import { numberBlocks, withBlockNumbers } from '../export/blocks';
import { toMarkdown, type MarkdownOptions } from '../export/markdown';

const OPTIONS: MarkdownOptions = {
  links: {
    topicPaths: new Map([['t1', 'topics/שבת.md']]),
    sagePaths: new Map([['s1', 'sages/רש״י.md']]),
    articlePaths: new Map([['a1', 'articles/shabbat.md']]),
  },
  citationLabels: new Map([['v1:0-v3:5', 'בראשית א׳:א׳-ג׳']]),
  imageStatuses: {},
  isAuthor: false,
  siteUrl: 'https://example.com',
};

const text = (value: string, ...marks: string[]): ContentNode => ({
  type: 'text',
  text: value,
  marks: marks.map((type) => ({ type })),
});
const node = (type: string, ...content: ContentNode[]): ContentNode => ({ type, content });
const p = (...content: Array<ContentNode | string>) =>
  node('paragraph', ...content.map((item) => (typeof item === 'string' ? text(item) : item)));
const cite: ContentNode = {
  type: 'sourceCitation',
  attrs: {
    bookIndex: 0,
    startSourceId: 'v1',
    startSourceIndex: 0,
    startWordIndex: 0,
    endSourceId: 'v3',
    endSourceIndex: 2,
    endWordIndex: 5,
  },
};
const missing: ContentNode = { type: 'sourceCitation', attrs: { missingText: 'כתב יד' } };
const image: ContentNode = {
  type: 'uploadedImage',
  attrs: { imageId: 'i1', src: '/uploads/images/a.png' },
};

const convert = (content: ContentNode[], options: Partial<MarkdownOptions> = {}) =>
  toMarkdown(node('doc', ...content), { ...OPTIONS, ...options });
/** The Markdown of a single paragraph, without its block number. */
const line = (...content: Array<ContentNode | string>) =>
  convert([p(...content)]).replace(/ \^b1\n$/, '');

describe('blocks', () => {
  it('are numbered in reading order, without the empty ones', () => {
    const heading: ContentNode = { ...node('heading', text('כותרת')), attrs: { level: 2 } };
    const list = node('bulletList', node('listItem', p('א')), node('listItem', p('ב')));
    expect(convert([heading, p(), list, node('blockquote', p('ג'), p('ד'))])).toBe(
      '## כותרת ^b1\n\n- א ^b2\n- ב ^b3\n\n> ג ^b4\n>\n> ד ^b5\n',
    );
  });

  it('keep their numbers when a reader may not see one of them', () => {
    const numbers = [...numberBlocks(node('doc', p('א'), image, p('ב'))).values()];
    expect(numbers).toEqual([1, 2, 3]);
    expect(convert([p('א'), image, p('ב')])).toBe('א ^b1\n\nב ^b3\n');
  });

  it('hold the same numbers in the document itself', () => {
    const numbered = withBlockNumbers(node('doc', p('א'), p(), node('blockquote', p('ב'))));
    expect(numbered.content?.map(({ block }) => block)).toEqual([1, undefined, undefined]);
    expect(numbered.content?.[2].content?.[0].block).toBe(2);
  });

  it('nest lists, and count from where the list starts', () => {
    const inner = node('bulletList', node('listItem', p('פנימי')));
    const list: ContentNode = { ...node('orderedList', node('listItem', p('א'), inner)) };
    expect(convert([{ ...list, attrs: { start: 3 } }])).toBe('3. א ^b1\n\n   - פנימי ^b2\n');
  });

  it('write nothing for a document that was never written', () => {
    expect(toMarkdown({}, OPTIONS)).toBe('');
  });
});

describe('text', () => {
  it('keeps spaces out of the format, and shares it between neighbours', () => {
    expect(line('א', text(' ב ', 'bold'), 'ג')).toBe('א **ב** ג');
    expect(line(text('א ', 'bold'), text('ב', 'italic', 'bold'), text(' ג', 'bold'))).toBe(
      '**א *ב* ג**',
    );
    expect(line(text('א', 'bold'), text(' ב', 'italic'))).toBe('**א** *ב*');
  });

  it('is not read as formatting', () => {
    expect(line('a*b_c <b> [[x]] [^1] ^b7')).toBe('a\\*b\\_c \\<b> \\[[x]] \\[^1] \\^b7');
    expect(line('# א')).toBe('\\# א');
    expect(line('1. א')).toBe('1\\. א');
    expect(line('[א] "ב"')).toBe('[א] "ב"');
  });

  it('links only to web and mail addresses', () => {
    const link = (href: string): ContentNode => ({
      ...text('כאן'),
      marks: [{ type: 'link', attrs: { href } }],
    });
    expect(line(link('https://example.com/a b'))).toBe('[כאן](<https://example.com/a%20b>)');
    expect(line(link('javascript:alert(1)'))).toBe('כאן');
  });

  it('survives marks and texts of a wrong shape', () => {
    const broken = { type: 'text', text: 5, marks: [null] } as unknown as ContentNode;
    expect(line('א', broken)).toBe('א');
  });
});

describe('mentions and citations', () => {
  it('link to the files of what still exists', () => {
    const topic = (topicId: string): ContentNode => ({
      type: 'topicMark',
      attrs: { topicId, topicText: 'השבת' },
    });
    expect(line(topic('t1'), ' ', topic('gone'))).toBe('[[topics/שבת|השבת]] השבת');
    const article = { articleId: 'a1', articleTitle: 'מאמר | [אחר]' };
    expect(line({ type: 'referenceMark', attrs: article })).toBe('[[articles/shabbat|מאמר אחר]]');
  });

  it('become notes, one for each range and for each missing source', () => {
    expect(convert([p('א', cite, missing), p('ב', cite)])).toBe(
      'א[^1][^2] ^b1\n\nב[^1] ^b2\n\n' +
        '[^1]: בראשית א׳:א׳-ג׳ (v1:0-v3:5)\n[^2]: מקור חסר: כתב יד\n',
    );
    expect(convert([p(cite, ': א')])).toMatch(/^\[\^1\]\\: א/);
  });
});

describe('images', () => {
  const show = (options: Partial<MarkdownOptions>) => convert([image], options);
  const url = '![תמונה](https://example.com/uploads/images/a.png) ^b1\n';

  it('are shown to others only when approved', () => {
    expect(show({ imageStatuses: { i1: 'Approved' } })).toBe(url);
    expect(show({ imageStatuses: { i1: 'PendingApproval' } })).toContain('ממתינה לאישור');
    expect(show({ imageStatuses: { i1: 'PendingApproval' } })).not.toContain('a.png');
    expect(show({ imageStatuses: { i1: 'Rejected' } })).toBe('');
    expect(show({})).toBe('');
  });

  it('are always shown to the author', () => {
    expect(show({ imageStatuses: { i1: 'Rejected' }, isAuthor: true })).toBe(url);
  });
});

describe('tables', () => {
  const th = (value: string) => node('tableHeader', p(value));
  const td = (...content: ContentNode[]) => node('tableCell', ...content);

  it('are one block, with a line for each row', () => {
    const table = node(
      'table',
      node('tableRow', th('א'), th('ב')),
      node('tableRow', td(p('1|2')), td(p('ג'), p('ד'))),
    );
    expect(convert([table, p('סוף')])).toBe(
      '| א | ב |\n| --- | --- |\n| 1\\|2 | ג<br>ד |\n\n^b1\n\nסוף ^b2\n',
    );
  });

  it('get an empty header when they have none', () => {
    expect(convert([node('table', node('tableRow', td(p('א'))))])).toBe(
      '|  |\n| --- |\n| א |\n\n^b1\n',
    );
  });

  it('are HTML when cells are merged or hold more than text', () => {
    const wide: ContentNode = { ...td(p('א')), attrs: { colspan: 2, rowspan: 1 } };
    const list = td(node('bulletList', node('listItem', p('ב'))));
    const markdown = convert([
      node('table', node('tableRow', wide), node('tableRow', list, td(p('ג')))),
    ]);
    expect(markdown).toContain('<td colspan="2">\n\nא\n\n</td>');
    expect(markdown).toContain('<td>\n\n- ב\n\n</td>');
    expect(markdown).toMatch(/<\/table>\n\n\^b1\n$/);
  });
});
