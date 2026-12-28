import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@/db/generated/prisma/client';

// The global object has no type for a property of our own.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const client = globalForPrisma.prisma ?? createPrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = client;

const activeTransaction = new AsyncLocalStorage<Prisma.TransactionClient>();

/**
 * The client every repository must query through: the transaction opened by the
 * surrounding `withTransaction`, or the shared client outside of one.
 */
export function db(): Prisma.TransactionClient {
  return activeTransaction.getStore() ?? client;
}

/**
 * Runs `work` atomically. Repository calls made inside it join the transaction
 * through `db()`, and a nested call joins the outer transaction.
 */
export function withTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (activeTransaction.getStore()) return work();
  return client.$transaction((tx) => activeTransaction.run(tx, work), {
    maxWait: 5_000,
    timeout: 20_000,
  });
}

export async function disconnect(): Promise<void> {
  await client.$disconnect();
}
