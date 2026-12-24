'use client';

import type { Editor } from '@tiptap/core';
import {
  removeRangeCitationByKey,
  type CitationRange,
} from '@/ui/extensions/source-citation';
import type { SourceSnapshotItem } from '@/ui/hooks/use-editor-state';
import { SourceTooltip } from './source-tooltip';

export interface SidebarBodySource {
  /** Composite range key. */
  id: string;
  label: string;
  number?: number;
  /** Full citation range — passed to the tooltip for the multi-source text fetch + highlight. */
  range: CitationRange;
}

interface SourcesSidebarProps {
  editor?: Editor | null;
  bodySources: SidebarBodySource[];
  abstractSources: SourceSnapshotItem[];
  /** Called with the composite range key. */
  onDeleteAbstract?: (id: string) => void;
  readOnly?: boolean;
}

function snapshotItemToRange(s: SourceSnapshotItem): CitationRange {
  return {
    bookIndex: s.bookIndex,
    startSourceId: s.startSourceId,
    startSourceIndex: s.startSourceIndex,
    startWordIndex: s.startWordIndex,
    endSourceId: s.endSourceId,
    endSourceIndex: s.endSourceIndex,
    endWordIndex: s.endWordIndex,
  };
}

export function SourcesSidebar({
  editor,
  bodySources,
  abstractSources,
  onDeleteAbstract,
  readOnly = false,
}: SourcesSidebarProps) {
  const dedupedAbstract = abstractSources.filter(
    (s) => !bodySources.find((b) => b.id === s.id),
  );

  if (bodySources.length === 0 && dedupedAbstract.length === 0) return null;

  function handleBodyDelete(rangeKey: string) {
    if (editor) removeRangeCitationByKey(editor, rangeKey);
    onDeleteAbstract?.(rangeKey);
  }

  function handleAbstractDelete(rangeKey: string) {
    onDeleteAbstract?.(rangeKey);
  }

  return (
    <div className="space-y-4" dir="rtl">
      {bodySources.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium text-gray-500">מקורות</p>
          <div className="space-y-1">
            {bodySources.map((source) => {
              const labelEl = (
                <span className="text-xs text-amber-800">
                  {source.number !== undefined && (
                    <span className="ml-1 font-medium text-amber-700">[{source.number}]</span>
                  )}
                  {source.label}
                </span>
              );
              return (
                <div
                  key={source.id}
                  className="flex items-center justify-between gap-1 rounded bg-amber-50 px-2 py-0.5"
                >
                  <SourceTooltip range={source.range}>{labelEl}</SourceTooltip>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => handleBodyDelete(source.id)}
                      className="text-amber-400 hover:text-red-500 text-xs"
                      title="הסר מקור"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {dedupedAbstract.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium text-gray-500">מקורות נוספים</p>
          <div className="space-y-1">
            {dedupedAbstract.map((source) => {
              const labelEl = (
                <span className="text-xs text-amber-800">{source.label}</span>
              );
              return (
                <div
                  key={source.id}
                  className="flex items-center justify-between gap-1 rounded bg-amber-50 px-2 py-0.5"
                >
                  <SourceTooltip range={snapshotItemToRange(source)}>{labelEl}</SourceTooltip>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => handleAbstractDelete(source.id)}
                      className="text-amber-400 hover:text-red-500 text-xs"
                      title="הסר מקור"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
