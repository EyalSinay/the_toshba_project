import type { Source } from '@/domain/source/catalog';
import { db } from './prisma';

export interface CreateSourceInput {
  id?: string;
  book: string;
  label: string;
  path: string;
  bookIndex: number;
  sourceIndex: number;
}

const SOURCE_SELECT = {
  id: true,
  book: true,
  label: true,
  path: true,
  bookIndex: true,
  sourceIndex: true,
} as const;

export async function listSources(): Promise<Source[]> {
  return db().source.findMany({
    select: SOURCE_SELECT,
    orderBy: [{ bookIndex: 'asc' }, { sourceIndex: 'asc' }],
  });
}

export async function listDistinctBooks(): Promise<string[]> {
  const rows = await db().source.findMany({
    select: { book: true, bookIndex: true },
    distinct: ['book'],
  });
  rows.sort((a, b) => a.bookIndex - b.bookIndex);
  return rows.map((r) => r.book);
}

export async function findSourcesByIds(ids: string[]): Promise<Source[]> {
  if (ids.length === 0) return [];
  return db().source.findMany({
    where: { id: { in: ids } },
    select: SOURCE_SELECT,
  });
}

export async function createManySources(data: CreateSourceInput[]): Promise<{ count: number }> {
  return db().source.createMany({ data, skipDuplicates: true });
}
