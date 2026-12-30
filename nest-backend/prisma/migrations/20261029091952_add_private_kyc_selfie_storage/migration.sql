-- AlterTable
ALTER TABLE "verification_documents" ADD COLUMN     "selfie_file_size" INTEGER,
ADD COLUMN     "selfie_mime_type" TEXT,
ADD COLUMN     "selfie_storage_format" TEXT,
ADD COLUMN     "selfie_storage_object_id" TEXT,
ADD COLUMN     "selfie_storage_resource_type" TEXT;
