import Form from 'next/form';
import { z } from 'zod';
import { USER_ROLE_LABELS } from '@/domain/labels';
import type { UserRole, UserStatus } from '@/domain/types';
import type { SearchParams } from '@/lib/search-params';
import { userRoleSchema, userStatusSchema } from '@/lib/request-schemas';

export interface UserFilters {
  search?: string;
  status?: UserStatus;
  role?: UserRole;
}

/** An unknown or repeated parameter counts as not given. */
const filtersSchema = z.object({
  search: z
    .string()
    .trim()
    .max(200)
    .transform((value) => value || undefined)
    .optional()
    .catch(undefined),
  status: userStatusSchema.optional().catch(undefined),
  role: userRoleSchema.optional().catch(undefined),
});

/** Reads the filters this form puts in the address. */
export function parseUserFilters(searchParams: SearchParams): UserFilters {
  return filtersSchema.parse(searchParams);
}

/** Filters a page of users through its address, so a search can be shared. */
export function UserSearchForm({ path, filters }: { path: string; filters: UserFilters }) {
  return (
    <Form action={path} className="card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
      <input
        type="search"
        name="search"
        className="field flex-1"
        aria-label="חיפוש לפי שם או אימייל"
        placeholder="חיפוש לפי שם או אימייל"
        defaultValue={filters.search}
        key={`search-${filters.search}`}
      />
      <select
        name="status"
        className="field sm:w-44"
        aria-label="סטטוס"
        defaultValue={filters.status ?? ''}
        key={`status-${filters.status}`}
      >
        <option value="">כל הסטטוסים</option>
        <option value="VerifiedUser">מאומת</option>
        <option value="PendingVerification">ממתין לאימות</option>
      </select>
      <select
        name="role"
        className="field sm:w-44"
        aria-label="תפקיד"
        defaultValue={filters.role ?? ''}
        key={`role-${filters.role}`}
      >
        <option value="">כל התפקידים</option>
        {Object.entries(USER_ROLE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button type="submit" className="btn btn-primary">
        חיפוש
      </button>
    </Form>
  );
}
