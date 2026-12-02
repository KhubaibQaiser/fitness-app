ALTER TABLE "vitals" ADD COLUMN "replaces_id" uuid;
--> statement-breakpoint
ALTER TABLE "vitals" ADD CONSTRAINT "vitals_replaces_id_vitals_id_fk" FOREIGN KEY ("replaces_id") REFERENCES "public"."vitals"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "vitals_replaces_id_key" ON "vitals" USING btree ("replaces_id");
