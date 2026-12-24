'use client';

import { useMemo, useState } from 'react';
import {
  DEFAULT_ARTICLES_VIEW_CONFIG,
  type ArticlesViewConfig,
} from '@/domain/articles-list/view-config';
import { ErrorText } from '@/ui/components/error-text';
import { InfiniteScrollTrigger } from '@/ui/components/infinite-scroll-trigger';
import { useArticlesViews } from '@/ui/hooks/use-articles-views';
import { useAutoSave } from '@/ui/hooks/use-auto-save';
import { useDebouncedValue } from '@/ui/hooks/use-debounced-value';
import { useInfiniteList } from '@/ui/hooks/use-infinite-list';
import { ArticlesTableHeader } from './table-header';
import { ArticlesTableRows, type ArticleRow } from './table-rows';
import { ArticlesViewSwitcher } from './view-switcher';

/** The articles, sorted and filtered by the reader's active view. */
export function ArticlesTable({ isAuthenticated }: { isAuthenticated: boolean }) {
  const store = useArticlesViews(isAuthenticated);
  if (store.isLoading) return <p className="text-gray-600">טוען…</p>;
  // Each view starts from its own saved state.
  return (
    <ArticlesViewTable
      key={store.activeView?.id ?? 'default'}
      store={store}
      isAuthenticated={isAuthenticated}
    />
  );
}

interface ArticlesViewTableProps {
  store: ReturnType<typeof useArticlesViews>;
  isAuthenticated: boolean;
}

function ArticlesViewTable({ store, isAuthenticated }: ArticlesViewTableProps) {
  const { activeView } = store;
  const [config, setConfig] = useState(activeView?.config ?? DEFAULT_ARTICLES_VIEW_CONFIG);
  const { error: saveError, touch } = useAutoSave({
    save: async () => {
      if (activeView) await store.saveConfig(activeView.id, config);
    },
    delayMs: 500,
  });

  function changeConfig(next: ArticlesViewConfig) {
    setConfig(next);
    // The default view isn't stored: its changes last until it's saved under a name.
    if (activeView) touch();
  }

  const searchText = useDebouncedValue(config.search.text, 300);
  const params = useMemo(() => toParams(config, searchText), [config, searchText]);
  const list = useInfiniteList<ArticleRow>({
    url: '/api/articles',
    queryKey: ['articles-table'],
    params,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <input
          type="search"
          className="field min-w-56 flex-1"
          aria-label="חיפוש מאמרים"
          placeholder="חיפוש מאמרים"
          maxLength={200}
          value={config.search.text}
          onChange={(event) =>
            changeConfig({ ...config, search: { ...config.search, text: event.target.value } })
          }
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={config.search.includeContent}
            onChange={(event) =>
              changeConfig({
                ...config,
                search: { ...config.search, includeContent: event.target.checked },
              })
            }
          />
          גם בתוכן המאמרים
        </label>
        {isAuthenticated && !store.isError && (
          <ArticlesViewSwitcher
            store={store}
            config={config}
            isChangedDefault={!activeView && !isDefault(config)}
          />
        )}
      </div>
      {store.isError && <ErrorText>התצוגות השמורות לא נטענו</ErrorText>}
      <ErrorText>{saveError}</ErrorText>

      {/* The height leaves room for a filter that opens over a short list. */}
      <div className="card min-h-120 overflow-x-auto">
        <table className="data-table">
          <ArticlesTableHeader config={config} onChange={changeConfig} />
          <ArticlesTableRows articles={list.items} isStale={list.isStale} />
        </table>
        {list.isError && <ErrorText className="px-4 py-6">המאמרים לא נטענו</ErrorText>}
        {!list.isError && list.items.length === 0 && (
          <p className="px-4 py-6 text-gray-600">{list.isLoading ? 'טוען…' : 'לא נמצאו מאמרים'}</p>
        )}
      </div>
      <InfiniteScrollTrigger
        onTrigger={list.fetchNextPage}
        hasMore={list.hasNextPage}
        isLoading={list.isFetchingNextPage}
        hasFailed={list.isNextPageError}
      />
    </div>
  );
}

function isDefault(config: ArticlesViewConfig): boolean {
  return JSON.stringify(config) === JSON.stringify(DEFAULT_ARTICLES_VIEW_CONFIG);
}

/** The view as query parameters of /api/articles. */
function toParams({ sort, filters, search }: ArticlesViewConfig, searchText: string) {
  const ids = (refs: Array<{ id: string }>) => refs.map(({ id }) => id).join(',');
  const params: Record<string, string> = {
    limit: '20',
    sort: sort.col,
    dir: sort.dir,
    search: searchText.trim(),
    searchInContent: search.includeContent ? 'true' : '',
    books: filters.books.join(','),
    topicIds: ids(filters.topics),
    sageIds: ids(filters.sages),
    sourceIds: ids(filters.sources),
  };
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ''));
}
