import type { UserRole, UserStatus } from '@/db/generated/prisma/enums';
import { escapeLike } from './like';
import { db } from './prisma';

export interface DbUser {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  role: UserRole;
}

// No password hash here: it is read only by the two auth lookups below.
const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  status: true,
  role: true,
} as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Emails are stored lowercase. The address as typed is tried first for
 * accounts created before that rule.
 */
async function findByEmail<T>(email: string, find: (email: string) => Promise<T | null>) {
  const typed = email.trim();
  const normalized = normalizeEmail(email);
  const exact = await find(typed);
  if (exact || typed === normalized) return exact;
  return find(normalized);
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  return findByEmail(email, (value) =>
    db().user.findUnique({ where: { email: value }, select: USER_SELECT }),
  );
}

export async function findCredentialsByEmail(
  email: string,
): Promise<(DbUser & { password: string | null }) | null> {
  return findByEmail(email, (value) =>
    db().user.findUnique({
      where: { email: value },
      select: { ...USER_SELECT, password: true },
    }),
  );
}

export async function findSessionUser(
  id: string,
): Promise<{ user: DbUser; hasPassword: boolean } | null> {
  const row = await db().user.findUnique({
    where: { id },
    select: { ...USER_SELECT, password: true },
  });
  if (!row) return null;
  const { password, ...user } = row;
  return { user, hasPassword: password !== null };
}

export async function findUserByGoogleId(googleId: string): Promise<DbUser | null> {
  return db().user.findUnique({ where: { googleId }, select: USER_SELECT });
}

export async function findUserById(id: string): Promise<DbUser | null> {
  return db().user.findUnique({ where: { id }, select: USER_SELECT });
}

export async function createUser(data: {
  email: string;
  name: string;
  password?: string;
  googleId?: string;
}): Promise<DbUser> {
  return db().user.create({
    data: {
      email: normalizeEmail(data.email),
      name: data.name,
      password: data.password ?? null,
      googleId: data.googleId ?? null,
    },
    select: USER_SELECT,
  });
}

/**
 * Links a Google identity that proved ownership of the email address. The
 * password goes with it: registration never verified the address, so whoever
 * set that password may not be its owner.
 */
export async function linkGoogleAccount(userId: string, googleId: string): Promise<DbUser> {
  return db().user.update({
    where: { id: userId },
    data: { googleId, password: null },
    select: USER_SELECT,
  });
}

export async function updateUserStatus(userId: string, status: UserStatus): Promise<DbUser> {
  return db().user.update({ where: { id: userId }, data: { status }, select: USER_SELECT });
}

export async function updateUserRole(userId: string, role: UserRole): Promise<DbUser> {
  return db().user.update({ where: { id: userId }, data: { role }, select: USER_SELECT });
}

export async function listUsers(opts: {
  search?: string;
  status?: UserStatus;
  role?: UserRole;
  cursor?: string;
  limit?: number;
}): Promise<DbUser[]> {
  const search = opts.search ? escapeLike(opts.search) : undefined;
  return db().user.findMany({
    where: {
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.role ? { role: opts.role } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    select: USER_SELECT,
    // The id breaks ties between equal names, which cursor paging relies on.
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take: opts.limit ?? 50,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
}

export async function countUsers(): Promise<number> {
  return db().user.count();
}
