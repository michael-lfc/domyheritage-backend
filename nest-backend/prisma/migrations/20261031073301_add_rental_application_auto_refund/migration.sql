-- CreateEnum
CREATE TYPE "RentalApplicationStatus" AS ENUM ('pending', 'approved', 'rejected', 'payment_pending', 'paid', 'cancelled');

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "paystack_refund_id" TEXT,
ADD COLUMN     "refund_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "refund_failure_reason" TEXT,
ADD COLUMN     "refund_processed_at" TIMESTAMP(3),
ADD COLUMN     "refund_requested_at" TIMESTAMP(3),
ADD COLUMN     "refund_status" TEXT,
ADD COLUMN     "rental_application_id" UUID;

-- CreateTable
CREATE TABLE "rental_applications" (
    "id" UUID NOT NULL,
    "applicant_id" UUID NOT NULL,
    "landlord_id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "listed_price" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" "RentalApplicationStatus" NOT NULL DEFAULT 'pending',
    "reviewed_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rental_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rental_applications_applicant_id_status_idx" ON "rental_applications"("applicant_id", "status");

-- CreateIndex
CREATE INDEX "rental_applications_landlord_id_status_idx" ON "rental_applications"("landlord_id", "status");

-- CreateIndex
CREATE INDEX "rental_applications_property_id_status_idx" ON "rental_applications"("property_id", "status");

-- CreateIndex
CREATE INDEX "transactions_rental_application_id_idx" ON "transactions"("rental_application_id");

-- AddForeignKey
ALTER TABLE "rental_applications" ADD CONSTRAINT "rental_applications_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rental_applications" ADD CONSTRAINT "rental_applications_landlord_id_fkey" FOREIGN KEY ("landlord_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rental_applications" ADD CONSTRAINT "rental_applications_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_rental_application_id_fkey" FOREIGN KEY ("rental_application_id") REFERENCES "rental_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
