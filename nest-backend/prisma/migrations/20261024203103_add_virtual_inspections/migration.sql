-- CreateEnum
CREATE TYPE "InspectionStatus" AS ENUM ('requested', 'assigned', 'in_progress', 'submitted', 'revision_requested', 'approved', 'cancelled');

-- CreateEnum
CREATE TYPE "InspectionMediaType" AS ENUM ('photo', 'drone_photo', 'drone_video', 'photo_360');

-- CreateTable
CREATE TABLE "inspections" (
    "id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "requested_by" UUID,
    "inspector_id" UUID,
    "status" "InspectionStatus" NOT NULL DEFAULT 'requested',
    "scheduled_for" TIMESTAMP(3),
    "request_notes" TEXT,
    "revision_count" INTEGER NOT NULL DEFAULT 0,
    "checked_in_at" TIMESTAMP(3),
    "check_in_latitude" DOUBLE PRECISION,
    "check_in_longitude" DOUBLE PRECISION,
    "check_in_distance_m" DOUBLE PRECISION,
    "check_in_location_ok" BOOLEAN,
    "summary" TEXT,
    "condition_rating" INTEGER,
    "started_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inspection_media" (
    "id" UUID NOT NULL,
    "inspection_id" UUID NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "media_type" "InspectionMediaType" NOT NULL,
    "storage_object_id" TEXT NOT NULL,
    "storage_format" TEXT,
    "storage_resource_type" TEXT NOT NULL,
    "mime_type" TEXT,
    "file_size" INTEGER,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "altitude_m" DOUBLE PRECISION,
    "captured_at" TIMESTAMP(3) NOT NULL,
    "distance_from_property_m" DOUBLE PRECISION,
    "location_verified" BOOLEAN,
    "provider_uploaded_at" TIMESTAMP(3),
    "caption" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inspection_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inspection_status_history" (
    "id" UUID NOT NULL,
    "inspection_id" UUID NOT NULL,
    "from_status" "InspectionStatus",
    "to_status" "InspectionStatus" NOT NULL,
    "changed_by" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inspection_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inspections_property_id_idx" ON "inspections"("property_id");

-- CreateIndex
CREATE INDEX "inspections_requested_by_idx" ON "inspections"("requested_by");

-- CreateIndex
CREATE INDEX "inspections_inspector_id_status_idx" ON "inspections"("inspector_id", "status");

-- CreateIndex
CREATE INDEX "inspections_status_idx" ON "inspections"("status");

-- CreateIndex
CREATE INDEX "inspections_scheduled_for_idx" ON "inspections"("scheduled_for");

-- CreateIndex
CREATE UNIQUE INDEX "inspection_media_storage_object_id_key" ON "inspection_media"("storage_object_id");

-- CreateIndex
CREATE INDEX "inspection_media_inspection_id_idx" ON "inspection_media"("inspection_id");

-- CreateIndex
CREATE INDEX "inspection_media_inspection_id_media_type_idx" ON "inspection_media"("inspection_id", "media_type");

-- CreateIndex
CREATE INDEX "inspection_status_history_inspection_id_created_at_idx" ON "inspection_status_history"("inspection_id", "created_at");

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_inspector_id_fkey" FOREIGN KEY ("inspector_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspection_media" ADD CONSTRAINT "inspection_media_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspection_status_history" ADD CONSTRAINT "inspection_status_history_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
