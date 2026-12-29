SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
UPDATE "foods"
SET "food_group" = 'protein', "updated_at" = now()
WHERE "source" = 'curated' AND "name" = 'Paneer' AND "food_group" = 'dairy';
--> statement-breakpoint
-- A new database has no organization yet: the seed adds tofu there, with the other foods.
WITH tofu AS (
  INSERT INTO "foods" (
    "id", "source", "name", "food_group", "cuisine_tags", "allergen_tags", "allowed_slots",
    "dietary_flags", "per_100g", "cost_tier", "prep_time_min", "max_units", "verified",
    "created_at", "updated_at"
  )
  SELECT
    gen_random_uuid(), 'curated', 'Tofu (firm)', 'protein', ARRAY['general']::text[],
    ARRAY['soy']::text[], ARRAY['lunch','dinner']::text[],
    '{"halalStatus":"HALAL","vegetarian":true,"vegan":true}'::jsonb,
    '{"kcal":144,"proteinG":17.3,"fatG":8.72,"carbsG":2.78,"fiberG":2.3}'::jsonb,
    1, 10, 2, false, now(), now()
  WHERE EXISTS (SELECT 1 FROM "organizations")
    AND NOT EXISTS (
      SELECT 1 FROM "foods" WHERE "source" = 'curated' AND "name" = 'Tofu (firm)'
    )
  RETURNING "id"
)
INSERT INTO "food_serving_units" ("id", "food_id", "name", "grams")
SELECT gen_random_uuid(), tofu."id", 'serving', 126 FROM tofu;
