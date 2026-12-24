'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ArticlesViewConfig } from '@/domain/articles-list/view-config';
import { api } from '@/ui/lib/api';

export interface ArticlesView {
  id: string;
  name: string;
  config: ArticlesViewConfig;
}

interface ArticlesViewBundle {
  /** Null for the default view, which isn't stored. */
  activeViewId: string | null;
  views: ArticlesView[];
}

const VIEWS_KEY = ['articles-views'];
const VIEWS_URL = '/api/user/table-views';

/** The user's saved views of the articles table. Anonymous visitors have none. */
export function useArticlesViews(enabled: boolean) {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: VIEWS_KEY,
    queryFn: ({ signal }) =>
      api<ArticlesViewBundle>('/api/user/settings/articles-view', { signal }),
    enabled,
    staleTime: Infinity,
  });
  const views = data?.views ?? [];
  const activeView = views.find(({ id }) => id === data?.activeViewId) ?? null;
  const reload = () => queryClient.invalidateQueries({ queryKey: VIEWS_KEY });

  async function activate(tableViewId: string | null) {
    await api('/api/user/settings/active-view', { method: 'POST', body: { tableViewId } });
    await reload();
  }

  return {
    views,
    activeView,
    isLoading,
    isError,
    activate,
    create: async (name: string, config: ArticlesViewConfig) => {
      const view = await api<ArticlesView>(VIEWS_URL, { method: 'POST', body: { name, config } });
      await activate(view.id);
    },
    rename: async (id: string, name: string) => {
      await api(`${VIEWS_URL}/${id}`, { method: 'PATCH', body: { name } });
      await reload();
    },
    remove: async (id: string) => {
      await api(`${VIEWS_URL}/${id}`, { method: 'DELETE' });
      await reload();
    },
    saveConfig: async (id: string, config: ArticlesViewConfig) => {
      await api(`${VIEWS_URL}/${id}`, { method: 'PATCH', body: { config } });
      // Coming back to this view later in the visit starts from what was saved.
      queryClient.setQueryData<ArticlesViewBundle>(
        VIEWS_KEY,
        (bundle) =>
          bundle && {
            ...bundle,
            views: bundle.views.map((view) => (view.id === id ? { ...view, config } : view)),
          },
      );
    },
  };
}
