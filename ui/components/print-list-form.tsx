'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PRINT_ORDERINGS, type PrintListSettings } from '@/domain/print-list/settings';
import { useAction } from '@/ui/hooks/use-action';
import { useBeforeUnload } from '@/ui/hooks/use-before-unload';
import { useSearch, type SearchResult } from '@/ui/hooks/use-search';
import { api } from '@/ui/lib/api';
import { ErrorText } from './error-text';

type Ordering = (typeof PRINT_ORDERINGS)[number];

const ORDERING_LABELS: Record<Ordering, string> = {
  custom: 'לפי הסדר ברשימה',
  creation: 'לפי תאריך היצירה',
  approval: 'לפי תאריך האישור האחרון',
};

interface PrintListFormProps {
  printListId: string;
  initialSettings: PrintListSettings;
  /** The chosen articles, in the list's own order. */
  initialArticles: SearchResult[];
}

export function PrintListForm({
  printListId,
  initialSettings,
  initialArticles,
}: PrintListFormProps) {
  const router = useRouter();
  const [articles, setArticles] = useState(initialArticles);
  const [includeOpinions, setIncludeOpinions] = useState(initialSettings.includeClusters ?? false);
  const [ordering, setOrdering] = useState<Ordering>(initialSettings.ordering ?? 'custom');
  const [status, setStatus] = useState<'idle' | 'changed' | 'saved'>('idle');
  const { pending, error, run } = useAction();
  useBeforeUnload(status === 'changed');

  function changeArticles(next: SearchResult[]) {
    setArticles(next);
    setStatus('changed');
  }

  function move(index: number, step: 1 | -1) {
    const next = [...articles];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    changeArticles(next);
  }

  async function save() {
    const settings: PrintListSettings = {
      ...initialSettings,
      includeClusters: includeOpinions,
      ordering,
      articleIds: articles.map(({ id }) => id),
    };
    const saved = await run(() =>
      api(`/api/print-lists/${printListId}`, { method: 'PATCH', body: { settings } }),
    );
    if (!saved) return;
    setStatus('saved');
    router.refresh();
  }

  return (
    // Disabled during a save, or a change made meanwhile would be marked as saved.
    <fieldset disabled={pending} className="min-w-0 space-y-6">
      <section className="card space-y-4 p-4">
        <h2 className="font-semibold">המאמרים ברשימה</h2>
        {articles.length === 0 ? (
          <p className="text-sm text-gray-600">עוד לא נבחרו מאמרים.</p>
        ) : (
          <ol className="divide-y divide-gray-200">
            {articles.map(({ id, text }, index) => (
              <li key={id} className="flex items-center gap-2 py-2">
                <span className="flex-1">
                  {index + 1}. {text}
                </span>
                {ordering === 'custom' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`הזזת ${text} למעלה`}
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`הזזת ${text} למטה`}
                      onClick={() => move(index, 1)}
                      disabled={index === articles.length - 1}
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  aria-label={`הסרת ${text}`}
                  onClick={() => changeArticles(articles.filter((article) => article.id !== id))}
                >
                  הסרה
                </button>
              </li>
            ))}
          </ol>
        )}
        <ArticleSearch
          excludeIds={new Set(articles.map(({ id }) => id))}
          onAdd={(article) => changeArticles([...articles, article])}
        />
      </section>

      <section className="card space-y-4 p-4">
        <h2 className="font-semibold">הגדרות</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeOpinions}
            onChange={(event) => {
              setIncludeOpinions(event.target.checked);
              setStatus('changed');
            }}
          />
          הדפסת תגובות הדעה אחרי כל מאמר
        </label>
        <label className="block">
          <span className="field-label">סדר ההדפסה</span>
          <select
            className="field sm:w-64"
            value={ordering}
            onChange={(event) => {
              setOrdering(event.target.value as Ordering);
              setStatus('changed');
            }}
          >
            {PRINT_ORDERINGS.map((value) => (
              <option key={value} value={value}>
                {ORDERING_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>
          {pending ? 'שומר…' : 'שמירה'}
        </button>
        <Link href={`/print-lists/${printListId}/print`} className="btn btn-secondary">
          תצוגת הדפסה
        </Link>
        <p role="status" className="text-sm text-gray-600">
          {status === 'changed' && 'יש שינויים שלא נשמרו'}
          {status === 'saved' && 'הרשימה נשמרה'}
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
    </fieldset>
  );
}

interface ArticleSearchProps {
  excludeIds: ReadonlySet<string>;
  onAdd: (article: SearchResult) => void;
}

function ArticleSearch({ excludeIds, onAdd }: ArticleSearchProps) {
  const [input, setInput] = useState('');
  const { results, searching, failed } = useSearch('articles', input);
  const options = results.filter(({ id }) => !excludeIds.has(id));

  return (
    <div>
      <label>
        <span className="field-label">הוספת מאמר</span>
        <input
          type="search"
          className="field"
          placeholder="חיפוש לפי שם המאמר"
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
      </label>
      <ul className="mt-2 max-h-60 overflow-y-auto">
        {options.map((article) => (
          <li key={article.id}>
            <button
              type="button"
              className="w-full rounded px-2 py-1.5 text-start text-sm hover:bg-gray-100"
              onClick={() => onAdd(article)}
            >
              + {article.text}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm text-gray-600">
        {failed && 'החיפוש נכשל'}
        {!failed && input.trim() && !searching && options.length === 0 && 'לא נמצאו מאמרים'}
      </p>
    </div>
  );
}
