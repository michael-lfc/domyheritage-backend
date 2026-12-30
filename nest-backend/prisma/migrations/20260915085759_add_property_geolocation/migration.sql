-- AlterTable
ALTER TABLE "properties" ADD COLUMN     "formatted_address" TEXT,
ADD COLUMN     "google_place_id" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "properties_latitude_longitude_idx" ON "properties"("latitude", "longitude");
