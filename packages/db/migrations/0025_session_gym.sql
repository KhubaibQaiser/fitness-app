SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "org_id" uuid;
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
--> statement-breakpoint
ALTER TABLE "sessions" VALIDATE CONSTRAINT "sessions_org_id_organizations_id_fk";
--> statement-breakpoint
-- allow index-not-concurrent: the migration tool runs in one transaction
CREATE INDEX "sessions_org_idx" ON "sessions" USING btree ("org_id");
