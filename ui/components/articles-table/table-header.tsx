'use client';

import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { ArticlesViewConfig, SortCol } from '@/domain/articles-list/view-config';
import { useDismiss } from '@/ui/hooks/use-dismiss';
import { SourcesFilter } from './sources-filter';
import { TagsFilter } from './tags-filter';

interface ArticlesTableHeaderProps {
  config: ArticlesViewConfig;
  onChange: (config: ArticlesViewConfig) => void;
}

export function ArticlesTableHeader({ config, onChange }: ArticlesTableHeaderProps) {
  const { sort, filters } = config;

  function changeFilters(changes: Partial<ArticlesViewConfig['filters']>) {
    onChange({ ...config, filters: { ...filters, ...changes } });
  }

  const column = (col: SortCol, firstDir: 'asc' | 'desc') => ({
    dir: sort.col === col ? sort.dir : null,
    onSort: () => {
      const reversed = sort.dir === 'asc' ? 'desc' : 'asc';
      onChange({ ...config, sort: { col, dir: sort.col === col ? reversed : firstDir } });
    },
  });

  return (
    <thead>
      <tr>
        <Column label="כותרת" {...column('title', 'asc')} />
        <Column
          label="מקורות"
          hint="מיון לפי הספר והמקור הראשון"
          {...column('sources', 'asc')}
          filterCount={filters.books.length + filters.sources.length}
          filter={
            <SourcesFilter
              books={filters.books}
              sources={filters.sources}
              onChange={changeFilters}
            />
          }
        />
        <Column
          label="נושאים"
          hint="מיון לפי מספר הנושאים"
          {...column('topics', 'desc')}
          filterCount={filters.topics.length}
          filter={
            <TagsFilter
              kind="topics"
              selected={filters.topics}
              onChange={(topics) => changeFilters({ topics })}
            />
          }
        />
        <Column
          label="חכמים"
          hint="מיון לפי מספר החכמים"
          {...column('sages', 'desc')}
          filterCount={filters.sages.length}
          filter={
            <TagsFilter
              kind="sages"
              selected={filters.sages}
              onChange={(sages) => changeFilters({ sages })}
            />
          }
        />
        <Column label="עדכון אחרון" {...column('updatedAt', 'desc')} />
      </tr>
    </thead>
  );
}

const SORT_ICONS = { asc: ChevronUp, desc: ChevronDown };

interface ColumnProps {
  label: string;
  hint?: string;
  /** Null while the table is sorted by another column. */
  dir: 'asc' | 'desc' | null;
  onSort: () => void;
  filter?: ReactNode;
  filterCount?: number;
}

function Column({ label, hint, dir, onSort, filter, filterCount = 0 }: ColumnProps) {
  const SortIcon = dir ? SORT_ICONS[dir] : ChevronsUpDown;
  return (
    <th scope="col" aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <button
          type="button"
          className="inline-flex items-center gap-1 hover:text-gray-900"
          title={hint}
          onClick={onSort}
        >
          {label}
          <SortIcon className={`size-3.5 ${dir ? '' : 'text-gray-400'}`} />
        </button>
        {filter && (
          <FilterPopover label={label} count={filterCount}>
            {filter}
          </FilterPopover>
        )}
      </div>
    </th>
  );
}

interface FilterPopoverProps {
  label: string;
  count: number;
  children: ReactNode;
}

function FilterPopover({ label, count, children }: FilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className="relative font-normal">
      <button
        type="button"
        className={`rounded px-2 py-0.5 text-xs hover:bg-gray-200 ${
          count > 0 ? 'bg-blue-100 text-blue-800' : ''
        }`}
        aria-expanded={open}
        aria-label={count > 0 ? `סינון ${label}, ${count} נבחרו` : `סינון ${label}`}
        onClick={() => setOpen(!open)}
      >
        סינון{count > 0 && ` (${count})`}
      </button>
      {open && (
        <div className="card absolute start-0 z-10 mt-1 w-72 p-3 whitespace-normal text-gray-900 shadow-lg">
          {children}
        </div>
      )}
    </div>
  );
}
