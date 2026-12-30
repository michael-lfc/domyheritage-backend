-- CreateTable
CREATE TABLE "security_activity" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "description" TEXT NOT NULL,
    "ip_address" INET,
    "user_agent" TEXT,
    "session_id" UUID,
    "metadata" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "security_activity_user_id_occurred_at_idx" ON "security_activity"("user_id", "occurred_at");

-- CreateIndex
CREATE INDEX "security_activity_user_id_event_type_occurred_at_idx" ON "security_activity"("user_id", "event_type", "occurred_at");

-- AddForeignKey
ALTER TABLE "security_activity" ADD CONSTRAINT "security_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
