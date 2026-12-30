-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('pending', 'verified', 'rejected', 'revoked');

-- AlterTable
ALTER TABLE "document_vault" ADD COLUMN     "status" "DocumentStatus" NOT NULL DEFAULT 'pending',
ADD COLUMN     "status_changed_at" TIMESTAMP(3),
ADD COLUMN     "status_changed_by" UUID,
ADD COLUMN     "status_reason" TEXT;

-- CreateIndex
CREATE INDEX "document_vault_status_idx" ON "document_vault"("status");
