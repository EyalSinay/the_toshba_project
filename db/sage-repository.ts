import { db } from './prisma';
import { escapeLike } from './like';

export interface DbSage {
  id: string;
  text: string;
}

const SAGE_SELECT = { id: true, text: true } as const;

export async function listSages(opts: { search?: string } = {}): Promise<DbSage[]> {
  return db().sage.findMany({
    where: opts.search
      ? { text: { contains: escapeLike(opts.search), mode: 'insensitive' } }
      : undefined,
    select: SAGE_SELECT,
    orderBy: { text: 'asc' },
    take: 50,
  });
}

/** Atomic, so two users adding the same text at once both get the same row. */
export async function findOrCreateSage(text: string): Promise<DbSage> {
  return db().sage.upsert({
    where: { text },
    update: {},
    create: { text },
    select: SAGE_SELECT,
  });
}
