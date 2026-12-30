-- CreateEnum
CREATE TYPE "KycVerificationMethod" AS ENUM ('identity_number', 'document');

-- CreateEnum
CREATE TYPE "KycDocumentPurpose" AS ENUM ('primary_identity', 'proof_of_address');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "kyc_verification_method" "KycVerificationMethod";

-- AlterTable
ALTER TABLE "verification_documents" ADD COLUMN     "document_purpose" "KycDocumentPurpose" NOT NULL DEFAULT 'primary_identity',
ADD COLUMN     "file_size" INTEGER,
ADD COLUMN     "mime_type" TEXT,
ADD COLUMN     "storage_format" TEXT,
ADD COLUMN     "storage_object_id" TEXT,
ADD COLUMN     "storage_resource_type" TEXT,
ALTER COLUMN "document_url" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "verification_documents_user_id_document_purpose_idx" ON "verification_documents"("user_id", "document_purpose");
