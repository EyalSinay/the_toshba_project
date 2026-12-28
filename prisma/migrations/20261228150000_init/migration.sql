-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PendingVerification', 'VerifiedUser');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('User', 'Admin', 'Moderator', 'Senior');

-- CreateEnum
CREATE TYPE "RevisionStatus" AS ENUM ('Draft', 'Pending', 'Approved', 'Rejected', 'Obsolete');

-- CreateEnum
CREATE TYPE "ImageStatus" AS ENUM ('PendingApproval', 'Approved', 'Rejected');

-- CreateEnum
CREATE TYPE "ClusterVisibility" AS ENUM ('Private', 'Shared', 'Public');

-- CreateEnum
CREATE TYPE "VerificationRequestStatus" AS ENUM ('Pending', 'Approved', 'Rejected');

-- CreateEnum
CREATE TYPE "MinorChangeRequestStatus" AS ENUM ('Pending', 'Approved', 'Rejected');

-- CreateEnum
CREATE TYPE "ExportEntityType" AS ENUM ('Article', 'Revision', 'Opinion', 'Cluster', 'Topic', 'Sage', 'PrintList', 'SourceBook');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "googleId" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'PendingVerification',
    "role" "UserRole" NOT NULL DEFAULT 'User',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleSnapshot" (
    "id" TEXT NOT NULL,
    "sourcesSnapshot" JSONB NOT NULL DEFAULT '[]',
    "topicsSnapshot" JSONB NOT NULL DEFAULT '[]',
    "sagesSnapshot" JSONB NOT NULL DEFAULT '[]',
    "referencesSnapshot" JSONB NOT NULL DEFAULT '[]',
    "contentLength" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ArticleSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "currentRevisionId" TEXT,
    "snapshotId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "minBookIndex" INTEGER,
    "minStartSourceIndex" INTEGER,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleRevision" (
    "id" TEXT NOT NULL,
    "articleId" TEXT,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL DEFAULT '{}',
    "status" "RevisionStatus" NOT NULL DEFAULT 'Draft',
    "createdByUserId" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArticleRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "book" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "bookIndex" INTEGER NOT NULL,
    "sourceIndex" INTEGER NOT NULL,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Topic" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sage" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "Sage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissingSources" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "citationNumber" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MissingSources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Image" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "status" "ImageStatus" NOT NULL DEFAULT 'PendingApproval',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agreement" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionCluster" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "introduction" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "visibility" "ClusterVisibility" NOT NULL DEFAULT 'Private',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpinionCluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionClusterAccess" (
    "id" TEXT NOT NULL,
    "clusterId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "OpinionClusterAccess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionResponse" (
    "id" TEXT NOT NULL,
    "clusterId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "savedAtRevisionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "content" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OpinionResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionAgreement" (
    "id" TEXT NOT NULL,
    "responseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpinionAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrintList" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrintList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRequest" (
    "id" TEXT NOT NULL,
    "requestingUserId" TEXT NOT NULL,
    "requestedVerifierId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "VerificationRequestStatus" NOT NULL DEFAULT 'Pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserVerification" (
    "id" TEXT NOT NULL,
    "verifiedUserId" TEXT NOT NULL,
    "verifiedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MinorChangeRequest" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "requestingUserId" TEXT NOT NULL,
    "message" TEXT,
    "title" TEXT,
    "content" JSONB,
    "snapshotData" JSONB,
    "status" "MinorChangeRequestStatus" NOT NULL DEFAULT 'Pending',
    "reviewedByUserId" TEXT,
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MinorChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activeTableViewId" TEXT,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TableView" (
    "id" TEXT NOT NULL,
    "userSettingsId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TableView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT,
    "codeHash" TEXT,
    "codeChallenge" TEXT,
    "codeExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "AccessToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dataset" (
    "id" TEXT NOT NULL,

    CONSTRAINT "Dataset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExportChange" (
    "entityType" "ExportEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExportChange_pkey" PRIMARY KEY ("entityType","entityId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "Article_slug_key" ON "Article"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Article_currentRevisionId_key" ON "Article"("currentRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "Article_snapshotId_key" ON "Article"("snapshotId");

-- CreateIndex
CREATE INDEX "Article_createdByUserId_idx" ON "Article"("createdByUserId");

-- CreateIndex
CREATE INDEX "Article_createdAt_idx" ON "Article"("createdAt");

-- CreateIndex
CREATE INDEX "Article_updatedAt_idx" ON "Article"("updatedAt");

-- CreateIndex
CREATE INDEX "Article_minBookIndex_minStartSourceIndex_idx" ON "Article"("minBookIndex", "minStartSourceIndex");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleRevision_snapshotId_key" ON "ArticleRevision"("snapshotId");

-- CreateIndex
CREATE INDEX "ArticleRevision_articleId_idx" ON "ArticleRevision"("articleId");

-- CreateIndex
CREATE INDEX "ArticleRevision_status_idx" ON "ArticleRevision"("status");

-- CreateIndex
CREATE INDEX "ArticleRevision_createdByUserId_idx" ON "ArticleRevision"("createdByUserId");

-- CreateIndex
CREATE INDEX "ArticleRevision_createdAt_idx" ON "ArticleRevision"("createdAt");

-- CreateIndex
CREATE INDEX "ArticleRevision_articleId_status_idx" ON "ArticleRevision"("articleId", "status");

-- CreateIndex
CREATE INDEX "Source_book_idx" ON "Source"("book");

-- CreateIndex
CREATE INDEX "Source_bookIndex_sourceIndex_idx" ON "Source"("bookIndex", "sourceIndex");

-- CreateIndex
CREATE UNIQUE INDEX "Topic_text_key" ON "Topic"("text");

-- CreateIndex
CREATE UNIQUE INDEX "Sage_text_key" ON "Sage"("text");

-- CreateIndex
CREATE INDEX "MissingSources_revisionId_idx" ON "MissingSources"("revisionId");

-- CreateIndex
CREATE INDEX "Image_revisionId_idx" ON "Image"("revisionId");

-- CreateIndex
CREATE INDEX "Image_status_idx" ON "Image"("status");

-- CreateIndex
CREATE INDEX "Image_uploadedByUserId_idx" ON "Image"("uploadedByUserId");

-- CreateIndex
CREATE INDEX "Agreement_revisionId_idx" ON "Agreement"("revisionId");

-- CreateIndex
CREATE INDEX "Agreement_userId_idx" ON "Agreement"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Agreement_revisionId_userId_key" ON "Agreement"("revisionId", "userId");

-- CreateIndex
CREATE INDEX "OpinionCluster_ownerUserId_idx" ON "OpinionCluster"("ownerUserId");

-- CreateIndex
CREATE INDEX "OpinionCluster_visibility_idx" ON "OpinionCluster"("visibility");

-- CreateIndex
CREATE UNIQUE INDEX "OpinionClusterAccess_clusterId_userId_key" ON "OpinionClusterAccess"("clusterId", "userId");

-- CreateIndex
CREATE INDEX "OpinionResponse_clusterId_idx" ON "OpinionResponse"("clusterId");

-- CreateIndex
CREATE INDEX "OpinionResponse_articleId_idx" ON "OpinionResponse"("articleId");

-- CreateIndex
CREATE INDEX "OpinionResponse_savedAtRevisionId_idx" ON "OpinionResponse"("savedAtRevisionId");

-- CreateIndex
CREATE INDEX "OpinionResponse_userId_idx" ON "OpinionResponse"("userId");

-- CreateIndex
CREATE INDEX "OpinionAgreement_userId_idx" ON "OpinionAgreement"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OpinionAgreement_responseId_userId_key" ON "OpinionAgreement"("responseId", "userId");

-- CreateIndex
CREATE INDEX "PrintList_userId_idx" ON "PrintList"("userId");

-- CreateIndex
CREATE INDEX "VerificationRequest_requestingUserId_idx" ON "VerificationRequest"("requestingUserId");

-- CreateIndex
CREATE INDEX "VerificationRequest_requestedVerifierId_idx" ON "VerificationRequest"("requestedVerifierId");

-- CreateIndex
CREATE INDEX "VerificationRequest_status_idx" ON "VerificationRequest"("status");

-- CreateIndex
CREATE INDEX "UserVerification_verifiedUserId_idx" ON "UserVerification"("verifiedUserId");

-- CreateIndex
CREATE INDEX "UserVerification_verifiedByUserId_idx" ON "UserVerification"("verifiedByUserId");

-- CreateIndex
CREATE INDEX "MinorChangeRequest_revisionId_status_idx" ON "MinorChangeRequest"("revisionId", "status");

-- CreateIndex
CREATE INDEX "MinorChangeRequest_status_idx" ON "MinorChangeRequest"("status");

-- CreateIndex
CREATE INDEX "MinorChangeRequest_requestingUserId_idx" ON "MinorChangeRequest"("requestingUserId");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");

-- CreateIndex
CREATE INDEX "TableView_userSettingsId_scope_idx" ON "TableView"("userSettingsId", "scope");

-- CreateIndex
CREATE INDEX "Notification_userId_read_idx" ON "Notification"("userId", "read");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_entityType_entityId_idx" ON "Notification"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "AccessToken_tokenHash_key" ON "AccessToken"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "AccessToken_codeHash_key" ON "AccessToken"("codeHash");

-- CreateIndex
CREATE INDEX "AccessToken_userId_idx" ON "AccessToken"("userId");

-- CreateIndex
CREATE INDEX "ExportChange_changedAt_idx" ON "ExportChange"("changedAt");

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_currentRevisionId_fkey" FOREIGN KEY ("currentRevisionId") REFERENCES "ArticleRevision"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "ArticleSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleRevision" ADD CONSTRAINT "ArticleRevision_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ArticleRevision" ADD CONSTRAINT "ArticleRevision_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "ArticleSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleRevision" ADD CONSTRAINT "ArticleRevision_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissingSources" ADD CONSTRAINT "MissingSources_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "ArticleRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissingSources" ADD CONSTRAINT "MissingSources_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Image" ADD CONSTRAINT "Image_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "ArticleRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Image" ADD CONSTRAINT "Image_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "ArticleRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionCluster" ADD CONSTRAINT "OpinionCluster_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionClusterAccess" ADD CONSTRAINT "OpinionClusterAccess_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "OpinionCluster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionClusterAccess" ADD CONSTRAINT "OpinionClusterAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "OpinionCluster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_savedAtRevisionId_fkey" FOREIGN KEY ("savedAtRevisionId") REFERENCES "ArticleRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionResponse" ADD CONSTRAINT "OpinionResponse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionAgreement" ADD CONSTRAINT "OpinionAgreement_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "OpinionResponse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionAgreement" ADD CONSTRAINT "OpinionAgreement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintList" ADD CONSTRAINT "PrintList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_requestingUserId_fkey" FOREIGN KEY ("requestingUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_requestedVerifierId_fkey" FOREIGN KEY ("requestedVerifierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserVerification" ADD CONSTRAINT "UserVerification_verifiedUserId_fkey" FOREIGN KEY ("verifiedUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserVerification" ADD CONSTRAINT "UserVerification_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MinorChangeRequest" ADD CONSTRAINT "MinorChangeRequest_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "ArticleRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MinorChangeRequest" ADD CONSTRAINT "MinorChangeRequest_requestingUserId_fkey" FOREIGN KEY ("requestingUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MinorChangeRequest" ADD CONSTRAINT "MinorChangeRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_activeTableViewId_fkey" FOREIGN KEY ("activeTableViewId") REFERENCES "TableView"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableView" ADD CONSTRAINT "TableView_userSettingsId_fkey" FOREIGN KEY ("userSettingsId") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessToken" ADD CONSTRAINT "AccessToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Prisma can't describe the indexes below in the schema, so `prisma migrate dev`
-- may offer to drop them. Remove such lines from a new migration.

-- For filtering articles by what their snapshot holds (@>, @@ and @?).
CREATE INDEX "ArticleSnapshot_sourcesSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("sourcesSnapshot" jsonb_path_ops);
CREATE INDEX "ArticleSnapshot_topicsSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("topicsSnapshot" jsonb_path_ops);
CREATE INDEX "ArticleSnapshot_sagesSnapshot_gin"
  ON "ArticleSnapshot" USING GIN ("sagesSnapshot" jsonb_path_ops);

-- One active revision per user per article. Drafts of new articles have no
-- article yet, so they are not limited.
CREATE UNIQUE INDEX "ArticleRevision_active_per_user_per_article_unique"
  ON "ArticleRevision" ("articleId", "createdByUserId")
  WHERE "status" IN ('Draft', 'Pending') AND "articleId" IS NOT NULL;

-- ── The id of this database ──────────────────────────────────────────
-- The index allows a single row.
CREATE UNIQUE INDEX "Dataset_single_row" ON "Dataset" ((TRUE));
INSERT INTO "Dataset" ("id") VALUES (gen_random_uuid()::text);

-- ── The export change log ────────────────────────────────────────────
-- Prisma can't describe functions and triggers. They keep "ExportChange", which
-- answers "what changed since" for the export API: spec/local-workspace.md.
-- Triggers and not application code, so that no way of writing is missed.

-- Everything a transaction writes gets the same time, its start. So an item is
-- written once however many of its rows a save touches: the WHERE skips the rest.
-- The fixed order keeps two transactions from waiting for each other. All the
-- functions are in plpgsql, which keeps the plan of a query between calls.
CREATE FUNCTION "markExported"("type" "ExportEntityType", "ids" TEXT[]) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "ExportChange" ("entityType", "entityId", "changedAt")
  SELECT "type", "id", transaction_timestamp() AT TIME ZONE 'UTC'
  FROM (SELECT DISTINCT unnest("ids") AS "id" ORDER BY 1) AS "items"
  ON CONFLICT ("entityType", "entityId") DO UPDATE SET "changedAt" = EXCLUDED."changedAt"
  WHERE "ExportChange"."changedAt" < EXCLUDED."changedAt";
END $$;

-- For a table whose rows are items themselves. The argument is the item's type.
CREATE FUNCTION "logExportedRow"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markExported"(TG_ARGV[0]::"ExportEntityType", ARRAY[COALESCE(NEW."id", OLD."id")]);
  RETURN NULL;
END $$;

-- An article shows its current revision, so it changes together with it.
CREATE FUNCTION "markRevision"("revisionId" TEXT) RETURNS void LANGUAGE plpgsql AS $$
DECLARE "currentOf" TEXT;
BEGIN
  PERFORM "markExported"('Revision', ARRAY["revisionId"]);
  SELECT a."id" INTO "currentOf" FROM "Article" a WHERE a."currentRevisionId" = "revisionId";
  IF FOUND THEN PERFORM "markExported"('Article', ARRAY["currentOf"]); END IF;
END $$;

CREATE FUNCTION "logRevision"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markRevision"(COALESCE(NEW."id", OLD."id"));
  RETURN NULL;
END $$;

-- For the tables that belong to a revision.
CREATE FUNCTION "logRevisionPart"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markRevision"(COALESCE(NEW."revisionId", OLD."revisionId"));
  RETURN NULL;
END $$;

-- A new snapshot belongs to nothing yet, and a deleted one goes with its
-- revision, so only an update matters.
CREATE FUNCTION "logSnapshot"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE "owner" TEXT;
BEGIN
  SELECT r."id" INTO "owner" FROM "ArticleRevision" r WHERE r."snapshotId" = NEW."id";
  IF FOUND THEN PERFORM "markRevision"("owner"); END IF;
  SELECT a."id" INTO "owner" FROM "Article" a WHERE a."snapshotId" = NEW."id";
  IF FOUND THEN PERFORM "markExported"('Article', ARRAY["owner"]); END IF;
  RETURN NULL;
END $$;

CREATE FUNCTION "logOpinionAgreement"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markExported"('Opinion', ARRAY[COALESCE(NEW."responseId", OLD."responseId")]);
  RETURN NULL;
END $$;

-- Who may see an opinion depends on its cluster. These run once per statement,
-- so a long access list doesn't go over the cluster's opinions again and again.
CREATE FUNCTION "markClusters"("clusterIds" TEXT[]) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markExported"('Cluster', "clusterIds");
  PERFORM "markExported"('Opinion', ARRAY(
    SELECT o."id" FROM "OpinionResponse" o WHERE o."clusterId" = ANY("clusterIds")));
END $$;

CREATE FUNCTION "logClusters"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markClusters"(ARRAY(SELECT "id" FROM "changed"));
  RETURN NULL;
END $$;

CREATE FUNCTION "logClusterAccess"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markClusters"(ARRAY(SELECT "clusterId" FROM "changed"));
  RETURN NULL;
END $$;

CREATE FUNCTION "logSourceBooks"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "markExported"('SourceBook', ARRAY(SELECT DISTINCT "book" FROM "changed"));
  RETURN NULL;
END $$;

CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "Article"
  FOR EACH ROW EXECUTE FUNCTION "logExportedRow"('Article');
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "ArticleRevision"
  FOR EACH ROW EXECUTE FUNCTION "logRevision"();
CREATE TRIGGER "exportLog" AFTER UPDATE ON "ArticleSnapshot"
  FOR EACH ROW EXECUTE FUNCTION "logSnapshot"();
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "Agreement"
  FOR EACH ROW EXECUTE FUNCTION "logRevisionPart"();
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "Image"
  FOR EACH ROW EXECUTE FUNCTION "logRevisionPart"();
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "OpinionResponse"
  FOR EACH ROW EXECUTE FUNCTION "logExportedRow"('Opinion');
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "OpinionAgreement"
  FOR EACH ROW EXECUTE FUNCTION "logOpinionAgreement"();
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "Topic"
  FOR EACH ROW EXECUTE FUNCTION "logExportedRow"('Topic');
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "Sage"
  FOR EACH ROW EXECUTE FUNCTION "logExportedRow"('Sage');
CREATE TRIGGER "exportLog" AFTER INSERT OR UPDATE OR DELETE ON "PrintList"
  FOR EACH ROW EXECUTE FUNCTION "logExportedRow"('PrintList');

-- PostgreSQL allows only one event in a trigger that reads the changed rows.
CREATE TRIGGER "exportLogInsert" AFTER INSERT ON "OpinionCluster" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusters"();
CREATE TRIGGER "exportLogUpdate" AFTER UPDATE ON "OpinionCluster" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusters"();
CREATE TRIGGER "exportLogDelete" AFTER DELETE ON "OpinionCluster" REFERENCING OLD TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusters"();
CREATE TRIGGER "exportLogInsert" AFTER INSERT ON "OpinionClusterAccess" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusterAccess"();
CREATE TRIGGER "exportLogUpdate" AFTER UPDATE ON "OpinionClusterAccess" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusterAccess"();
CREATE TRIGGER "exportLogDelete" AFTER DELETE ON "OpinionClusterAccess" REFERENCING OLD TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logClusterAccess"();
CREATE TRIGGER "exportLogInsert" AFTER INSERT ON "Source" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logSourceBooks"();
CREATE TRIGGER "exportLogUpdate" AFTER UPDATE ON "Source" REFERENCING NEW TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logSourceBooks"();
CREATE TRIGGER "exportLogDelete" AFTER DELETE ON "Source" REFERENCING OLD TABLE AS "changed"
  FOR EACH STATEMENT EXECUTE FUNCTION "logSourceBooks"();
