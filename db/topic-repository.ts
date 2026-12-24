import { db } from './prisma';
import { escapeLike } from './like';

export interface DbTopic {
  id: string;
  text: string;
}

const TOPIC_SELECT = { id: true, text: true } as const;

export async function listTopics(opts: { search?: string } = {}): Promise<DbTopic[]> {
  return db().topic.findMany({
    where: opts.search
      ? { text: { contains: escapeLike(opts.search), mode: 'insensitive' } }
      : undefined,
    select: TOPIC_SELECT,
    orderBy: { text: 'asc' },
    take: 50,
  });
}

/** Atomic, so two users adding the same text at once both get the same row. */
export async function findOrCreateTopic(text: string): Promise<DbTopic> {
  return db().topic.upsert({
    where: { text },
    update: {},
    create: { text },
    select: TOPIC_SELECT,
  });
}
