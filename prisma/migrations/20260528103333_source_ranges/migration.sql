/*
  Warnings:

  - You are about to drop the column `minSourceIndex` on the `Article` table. All the data in the column will be lost.
  - You are about to drop the column `index` on the `Source` table. All the data in the column will be lost.
  - Added the required column `bookIndex` to the `Source` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sourceIndex` to the `Source` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "OpinionResponse" DROP CONSTRAINT "OpinionResponse_articleId_fkey";

-- DropForeignKey
ALTER TABLE "OpinionResponse" DROP CONSTRAINT "OpinionResponse_savedAtRevisionId_fkey";

-- DropIndex
DROP INDEX "Article_minSourceIndex_idx";

-- DropIndex
DROP INDEX "ArticleSnapshot_sagesSnapshot_gin";

-- DropIndex
DROP INDEX "ArticleSnapshot_sourcesSnapshot_gin";

-- DropIndex
DROP INDEX "ArticleSnapshot_topicsSnapshot_gin";

-- DropIndex
DROP INDEX "Source_index_idx";

-- AlterTable
ALTER TABLE "Article" DROP COLUMN "minSourceIndex",
ADD COLUMN     "minBookIndex" INTEGER,
ADD COLUMN     "minStartSourceIndex" INTEGER;

-- AlterTable
ALTER TABLE "Source" DROP COLUMN "index",
ADD COLUMN     "bookIndex" INTEGER NOT NULL,
ADD COLUMN     "sourceIndex" INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX "Article_minBookIndex_minStartSourceIndex_idx" ON "Article"("minBookIndex", "minStartSourceIndex");

-- CreateIndex
CREATE INDEX "Source_bookIndex_sourceIndex_idx" ON "Source"("bookIndex", "sourceIndex");

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_savedAtRevisionId_fkey" FOREIGN KEY ("savedAtRevisionId") REFERENCES "ArticleRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ── Restore GIN indexes on snapshot JSON columns ─────────────────────
-- Prisma's `migrate dev` drops these because they aren't expressible in
-- schema.prisma; we re-create them on every migration that ran a diff.
-- jsonb_path_ops supports @>, @@, and @? — all three are used by the
-- articles list (book/topic/sage containment uses @>, source-range
-- containment uses @?).
CREATE INDEX "ArticleSnapshot_sourcesSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("sourcesSnapshot" jsonb_path_ops);
CREATE INDEX "ArticleSnapshot_topicsSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("topicsSnapshot"  jsonb_path_ops);
CREATE INDEX "ArticleSnapshot_sagesSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("sagesSnapshot"   jsonb_path_ops);
