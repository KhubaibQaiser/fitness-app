import type { PlanDrift, PlanItem, PlanVersion } from '@gymos/contracts';

export const draftVersion = (over: Partial<PlanVersion> = {}): PlanVersion => ({
  id: 'p1',
  version: 1,
  title: null,
  status: 'DRAFT',
  targets: { kcal: 2000, proteinG: 120, fatG: 70, carbsG: 220, fiberG: 30 },
  publishedAt: null,
  clientId: 'c1',
  generationId: null,
  createdAt: '2026-12-01T09:00:00Z',
  mealCount: null,
  checkIn: null,
  startedFrom: null,
  ...over,
});

export const uncheckedDrift = (over: Partial<PlanDrift> = {}): PlanDrift => ({
  planId: 'p1',
  kcalTolerancePct: 5,
  macroTolerancePct: 5,
  options: [],
  optionsInRange: 0,
  allergens: { solvedWith: [], checkedAgainst: [], conflicts: [] },
  ruleConflicts: [],
  ...over,
});

export const draftItem = (day: number): PlanItem => ({
  id: `i${day}`,
  day,
  mealIndex: 1,
  mealSlot: 'lunch',
  mealName: 'Lunch',
  foodId: 'f1',
  foodName: 'Rice',
  portionGrams: 100,
  unit: { name: 'g', grams: 1, step: 10, max: null, maxGrams: null },
  amount: 100,
  macros: { kcal: 120, proteinG: 3, fatG: 0, carbsG: 27 },
  macrosSource: 'food_db',
  prepNotes: null,
  position: 0,
});
