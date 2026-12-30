/*
  Warnings:

  - A unique constraint covering the columns `[identity_hash]` on the table `kyc_checks` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "kyc_checks" ADD COLUMN     "identity_hash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "kyc_checks_identity_hash_key" ON "kyc_checks"("identity_hash");
