-- AlterTable
ALTER TABLE "properties" ADD COLUMN     "country_code" VARCHAR(2) NOT NULL DEFAULT 'NG';

-- CreateIndex
CREATE INDEX "properties_country_code_idx" ON "properties"("country_code");

-- CreateIndex
CREATE INDEX "properties_country_code_latitude_longitude_idx" ON "properties"("country_code", "latitude", "longitude");
