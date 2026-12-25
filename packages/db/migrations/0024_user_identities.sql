SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TYPE "public"."identity_provider" AS ENUM('google');
--> statement-breakpoint
CREATE TABLE "user_identities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" "identity_provider" NOT NULL,
	"issuer" text NOT NULL,
	"subject" text NOT NULL,
	"email_at_link" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_identities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "user_identities_google_issuer" CHECK ("provider" <> 'google' OR "issuer" = 'https://accounts.google.com')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "user_identities_issuer_subject_uq" ON "user_identities" USING btree ("issuer","subject");
--> statement-breakpoint
CREATE UNIQUE INDEX "user_identities_user_provider_uq" ON "user_identities" USING btree ("user_id","provider");
--> statement-breakpoint
-- ADR-0029 T6a: sign-in reads this table by (issuer, subject) before any organisation is known, so its policy
-- cannot be scoped by organisation. With no policy yet, only the owner role reads it: T6a adds one before T6b.
ALTER TABLE "user_identities" ENABLE ROW LEVEL SECURITY;
