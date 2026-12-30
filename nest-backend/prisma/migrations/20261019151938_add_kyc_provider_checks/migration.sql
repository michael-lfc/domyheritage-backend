-- CreateEnum
CREATE TYPE "KycCheckType" AS ENUM ('government_lookup', 'document_analysis', 'liveness', 'face_match', 'aml_screening', 'manual_review');

-- CreateEnum
CREATE TYPE "KycCheckStatus" AS ENUM ('pending', 'processing', 'passed', 'failed', 'inconclusive', 'skipped');

-- CreateTable
CREATE TABLE "kyc_checks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "verification_document_id" UUID,
    "type" "KycCheckType" NOT NULL,
    "status" "KycCheckStatus" NOT NULL DEFAULT 'pending',
    "provider" TEXT,
    "provider_reference" TEXT,
    "issuing_country" TEXT,
    "document_type" TEXT,
    "result" JSONB,
    "review_reason" TEXT,
    "reviewed_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kyc_checks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kyc_checks_user_id_type_status_idx" ON "kyc_checks"("user_id", "type", "status");

-- CreateIndex
CREATE INDEX "kyc_checks_verification_document_id_idx" ON "kyc_checks"("verification_document_id");

-- AddForeignKey
ALTER TABLE "kyc_checks" ADD CONSTRAINT "kyc_checks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_checks" ADD CONSTRAINT "kyc_checks_verification_document_id_fkey" FOREIGN KEY ("verification_document_id") REFERENCES "verification_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
