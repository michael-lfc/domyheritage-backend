/*
  Warnings:

  - You are about to drop the `user_bank_accounts` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "user_bank_accounts" DROP CONSTRAINT "user_bank_accounts_user_id_fkey";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bank_address" TEXT,
ADD COLUMN     "bank_branch" TEXT,
ADD COLUMN     "bank_verification_attempts" INTEGER DEFAULT 0,
ADD COLUMN     "iban" TEXT,
ADD COLUMN     "last_bank_verification_request" TIMESTAMP(3),
ADD COLUMN     "swift_code" TEXT;

-- DropTable
DROP TABLE "user_bank_accounts";
