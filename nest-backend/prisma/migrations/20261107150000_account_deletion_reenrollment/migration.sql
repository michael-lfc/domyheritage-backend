-- DropIndex
DROP INDEX "deleted_emails_email_key";

-- AlterTable
ALTER TABLE "audit_logs" ALTER COLUMN "admin_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "retained_identities" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "identity_hash" TEXT NOT NULL,
    "last4" TEXT,
    "kyc_check_id" UUID,
    "retained_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retained_identities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "retained_identities_identity_hash_idx" ON "retained_identities"("identity_hash");

-- CreateIndex
CREATE INDEX "retained_identities_user_id_idx" ON "retained_identities"("user_id");

-- AddForeignKey
ALTER TABLE "retained_identities" ADD CONSTRAINT "retained_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

