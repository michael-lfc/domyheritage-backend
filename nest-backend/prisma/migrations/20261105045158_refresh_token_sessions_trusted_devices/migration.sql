-- API_026: Active Sessions & Trusted Devices

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

ALTER TABLE "refresh_tokens"
  ADD COLUMN IF NOT EXISTS "session_id" UUID,
  ADD COLUMN IF NOT EXISTS "device_name" TEXT,
  ADD COLUMN IF NOT EXISTS "user_agent" TEXT,
  ADD COLUMN IF NOT EXISTS "ip_address" INET,
  ADD COLUMN IF NOT EXISTS "is_trusted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "last_used_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "revoked_at" TIMESTAMP(3);

UPDATE "refresh_tokens"
SET "session_id" = gen_random_uuid()
WHERE "session_id" IS NULL;

UPDATE "refresh_tokens"
SET "last_used_at" = "created_at"
WHERE "last_used_at" IS NULL;

ALTER TABLE "refresh_tokens"
  ALTER COLUMN "session_id" SET NOT NULL,
  ALTER COLUMN "last_used_at" SET NOT NULL;

ALTER TABLE "refresh_tokens"
  ALTER COLUMN "session_id" SET DEFAULT gen_random_uuid(),
  ALTER COLUMN "last_used_at" SET DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_session_id_idx"
  ON "refresh_tokens"("user_id", "session_id");

CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_expires_at_idx"
  ON "refresh_tokens"("user_id", "expires_at");

CREATE INDEX IF NOT EXISTS "refresh_tokens_expires_at_idx"
  ON "refresh_tokens"("expires_at");

CREATE UNIQUE INDEX IF NOT EXISTS "refresh_tokens_token_hash_key"
  ON "refresh_tokens"("token_hash");
