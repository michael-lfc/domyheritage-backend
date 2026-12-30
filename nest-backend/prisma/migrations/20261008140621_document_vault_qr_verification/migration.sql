-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentType" ADD VALUE 'governors_consent';
ALTER TYPE "DocumentType" ADD VALUE 'allocation_letter';
ALTER TYPE "DocumentType" ADD VALUE 'registered_title';
ALTER TYPE "DocumentType" ADD VALUE 'proof_of_payment';
ALTER TYPE "DocumentType" ADD VALUE 'proof_of_funds';
ALTER TYPE "DocumentType" ADD VALUE 'identification_document';
ALTER TYPE "DocumentType" ADD VALUE 'signed_agreement';
ALTER TYPE "DocumentType" ADD VALUE 'application_document';
ALTER TYPE "DocumentType" ADD VALUE 'transaction_receipt';
