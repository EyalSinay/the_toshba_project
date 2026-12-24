import { prisma } from './prisma';

export interface DbSource {
  id: string;
  book: string;
  label: string;
  path: string;
  // Identical across every Source in the same book; first level of the
  // (bookIndex, sourceIndex) composite ordering used everywhere.
  bookIndex: number;
  // 0-based position of this Source within its book.
  sourceIndex: number;
}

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

export async function listSources(): Promise<DbSource[]> {
  return prisma.source.findMany({
    select: SOURCE_SELECT,
    orderBy: [{ bookIndex: 'asc' }, { sourceIndex: 'asc' }],
  });
}

export async function listDistinctBooks(): Promise<string[]> {
  const rows = await prisma.source.findMany({
    select: { book: true, bookIndex: true },
    distinct: ['book'],
  });
  rows.sort((a, b) => a.bookIndex - b.bookIndex);
  return rows.map((r) => r.book);
}

export async function findSourceById(id: string): Promise<DbSource | null> {
  return prisma.source.findUnique({ where: { id }, select: SOURCE_SELECT });
}

export async function findSourcesByIds(ids: string[]): Promise<DbSource[]> {
  if (ids.length === 0) return [];
  return prisma.source.findMany({
    where: { id: { in: ids } },
    select: SOURCE_SELECT,
  });
}

export async function createManySources(
  data: CreateSourceInput[],
): Promise<{ count: number }> {
  return prisma.source.createMany({ data, skipDuplicates: true });
}
