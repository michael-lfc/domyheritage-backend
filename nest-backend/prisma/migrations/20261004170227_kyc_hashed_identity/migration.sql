/*
  Warnings:

  - A unique constraint covering the columns `[bvn_hash]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[nin_hash]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bvn_hash" TEXT,
ADD COLUMN     "bvn_last4" TEXT,
ADD COLUMN     "nin_hash" TEXT,
ADD COLUMN     "nin_last4" TEXT;

-- AlterTable
ALTER TABLE "verification_documents" ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "users_bvn_hash_key" ON "users"("bvn_hash");

-- CreateIndex
CREATE UNIQUE INDEX "users_nin_hash_key" ON "users"("nin_hash");
