SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "idempotency_keys" DROP CONSTRAINT "idempotency_keys_pkey";
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ALTER COLUMN "response_status" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD COLUMN "org_id" uuid;
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD COLUMN "user_id" uuid;
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD COLUMN "claim_id" uuid;
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD COLUMN "claimed_until" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD COLUMN "saved_at" timestamp with time zone;
--> statement-breakpoint
-- allow index-not-concurrent: the migration tool runs in one transaction; rows live 24 hours
CREATE UNIQUE INDEX "idempotency_keys_caller_key" ON "idempotency_keys" USING btree ("org_id","user_id","key");
--> statement-breakpoint
-- allow index-not-concurrent: the migration tool runs in one transaction; rows live 24 hours
CREATE INDEX "idempotency_keys_key_idx" ON "idempotency_keys" USING btree ("key");
