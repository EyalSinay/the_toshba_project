import { db } from './prisma';

/**
 * Row locks held until the surrounding transaction ends. A use-case takes the
 * lock, re-reads the row and only then checks its rules, so of two concurrent
 * conflicting actions the second one sees the result of the first.
 *
 * NO KEY: inserting a row that refers to a locked one must not wait for the
 * lock, or two transactions that do both could deadlock.
 */
export async function lockRevision(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "ArticleRevision" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

export async function lockArticle(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "Article" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

/**
 * For every action that changes a revision's status. An approval also decides
 * on the article's other revisions, so it must not miss one that is being
 * submitted meanwhile. The article always comes first, to avoid deadlocks.
 */
export async function lockRevisionAndArticle(id: string): Promise<void> {
  await db().$queryRaw`
    SELECT 1 FROM "Article"
    WHERE "id" = (SELECT "articleId" FROM "ArticleRevision" WHERE "id" = ${id})
    FOR NO KEY UPDATE`;
  await lockRevision(id);
}

export async function lockUser(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

export async function lockOpinionResponse(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "OpinionResponse" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

export async function lockVerificationRequest(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "VerificationRequest" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

export async function lockImage(id: string): Promise<void> {
  await db().$queryRaw`SELECT 1 FROM "Image" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

/** Two sign-ins of one new user must not both create the account. */
export async function lockGoogleSignIn(googleId: string): Promise<void> {
  await db().$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`google-sign-in:${googleId}`}))`;
}

/** Held while checking that the system has no admin and appointing one. */
export async function lockFirstAdmin(): Promise<void> {
  await db().$executeRaw`SELECT pg_advisory_xact_lock(hashtext('first-admin'))`;
}

/** Serializes slug generation, which reads the taken slugs before inserting. */
export async function lockSlugGeneration(): Promise<void> {
  await db().$executeRaw`SELECT pg_advisory_xact_lock(hashtext('article-slug'))`;
}
