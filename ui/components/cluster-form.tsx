'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CLUSTER_VISIBILITY_LABELS } from '@/domain/labels';
import type { ClusterVisibility } from '@/domain/types';
import { api } from '@/ui/lib/api';
import { ErrorText } from './error-text';
import type { Cluster } from './opinion-cluster-controls';
import { UserPicker } from './user-picker';

export interface ClusterFields {
  title: string;
  introduction: string;
  visibility: ClusterVisibility;
  /** Sent for a shared cluster only; replaces the previous list. */
  accessUserIds?: string[];
}

interface SharedUser {
  id: string;
  name: string;
}

interface ClusterFormProps {
  /** The cluster to edit; missing when creating one. */
  cluster?: Cluster;
  submitLabel: string;
  pending: boolean;
  onSubmit: (fields: ClusterFields) => void;
  onCancel: () => void;
}

export function ClusterForm({
  cluster,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: ClusterFormProps) {
  const [title, setTitle] = useState(cluster?.title ?? '');
  const [introduction, setIntroduction] = useState(cluster?.introduction ?? '');
  const [visibility, setVisibility] = useState<ClusterVisibility>(cluster?.visibility ?? 'Private');
  /** Null until the author changes the list. */
  const [editedUsers, setEditedUsers] = useState<SharedUser[] | null>(null);

  const access = useQuery({
    queryKey: ['cluster-access', cluster?.id],
    queryFn: ({ signal }) =>
      api<Array<{ user: SharedUser }>>(`/api/clusters/${cluster?.id}/access`, { signal }),
    enabled: cluster?.visibility === 'Shared',
    // A list from an earlier edit would overwrite what was saved since.
    gcTime: 0,
  });
  const users = editedUsers ?? access.data?.map(({ user }) => user) ?? [];
  const isShared = visibility === 'Shared';
  // Saving before the list arrives would remove everyone from it.
  const missingList = isShared && cluster?.visibility === 'Shared' && !access.isSuccess;

  return (
    <form
      className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          title: title.trim(),
          introduction: introduction.trim(),
          visibility,
          accessUserIds: isShared ? users.map(({ id }) => id) : undefined,
        });
      }}
    >
      <label className="block">
        <span className="field-label">שם המקבץ</span>
        <input
          type="text"
          className="field"
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="block">
        <span className="field-label">הקדמה (לא חובה)</span>
        <textarea
          className="field"
          rows={2}
          maxLength={5000}
          value={introduction}
          onChange={(event) => setIntroduction(event.target.value)}
        />
      </label>
      <label className="block">
        <span className="field-label">מי רואה את המקבץ</span>
        <select
          className="field"
          value={visibility}
          onChange={(event) => setVisibility(event.target.value as ClusterVisibility)}
        >
          {Object.entries(CLUSTER_VISIBILITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {isShared && access.isError && <ErrorText>רשימת המשתמשים לא נטענה</ErrorText>}
      {isShared && !missingList && (
        <div className="space-y-2">
          <UserPicker
            label="הוספת משתמש לשיתוף"
            excludeIds={new Set(users.map(({ id }) => id))}
            onSelect={({ id, name }) => setEditedUsers([...users, { id, name }])}
          />
          <ul className="flex flex-wrap gap-2">
            {users.map(({ id, name }) => (
              <li
                key={id}
                className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm"
              >
                {name}
                <button
                  type="button"
                  className="ms-2 text-gray-600 hover:text-red-700"
                  aria-label={`הסרת ${name}`}
                  onClick={() => setEditedUsers(users.filter((user) => user.id !== id))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={pending || missingList || title.trim() === ''}
        >
          {pending ? 'שומר…' : submitLabel}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
          ביטול
        </button>
      </div>
    </form>
  );
}
