/*
  Warnings:

  - A unique constraint covering the columns `[qr_token]` on the table `document_vault` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "document_vault" ADD COLUMN     "qr_token" TEXT,
ADD COLUMN     "verified_at" TIMESTAMP(3),
ADD COLUMN     "verified_by" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "document_vault_qr_token_key" ON "document_vault"("qr_token");
