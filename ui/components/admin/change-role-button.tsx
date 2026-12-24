'use client';

import { useState } from 'react';
import { USER_ROLE_LABELS } from '@/domain/labels';
import type { UserRole } from '@/domain/types';
import { ActionButton } from '@/ui/components/action-button';

interface ChangeRoleButtonProps {
  userId: string;
  userName: string;
  currentRole: UserRole;
}

const ROLES = Object.keys(USER_ROLE_LABELS) as UserRole[];

export function ChangeRoleButton({ userId, userName, currentRole }: ChangeRoleButtonProps) {
  const [role, setRole] = useState(currentRole);

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={`התפקיד של ${userName}`}
        value={role}
        onChange={(event) => setRole(event.target.value as UserRole)}
        className="field w-auto py-1"
      >
        {ROLES.map((value) => (
          <option key={value} value={value}>
            {USER_ROLE_LABELS[value]}
          </option>
        ))}
      </select>
      <ActionButton
        label="עדכן"
        disabled={role === currentRole}
        request={{ url: `/api/admin/users/${userId}/role`, method: 'PUT', body: { role } }}
        confirm={{
          title: 'שינוי תפקיד',
          message: `לשנות את התפקיד של ${userName} ל"${USER_ROLE_LABELS[role]}"?`,
        }}
      />
    </div>
  );
}
