-- AlterTable
ALTER TABLE "document_vault" ADD COLUMN     "file_size" INTEGER,
ADD COLUMN     "mime_type" TEXT,
ADD COLUMN     "storage_format" TEXT,
ADD COLUMN     "storage_object_id" TEXT,
ADD COLUMN     "storage_resource_type" TEXT,
ALTER COLUMN "document_url" DROP NOT NULL;
