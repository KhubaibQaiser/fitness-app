ALTER ROLE CURRENT_USER SET lock_timeout = '5s';
--> statement-breakpoint
ALTER ROLE CURRENT_USER SET statement_timeout = '20s';
--> statement-breakpoint
ALTER ROLE CURRENT_USER SET idle_in_transaction_session_timeout = '15s';
