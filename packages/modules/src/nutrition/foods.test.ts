import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import { brokenFoodRule } from './dietary';
import { candidatesForRestrictions, listFoods } from './foods';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let chickenId: string;
let daalId: string;
let eggId: string;

const manifest = tenantManifestSchema.parse({
  version: 1,
  slug: 'foods-test',
  name: 'Foods Test',
  branding: { appName: 'Test', colors: { primary: '#000000', accent: '#000000' } },
  locales: { default: 'en', enabled: ['en'] },
  currency: 'PKR',
  units: 'metric',
  aiConfig: {},
});

beforeAll(async () => {
  const client = new PGlite();
  const pglite = drizzle(client, { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  await seed(db, {});

  const [chicken] = await db
    .select({ id: s.foods.id })
    .from(s.foods)
    .where(eq(s.foods.name, 'Chicken breast (skinless, cooked)'))
    .limit(1);
  const [daal] = await db
    .select({ id: s.foods.id })
    .from(s.foods)
    .where(eq(s.foods.name, 'Daal masoor (cooked)'))
    .limit(1);
  const [egg] = await db
    .select({ id: s.foods.id })
    .from(s.foods)
    .where(eq(s.foods.name, 'Egg (whole, boiled)'))
    .limit(1);
  if (!chicken || !daal || !egg) throw new Error('seed fixture missing an expected food');
  chickenId = chicken.id;
  daalId = daal.id;
  eggId = egg.id;
});

describe('D6 smoke test — candidatesForRestrictions positive preferences', () => {
  it('ranks a preferred food above an equivalent unpreferred one in the same group', async () => {
    const withPreference = await candidatesForRestrictions(
      db,
      [{ type: 'PREFERRED', code: `preferred:${daalId}` }],
      manifest,
    );
    const daal = withPreference.find((f) => f.id === daalId);
    const chicken = withPreference.find((f) => f.id === chickenId);
    expect(daal?.rankScore ?? 0).toBeGreaterThan(chicken?.rankScore ?? 0);
  });

  it('leaves out a disliked food, and a stored dislike that names no food changes nothing', async () => {
    const ids = async (...codes: string[]) =>
      (
        await candidatesForRestrictions(
          db,
          codes.map((code) => ({ type: 'DISLIKE', code })),
          manifest,
        )
      ).map((f) => f.id);
    const all = await ids();
    expect(await ids('dislike:okra')).toEqual(all);
    const bare = eggId.replaceAll('-', '');
    const spellings = [eggId, eggId.toUpperCase(), `{${eggId}}`, bare, `{${bare.toUpperCase()}}`];
    for (const spelling of spellings) {
      expect(await ids(`dislike:${spelling}`), spelling).toEqual(all.filter((id) => id !== eggId));
    }
  });

  it('never lets a preference override a hard allergen exclusion for the same food', async () => {
    const result = await candidatesForRestrictions(
      db,
      [
        { type: 'ALLERGY_SEVERE', code: 'allergen:egg' },
        { type: 'PREFERRED', code: `preferred:${eggId}` },
      ],
      manifest,
    );
    expect(result.some((f) => f.id === eggId)).toBe(false); // still excluded — preference is not a bypass
  });

  it('a preference with no learned per-slot ranking still boosts the flat rankScore', async () => {
    const withPreference = await candidatesForRestrictions(
      db,
      [{ type: 'PREFERRED', code: `preferred:${chickenId}` }],
      manifest,
    );
    const withoutPreference = await candidatesForRestrictions(db, [], manifest);
    const preferredChicken = withPreference.find((f) => f.id === chickenId);
    const plainChicken = withoutPreference.find((f) => f.id === chickenId);
    expect(preferredChicken?.rankScore ?? 0).toBeGreaterThan(plainChicken?.rankScore ?? 0);
  });
});

describe('tofu and paneer', () => {
  const offered = async (...restrictions: Parameters<typeof candidatesForRestrictions>[1]) => {
    const foods = await candidatesForRestrictions(db, restrictions, manifest);
    return foods.map((f) => f.name).filter((name) => ['Tofu (firm)', 'Paneer'].includes(name));
  };

  it.each<[string, Parameters<typeof candidatesForRestrictions>[1], string[]]>([
    ['anyone', [], ['Paneer', 'Tofu (firm)']],
    ['a soy allergy', [{ type: 'ALLERGY_SEVERE', code: 'allergen:soy' }], ['Paneer']],
    ['a soy intolerance', [{ type: 'INTOLERANCE', code: 'allergen:soy' }], ['Paneer']],
    ['a milk allergy', [{ type: 'ALLERGY_SEVERE', code: 'allergen:milk' }], ['Tofu (firm)']],
    ['a vegan', [{ type: 'RELIGIOUS', code: 'religious:vegan' }], ['Tofu (firm)']],
    [
      'a halal vegetarian',
      [
        { type: 'RELIGIOUS', code: 'religious:halal' },
        { type: 'RELIGIOUS', code: 'religious:vegetarian' },
      ],
      ['Paneer', 'Tofu (firm)'],
    ],
    [
      'a vegan with a soy allergy',
      [
        { type: 'RELIGIOUS', code: 'religious:vegan' },
        { type: 'ALLERGY_SEVERE', code: 'allergen:soy' },
      ],
      [],
    ],
  ])('are offered as they should be to %s', async (_, restrictions, names) => {
    expect((await offered(...restrictions)).sort()).toEqual(names);
  });

  it('can both be the main protein of lunch and dinner', async () => {
    const foods = await candidatesForRestrictions(db, [], manifest);
    for (const name of ['Tofu (firm)', 'Paneer'])
      expect(foods.find((f) => f.name === name)).toMatchObject({
        foodGroup: 'protein',
        allowedSlots: ['lunch', 'dinner'],
      });
  });
});

describe('brokenFoodRule', () => {
  const flags = { halalStatus: 'HALAL', vegetarian: true, vegan: true } as const;
  const rules = (...codes: string[]) => codes.map((code) => ({ code: `religious:${code}` }));

  it.each([
    ['halal', { ...flags, halalStatus: 'HARAM' }],
    ['halal', { ...flags, halalStatus: 'QUESTIONABLE' }],
    ['halal', { ...flags, halalStatus: 'NA' }],
    ['vegetarian', { ...flags, vegetarian: false }],
    ['vegan', { ...flags, vegan: false }],
    ['no_beef', { ...flags, containsBeef: true }],
    ['no_pork', { ...flags, containsPork: true }],
    ['no_alcohol', { ...flags, containsAlcohol: true }],
  ] as const)('names %s for %o, and only when the client has the rule', (rule, dietaryFlags) => {
    expect(brokenFoodRule({ dietaryFlags }, rules(rule))).toBe(rule);
    expect(brokenFoodRule({ dietaryFlags }, [])).toBeNull();
    expect(brokenFoodRule({ dietaryFlags: flags }, rules(rule))).toBeNull();
  });

  it('leaves a disliked food and an allergen to their own checks', () => {
    const others = [{ code: `dislike:${crypto.randomUUID()}` }, { code: 'allergen:egg' }];
    expect(brokenFoodRule({ dietaryFlags: flags }, others)).toBeNull();
  });

  it('agrees with the filter plan making uses, unrecorded values included', async () => {
    const [template] = await db.select().from(s.foods).where(eq(s.foods.id, daalId));
    if (!template) throw new Error('seed has no daal');
    const base = { ...template, costTier: 1, prepTimeMin: 0, allergenTags: [] };
    const cases = [
      sql`'{}'::jsonb`,
      sql`'{"halalStatus":null,"vegetarian":null,"vegan":null,"containsPork":null}'::jsonb`,
      { halalStatus: 'HALAL' as const },
      { halalStatus: 'HARAM' as const, containsPork: true },
      { halalStatus: 'QUESTIONABLE' as const, vegetarian: true },
      { halalStatus: 'NA' as const, vegetarian: true, vegan: true, containsAlcohol: true },
      { halalStatus: 'HALAL' as const, containsBeef: true },
    ];
    await db.insert(s.foods).values(
      cases.map((dietaryFlags, i) => ({
        ...base,
        id: crypto.randomUUID(),
        name: `Rule case ${i}`,
        dietaryFlags,
      })),
    );
    const eligible = new Set((await candidatesForRestrictions(db, [], manifest)).map((f) => f.id));
    const foods = (await db.select().from(s.foods)).filter((f) => eligible.has(f.id));
    expect(foods.length).toBeGreaterThan(cases.length);
    for (const rule of ['halal', 'vegetarian', 'vegan', 'no_beef', 'no_pork', 'no_alcohol']) {
      const restriction = { type: 'RELIGIOUS' as const, code: `religious:${rule}` };
      const planMaking = await candidatesForRestrictions(db, [restriction], manifest);
      const byHand = foods.filter((f) => brokenFoodRule(f, [restriction]) === null);
      expect(byHand.map((f) => f.name).sort()).toEqual(planMaking.map((f) => f.name).sort());
    }
  });

  it('marks the foods of a list only when it is given restrictions', async () => {
    const plain = await listFoods(db, { q: 'Rule case' });
    expect(plain.every((f) => !('brokenRule' in f))).toBe(true);
    const marked = await listFoods(db, { q: 'Rule case', restrictions: rules('halal') });
    expect(marked.map((f) => [f.name, f.brokenRule])).toEqual([
      ['Rule case 0', 'halal'],
      ['Rule case 1', 'halal'],
      ['Rule case 2', null],
      ['Rule case 3', 'halal'],
      ['Rule case 4', 'halal'],
      ['Rule case 5', 'halal'],
      ['Rule case 6', null],
    ]);
  });
});
