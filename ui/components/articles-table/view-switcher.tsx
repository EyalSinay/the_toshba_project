'use client';

import { useState } from 'react';
import type { ArticlesViewConfig } from '@/domain/articles-list/view-config';
import { ConfirmDialog } from '@/ui/components/confirm-dialog';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import type { useArticlesViews } from '@/ui/hooks/use-articles-views';
import { SaveViewDialog } from './save-view-dialog';

interface ArticlesViewSwitcherProps {
  store: ReturnType<typeof useArticlesViews>;
  config: ArticlesViewConfig;
  /** The default view with changes that can be saved under a name. */
  isChangedDefault: boolean;
}

/** Chooses, saves, renames and deletes views. */
export function ArticlesViewSwitcher({
  store,
  config,
  isChangedDefault,
}: ArticlesViewSwitcherProps) {
  const { views, activeView } = store;
  const [dialog, setDialog] = useState<'create' | 'rename' | 'delete' | null>(null);
  const { pending, error, run } = useAction();
  const close = () => setDialog(null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm">
        תצוגה
        <select
          className="field w-auto"
          value={activeView?.id ?? ''}
          disabled={pending}
          onChange={(event) => {
            const id = event.target.value || null;
            void run(() => store.activate(id));
          }}
        >
          <option value="">ברירת מחדל</option>
          {views.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {isChangedDefault && (
        <button type="button" className="btn btn-primary" onClick={() => setDialog('create')}>
          שמירה כתצוגה חדשה
        </button>
      )}
      {activeView && (
        <>
          <button type="button" className="btn btn-secondary" onClick={() => setDialog('rename')}>
            שינוי שם
          </button>
          <button type="button" className="btn btn-danger-soft" onClick={() => setDialog('delete')}>
            מחיקה
          </button>
        </>
      )}
      <ErrorText>{error}</ErrorText>

      {dialog === 'create' && (
        <SaveViewDialog
          title="שמירת תצוגה חדשה"
          onClose={close}
          onSubmit={(name) => store.create(name, config)}
        />
      )}
      {dialog === 'rename' && activeView && (
        <SaveViewDialog
          title="שינוי שם התצוגה"
          initialName={activeView.name}
          onClose={close}
          onSubmit={(name) => store.rename(activeView.id, name)}
        />
      )}
      {dialog === 'delete' && activeView && (
        <ConfirmDialog
          open
          onClose={close}
          title="מחיקת התצוגה"
          actions={[
            {
              label: 'מחיקה',
              onClick: () => {
                close();
                void run(() => store.remove(activeView.id));
              },
              variant: 'danger',
            },
            { label: 'ביטול', onClick: close, variant: 'secondary' },
          ]}
        >
          התצוגה &quot;{activeView.name}&quot; תימחק. המאמרים לא יושפעו.
        </ConfirmDialog>
      )}
    </div>
  );
}
