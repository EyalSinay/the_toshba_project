'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { TagEntry } from '@/domain/content/snapshot';
import { ConfirmDialog } from '@/ui/components/confirm-dialog';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { useEntities, type EntityKind } from '@/ui/hooks/use-entities';
import { api } from '@/ui/lib/api';

const LABELS: Record<EntityKind, { search: string; victim: string; winner: string }> = {
  topics: { search: 'חיפוש נושא', victim: 'מיזוג הנושא', winner: 'הנושא שיישאר' },
  sages: { search: 'חיפוש חכם', victim: 'מיזוג החכם', winner: 'החכם שיישאר' },
};

/** Lists topics or sages, and merges one into another. */
export function EntityMergePanel({ kind }: { kind: EntityKind }) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState('');
  const [victim, setVictim] = useState<TagEntry | null>(null);
  const [notice, setNotice] = useState('');
  const { data: entities = [], isPending, isError } = useEntities(kind, input);

  return (
    <div className="space-y-4">
      <p role="status" className="alert alert-success empty:hidden">
        {notice}
      </p>
      <input
        type="search"
        className="field max-w-md"
        aria-label={LABELS[kind].search}
        placeholder={LABELS[kind].search}
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      {isError && <ErrorText>הרשימה לא נטענה</ErrorText>}
      {!isError && entities.length === 0 && (
        <p className="text-sm text-gray-600">{isPending ? 'טוען…' : 'לא נמצאו תוצאות'}</p>
      )}
      {entities.length > 0 && (
        <ul className="card divide-y divide-gray-200">
          {entities.map((entity) => (
            <li key={entity.id} className="flex items-center justify-between gap-4 px-4 py-2">
              <span>{entity.text}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label={`מיזוג ${entity.text}`}
                onClick={() => setVictim(entity)}
              >
                מיזוג
              </button>
            </li>
          ))}
        </ul>
      )}

      {victim && (
        <MergeDialog
          kind={kind}
          victim={victim}
          onClose={() => setVictim(null)}
          onMerged={(winner) => {
            setVictim(null);
            setNotice(`"${victim.text}" מוזג אל "${winner.text}"`);
            void queryClient.invalidateQueries({ queryKey: ['entities', kind] });
          }}
        />
      )}
    </div>
  );
}

interface MergeDialogProps {
  kind: EntityKind;
  victim: TagEntry;
  onClose: () => void;
  onMerged: (winner: TagEntry) => void;
}

function MergeDialog({ kind, victim, onClose, onMerged }: MergeDialogProps) {
  const [input, setInput] = useState('');
  const [winner, setWinner] = useState<TagEntry | null>(null);
  const { data = [] } = useEntities(kind, input);
  const { pending, error, run } = useAction();

  async function merge() {
    if (!winner) return;
    const body = { victimId: victim.id, winnerId: winner.id };
    if (await run(() => api(`/api/admin/${kind}/merge`, { method: 'POST', body }))) {
      onMerged(winner);
    }
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`${LABELS[kind].victim} "${victim.text}"`}
      actions={[
        {
          label: pending ? 'ממזג…' : winner ? `מיזוג אל "${winner.text}"` : 'מיזוג',
          onClick: () => void merge(),
          variant: 'danger',
          disabled: !winner || pending,
        },
        { label: 'ביטול', onClick: onClose, variant: 'secondary', disabled: pending },
      ]}
    >
      <div className="space-y-3">
        <p>
          &quot;{victim.text}&quot; יוחלף במה שייבחר כאן, בכל המאמרים, הגרסאות והדעות, ויימחק. אי
          אפשר לבטל את המיזוג.
        </p>
        <label className="block">
          <span className="field-label">{LABELS[kind].winner}</span>
          <input
            type="search"
            className="field"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setWinner(null);
            }}
          />
        </label>
        <ul className="max-h-60 divide-y divide-gray-200 overflow-y-auto rounded-md border border-gray-200">
          {data
            .filter(({ id }) => id !== victim.id)
            .map((entity) => (
              <li key={entity.id}>
                <button
                  type="button"
                  aria-pressed={entity.id === winner?.id}
                  className="w-full px-3 py-2 text-start hover:bg-gray-50 aria-pressed:bg-blue-100 aria-pressed:font-medium"
                  onClick={() => setWinner(entity)}
                >
                  {entity.text}
                </button>
              </li>
            ))}
        </ul>
        <ErrorText>{error}</ErrorText>
      </div>
    </ConfirmDialog>
  );
}
