-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bank_account_name" TEXT,
ADD COLUMN     "bank_account_number" TEXT,
ADD COLUMN     "bank_code" TEXT,
ADD COLUMN     "bank_name" TEXT,
ADD COLUMN     "bank_verification_status" "VerificationStatus" DEFAULT 'pending',
ADD COLUMN     "bank_verified_at" TIMESTAMP(3),
ADD COLUMN     "paystack_recipient_code" TEXT,
ADD COLUMN     "paystack_subaccount_code" TEXT;

-- CreateTable
CREATE TABLE "user_bank_accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "bank_code" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_at" TIMESTAMP(3),
    "paystack_recipient_code" TEXT,
    "paystack_subaccount_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_bank_accounts_user_id_idx" ON "user_bank_accounts"("user_id");

-- CreateIndex
CREATE INDEX "user_bank_accounts_paystack_recipient_code_idx" ON "user_bank_accounts"("paystack_recipient_code");

-- CreateIndex
CREATE UNIQUE INDEX "user_bank_accounts_user_id_account_number_key" ON "user_bank_accounts"("user_id", "account_number");

-- AddForeignKey
ALTER TABLE "user_bank_accounts" ADD CONSTRAINT "user_bank_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
