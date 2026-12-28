-- CreateTable
CREATE TABLE "OpinionAgreement" (
    "id" TEXT NOT NULL,
    "responseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpinionAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OpinionAgreement_userId_idx" ON "OpinionAgreement"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OpinionAgreement_responseId_userId_key" ON "OpinionAgreement"("responseId", "userId");

-- AddForeignKey
ALTER TABLE "OpinionAgreement" ADD CONSTRAINT "OpinionAgreement_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "OpinionResponse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionAgreement" ADD CONSTRAINT "OpinionAgreement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

