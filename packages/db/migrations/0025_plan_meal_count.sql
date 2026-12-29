SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "meal_plans" ADD COLUMN "meal_count" smallint;
--> statement-breakpoint
ALTER TABLE "meal_plans" ADD CONSTRAINT "meal_plans_meal_count_check" CHECK ("meal_count" BETWEEN 3 AND 5) NOT VALID;
--> statement-breakpoint
ALTER TABLE "meal_plans" VALIDATE CONSTRAINT "meal_plans_meal_count_check";
