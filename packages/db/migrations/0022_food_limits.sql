SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
UPDATE "foods" f
SET "max_units" = v.max_units, "updated_at" = now()
FROM (VALUES
  ('Chicken breast (skinless, cooked)', 'piece', 120, 3),
  ('Beef qeema (lean, cooked)', 'cup', 150, 3),
  ('Daal masoor (cooked)', 'cup', 200, 2),
  ('Daal chana (cooked)', 'cup', 200, 2),
  ('Roti (whole wheat)', 'roti', 40, 4),
  ('White rice (cooked)', 'cup', 160, 3),
  ('Brown rice (cooked)', 'cup', 195, 2.5),
  ('Egg (whole, boiled)', 'piece', 50, 3),
  ('Egg scrambled', 'serving', 100, 2),
  ('Omelette', 'omelette', 120, 2),
  ('Greek yogurt (plain)', 'cup', 245, 1.5),
  ('Granola yogurt bowl', 'bowl', 250, 1.5),
  ('Bran bread', 'slice', 35, 4),
  ('Black coffee', 'cup', 240, 2),
  ('Green tea', 'cup', 240, 2),
  ('Chai with stevia', 'cup', 200, 2),
  ('Milk (full fat)', 'glass', 250, 2),
  ('Paneer', 'cube', 30, 4),
  ('Chapli kebab', 'piece', 100, 3),
  ('Tilapia fillet (cooked)', 'fillet', 115, 3),
  ('Chicken karahi', 'serving', 200, 2),
  ('Aloo sabzi', 'serving', 150, 2),
  ('Bhindi masala', 'serving', 150, 2),
  ('Palak (cooked spinach)', 'serving', 150, 2),
  ('Kachumber salad', 'bowl', 120, 2),
  ('Banana', 'piece', 118, 2),
  ('Apple', 'piece', 180, 2),
  ('Almonds', 'handful', 28, 2),
  ('Peanut butter', 'tbsp', 16, 2),
  ('Olive oil', 'tbsp', 13.5, 2),
  ('Desi ghee', 'tsp', 4.2, 2),
  ('Oats (dry)', 'cup', 80, 2),
  ('Dates (khajoor)', 'piece', 7.1, 4)
) AS v(name, unit, grams, max_units)
WHERE f."source" = 'curated'
  AND f."name" = v.name
  AND f."max_units" IS NULL
  AND EXISTS (
    SELECT 1 FROM "food_serving_units" u
    WHERE u."food_id" = f."id" AND u."name" = v.unit AND u."grams" = v.grams
  )
  AND NOT EXISTS (
    SELECT 1 FROM "food_serving_units" u
    WHERE u."food_id" = f."id" AND (u."name" <> v.unit OR u."grams" <> v.grams)
  );
