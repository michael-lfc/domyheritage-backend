-- CreateEnum
CREATE TYPE "PropertyValuationSource" AS ENUM ('owner_estimate', 'professional_valuation', 'sale_price');

-- CreateEnum
CREATE TYPE "PropertyExpenseCategory" AS ENUM ('maintenance', 'property_tax', 'insurance', 'agency_fee', 'utilities', 'service_charge', 'legal', 'other');

-- CreateTable
CREATE TABLE "property_valuations" (
    "id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "value" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "valued_on" DATE NOT NULL,
    "source" "PropertyValuationSource" NOT NULL,
    "notes" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_valuations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_expenses" (
    "id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "category" "PropertyExpenseCategory" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "incurred_on" DATE NOT NULL,
    "description" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_income" (
    "id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "received_on" DATE NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "tenant_name" TEXT,
    "notes" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_income_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "property_valuations_property_id_valued_on_idx" ON "property_valuations"("property_id", "valued_on");

-- CreateIndex
CREATE INDEX "property_valuations_property_id_currency_idx" ON "property_valuations"("property_id", "currency");

-- CreateIndex
CREATE INDEX "property_expenses_property_id_incurred_on_idx" ON "property_expenses"("property_id", "incurred_on");

-- CreateIndex
CREATE INDEX "property_expenses_property_id_currency_idx" ON "property_expenses"("property_id", "currency");

-- CreateIndex
CREATE INDEX "property_income_property_id_received_on_idx" ON "property_income"("property_id", "received_on");

-- CreateIndex
CREATE INDEX "property_income_property_id_period_start_period_end_idx" ON "property_income"("property_id", "period_start", "period_end");

-- CreateIndex
CREATE INDEX "property_income_property_id_currency_idx" ON "property_income"("property_id", "currency");

-- AddForeignKey
ALTER TABLE "property_valuations" ADD CONSTRAINT "property_valuations_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_expenses" ADD CONSTRAINT "property_expenses_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_income" ADD CONSTRAINT "property_income_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
