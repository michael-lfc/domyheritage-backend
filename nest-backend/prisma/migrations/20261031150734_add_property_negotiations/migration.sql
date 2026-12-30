-- CreateEnum
CREATE TYPE "NegotiationStatus" AS ENUM ('open', 'agreed', 'closed');

-- AlterTable
ALTER TABLE "offers" ADD COLUMN     "negotiation_id" UUID,
ADD COLUMN     "parent_offer_id" UUID;

-- AlterTable
ALTER TABLE "rental_applications" ADD COLUMN     "negotiation_id" UUID;

-- CreateTable
CREATE TABLE "property_negotiations" (
    "id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "landlord_id" UUID NOT NULL,
    "status" "NegotiationStatus" NOT NULL DEFAULT 'open',
    "agreed_amount" DECIMAL(18,2),
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "agreed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "property_negotiations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "negotiation_messages" (
    "id" UUID NOT NULL,
    "negotiation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),

    CONSTRAINT "negotiation_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "property_negotiations_tenant_id_status_idx" ON "property_negotiations"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "property_negotiations_landlord_id_status_idx" ON "property_negotiations"("landlord_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "property_negotiations_property_id_tenant_id_key" ON "property_negotiations"("property_id", "tenant_id");

-- CreateIndex
CREATE INDEX "negotiation_messages_negotiation_id_created_at_idx" ON "negotiation_messages"("negotiation_id", "created_at");

-- CreateIndex
CREATE INDEX "negotiation_messages_sender_id_read_at_idx" ON "negotiation_messages"("sender_id", "read_at");

-- CreateIndex
CREATE INDEX "offers_negotiation_id_status_idx" ON "offers"("negotiation_id", "status");

-- CreateIndex
CREATE INDEX "offers_parent_offer_id_idx" ON "offers"("parent_offer_id");

-- CreateIndex
CREATE INDEX "rental_applications_negotiation_id_idx" ON "rental_applications"("negotiation_id");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_negotiation_id_fkey" FOREIGN KEY ("negotiation_id") REFERENCES "property_negotiations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_parent_offer_id_fkey" FOREIGN KEY ("parent_offer_id") REFERENCES "offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_negotiations" ADD CONSTRAINT "property_negotiations_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_negotiations" ADD CONSTRAINT "property_negotiations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_negotiations" ADD CONSTRAINT "property_negotiations_landlord_id_fkey" FOREIGN KEY ("landlord_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "negotiation_messages" ADD CONSTRAINT "negotiation_messages_negotiation_id_fkey" FOREIGN KEY ("negotiation_id") REFERENCES "property_negotiations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "negotiation_messages" ADD CONSTRAINT "negotiation_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rental_applications" ADD CONSTRAINT "rental_applications_negotiation_id_fkey" FOREIGN KEY ("negotiation_id") REFERENCES "property_negotiations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
