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

/** Emails are stored lowercase. */
export async function findUserByEmail(email: string): Promise<DbUser | null> {
  return db().user.findUnique({ where: { email: normalizeEmail(email) }, select: USER_SELECT });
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
  googleId?: string;
}): Promise<DbUser> {
  return db().user.create({
    data: {
      email: normalizeEmail(data.email),
      name: data.name,
      googleId: data.googleId ?? null,
    },
    select: USER_SELECT,
  });
}

/** Links a Google identity that proved ownership of the email address. */
export async function linkGoogleAccount(userId: string, googleId: string): Promise<DbUser> {
  return db().user.update({
    where: { id: userId },
    data: { googleId },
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

export async function adminExists(): Promise<boolean> {
  return (await db().user.findFirst({ where: { role: 'Admin' }, select: { id: true } })) !== null;
}

export async function countUsers(): Promise<number> {
  return db().user.count();
}
