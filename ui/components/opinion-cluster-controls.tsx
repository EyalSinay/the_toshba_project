'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CLUSTER_VISIBILITY_LABELS } from '@/domain/labels';
import type { ClusterVisibility } from '@/domain/types';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ClusterForm, type ClusterFields } from './cluster-form';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorText } from './error-text';

export interface Cluster {
  id: string;
  title: string;
  introduction: string | null;
  visibility: ClusterVisibility;
  _count: { responses: number };
}

const CLUSTERS_KEY = ['clusters'];

interface OpinionClusterControlsProps {
  responseId: string;
  initialClusterId: string;
}

/** Chooses the opinion's cluster, and creates, edits or deletes the author's clusters. */
export function OpinionClusterControls({
  responseId,
  initialClusterId,
}: OpinionClusterControlsProps) {
  const queryClient = useQueryClient();
  const [clusterId, setClusterId] = useState(initialClusterId);
  const [mode, setMode] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [notice, setNotice] = useState('');
  const { pending, error, run } = useAction();
  const { data: clusters = [], isError } = useQuery({
    queryKey: CLUSTERS_KEY,
    queryFn: ({ signal }) => api<Cluster[]>('/api/clusters', { signal }),
  });

  const current = clusters.find(({ id }) => id === clusterId);
  const others = clusters.filter(({ id }) => id !== clusterId);

  /** Runs a change, reloads the clusters and says what happened. */
  async function change(done: string, work: () => Promise<void>) {
    setNotice('');
    const succeeded = await run(async () => {
      await work();
      await queryClient.invalidateQueries({ queryKey: CLUSTERS_KEY });
    });
    if (!succeeded) return;
    setMode(null);
    setNotice(done);
  }

  const assign = (id: string) =>
    change('הדעה שויכה למקבץ', async () => {
      await api(`/api/opinions/${responseId}`, { method: 'PATCH', body: { clusterId: id } });
      setClusterId(id);
    });

  const create = ({ accessUserIds, ...fields }: ClusterFields) =>
    change('המקבץ נוצר', async () => {
      const body = { ...fields, introduction: fields.introduction || undefined };
      const cluster = await api<Cluster>('/api/clusters', { method: 'POST', body });
      if (accessUserIds?.length) {
        await api(`/api/clusters/${cluster.id}`, { method: 'PATCH', body: { accessUserIds } });
      }
    });

  const update = (fields: ClusterFields) =>
    change('המקבץ עודכן', async () => {
      const body = { ...fields, introduction: fields.introduction || null };
      await api(`/api/clusters/${clusterId}`, { method: 'PATCH', body });
    });

  const remove = (targetId: string) =>
    change('המקבץ נמחק והדעות שבו הועברו', async () => {
      const query = new URLSearchParams({ targetClusterId: targetId });
      await api(`/api/clusters/${clusterId}?${query}`, { method: 'DELETE' });
      setClusterId(targetId);
    });

  return (
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-56 flex-1">
          <span className="field-label">המקבץ של תגובת הדעה</span>
          <select
            className="field"
            value={clusterId}
            disabled={pending || mode !== null || clusters.length === 0}
            onChange={(event) => void assign(event.target.value)}
          >
            {clusters.map((cluster) => (
              <ClusterOption key={cluster.id} cluster={cluster} />
            ))}
          </select>
        </label>
        {mode === null && current && (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setMode('create')}
              disabled={pending}
            >
              מקבץ חדש
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setMode('edit')}
              disabled={pending}
            >
              עריכת המקבץ
            </button>
            <button
              type="button"
              className="btn btn-danger-soft"
              onClick={() => setMode('delete')}
              disabled={pending || others.length === 0}
              title={others.length === 0 ? 'אי אפשר למחוק את המקבץ היחיד' : undefined}
            >
              מחיקת המקבץ
            </button>
          </div>
        )}
      </div>

      {mode === 'create' && (
        <ClusterForm
          submitLabel="יצירה"
          pending={pending}
          onSubmit={(fields) => void create(fields)}
          onCancel={() => setMode(null)}
        />
      )}
      {mode === 'edit' && current && (
        <ClusterForm
          cluster={current}
          submitLabel="שמירה"
          pending={pending}
          onSubmit={(fields) => void update(fields)}
          onCancel={() => setMode(null)}
        />
      )}
      {mode === 'delete' && current && (
        <DeleteClusterDialog
          cluster={current}
          targets={others}
          pending={pending}
          onConfirm={(targetId) => void remove(targetId)}
          onClose={() => setMode(null)}
        />
      )}

      <ErrorText>{isError ? 'המקבצים לא נטענו' : error}</ErrorText>
      <p role="status" className="text-sm text-green-800 empty:hidden">
        {notice}
      </p>
    </section>
  );
}

function ClusterOption({ cluster }: { cluster: Cluster }) {
  return (
    <option value={cluster.id}>
      {cluster.title} ({CLUSTER_VISIBILITY_LABELS[cluster.visibility]})
    </option>
  );
}

interface DeleteClusterDialogProps {
  cluster: Cluster;
  targets: Cluster[];
  pending: boolean;
  onConfirm: (targetId: string) => void;
  onClose: () => void;
}

function DeleteClusterDialog({
  cluster,
  targets,
  pending,
  onConfirm,
  onClose,
}: DeleteClusterDialogProps) {
  const [targetId, setTargetId] = useState(targets[0]?.id ?? '');
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`מחיקת המקבץ "${cluster.title}"`}
      actions={[
        {
          label: pending ? 'מוחק…' : 'מחיקה והעברה',
          onClick: () => onConfirm(targetId),
          variant: 'danger',
          disabled: pending || !targetId,
        },
        { label: 'ביטול', onClick: onClose, variant: 'secondary' },
      ]}
    >
      <label>
        <span className="field-label">
          לאן להעביר את תגובות הדעה שבמקבץ ({cluster._count.responses})
        </span>
        <select
          className="field"
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
        >
          {targets.map((target) => (
            <ClusterOption key={target.id} cluster={target} />
          ))}
        </select>
      </label>
    </ConfirmDialog>
  );
}
