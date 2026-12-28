'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ContentNode } from '@/domain/content/document';
import {
  citationNumbersByKey,
  missingSourceNotes,
  splitSnapshot,
  type Snapshot,
  type SourceEntry,
} from '@/domain/content/snapshot';
import { SourceTooltip } from './source-tooltip';

/** Removes an entry both from the text and from the lists. */
export type RemoveEntry = (kind: keyof Snapshot, id: string) => void;

interface ContentSidebarProps {
  content: ContentNode;
  snapshot: Snapshot;
  /** Given in an editor only. */
  onRemove?: RemoveEntry;
}

/** The sources, topics, references and sages of a document. */
export function ContentSidebar({ content, snapshot, onRemove }: ContentSidebarProps) {
  const { body, abstract } = splitSnapshot(snapshot, content);
  const numbers = citationNumbersByKey(content);
  const missing = missingSourceNotes(content);

  const removeFrom = (kind: keyof Snapshot) => onRemove && ((id: string) => onRemove(kind, id));
  const sourceProps = {
    className: 'bg-amber-50 text-amber-900',
    onRemove: removeFrom('sourcesSnapshot'),
  };

  return (
    <div className="space-y-5 empty:hidden">
      <EntryList
        {...sourceProps}
        title="מקורות"
        entries={body.sourcesSnapshot
          .map((source) => ({ number: numbers.get(source.id) ?? 0, source }))
          .sort((a, b) => a.number - b.number)
          .map(({ number, source }) => ({
            id: source.id,
            name: source.label,
            label: <SourceLabel source={source} number={number} />,
          }))}
      />
      <EntryList
        {...sourceProps}
        title="מקורות חסרים"
        onRemove={undefined}
        entries={missing.map(({ number, text }) => ({
          id: String(number),
          name: text,
          label: `[${number}] ${text}`,
        }))}
      />
      <EntryList
        {...sourceProps}
        title="מקורות נוספים"
        entries={abstract.sourcesSnapshot.map((source) => ({
          id: source.id,
          name: source.label,
          label: <SourceLabel source={source} />,
        }))}
      />
      <EntryList
        title="נושאים"
        className="bg-blue-50 text-blue-900"
        onRemove={removeFrom('topicsSnapshot')}
        entries={[
          ...body.topicsSnapshot.map(({ id, text }) => ({ id, name: text })),
          ...abstract.topicsSnapshot.map(({ id, text }) => ({ id, name: text, isAbstract: true })),
        ]}
      />
      <EntryList
        title="הפניות"
        className="bg-indigo-50 text-indigo-900"
        onRemove={removeFrom('referencesSnapshot')}
        entries={[
          ...body.referencesSnapshot.map((entry) => ({ ...entry, isAbstract: false })),
          ...abstract.referencesSnapshot.map((entry) => ({ ...entry, isAbstract: true })),
        ].map(({ articleId, slug, title, isAbstract }) => ({
          id: articleId,
          name: title,
          isAbstract,
          label: (
            <Link
              href={`/articles/${slug}`}
              // Leaving the editor would interrupt the writing.
              target={onRemove ? '_blank' : undefined}
              className="hover:underline"
            >
              {title}
            </Link>
          ),
        }))}
      />
      <EntryList
        title="חכמים"
        className="bg-green-50 text-green-900"
        onRemove={removeFrom('sagesSnapshot')}
        entries={[
          ...body.sagesSnapshot.map(({ id, text }) => ({ id, name: text })),
          ...abstract.sagesSnapshot.map(({ id, text }) => ({ id, name: text, isAbstract: true })),
        ]}
      />
    </div>
  );
}

function SourceLabel({ source, number }: { source: SourceEntry; number?: number }) {
  return (
    <SourceTooltip range={source} focusable>
      {number !== undefined && <span className="font-medium">[{number}] </span>}
      {source.label}
    </SourceTooltip>
  );
}

interface Entry {
  id: string;
  name: string;
  /** What to show, when it's more than the name. */
  label?: ReactNode;
  /** Attached to the document without being mentioned in its text. */
  isAbstract?: boolean;
}

interface EntryListProps {
  title: string;
  className: string;
  entries: Entry[];
  onRemove?: (id: string) => void;
}

function EntryList({ title, className, entries, onRemove }: EntryListProps) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1.5 text-sm font-medium text-gray-700">{title}</h2>
      <ul className="space-y-1">
        {entries.map(({ id, name, label, isAbstract }) => (
          <li
            key={id}
            className={`flex items-start justify-between gap-2 rounded px-2 py-1 text-sm ${className}`}
          >
            <span className="min-w-0 break-words">
              {label ?? name}
              {isAbstract && <span className="text-xs text-gray-600"> [רקע]</span>}
            </span>
            {onRemove && (
              <button
                type="button"
                className="shrink-0 px-1 text-gray-600 hover:text-red-700"
                aria-label={`הסרת ${name}`}
                onClick={() => onRemove(id)}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
