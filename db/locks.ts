import { db } from './prisma';

/**
 * Row locks held until the surrounding transaction ends. A use-case takes the
 * lock, re-reads the row and only then checks its rules, so of two concurrent
 * conflicting actions the second one sees the result of the first.
 */
export async function lockRevision(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "ArticleRevision" WHERE "id" = ${id} FOR UPDATE`;
}

/**
 * Approving a revision also changes the article and its competing revisions.
 * Taking the article first gives every approval the same lock order.
 */
export async function lockRevisionForApproval(id: string): Promise<void> {
  await db().$queryRaw`
    SELECT 1 FROM "Article"
    WHERE "id" = (SELECT "articleId" FROM "ArticleRevision" WHERE "id" = ${id})
    FOR UPDATE`;
  await lockRevision(id);
}

export async function lockUser(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id} FOR UPDATE`;
}

export async function lockVerificationRequest(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "VerificationRequest" WHERE "id" = ${id} FOR UPDATE`;
}

export async function lockImage(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "Image" WHERE "id" = ${id} FOR UPDATE`;
}

/** Serializes slug generation, which reads the taken slugs before inserting. */
export async function lockSlugGeneration(): Promise<void> {
  await db().$executeRaw`SELECT pg_advisory_xact_lock(hashtext('article-slug'))`;
}
