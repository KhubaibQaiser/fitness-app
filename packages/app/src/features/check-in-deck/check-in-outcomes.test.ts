import { describe, expect, it } from 'vitest';
import { ApiError, type PlanDiffEntry } from '@gymos/contracts';
import { applyFailure, diffRows, saveFailure } from './check-in-outcomes';

describe('a save that failed (design 5.12)', () => {
  it('offline when pressed', () => {
    expect(saveFailure(new TypeError('Failed to fetch'), 'form', true)).toEqual({
      title: "You're offline.",
      sentence: 'Nothing was lost. Try again when you are back online.',
    });
  });

  it('the connection dropped', () => {
    expect(saveFailure(new TypeError('Failed to fetch'), 'form', false)).toEqual({
      title: "The check-in wasn't saved.",
      sentence: 'The connection dropped. Everything you entered is still here.',
    });
  });

  it("the server refused it: the server's title, and the reason on the form", () => {
    const refused = new ApiError(422, 'NO_DUE_CHECKIN', 'Check-in cannot be completed');
    expect(saveFailure(refused, 'form', false)).toEqual({
      title: 'Check-in cannot be completed',
      sentence:
        'There is no due check-in or active goal for this client. Everything you entered is still here.',
    });
    const rerun = new ApiError(422, 'X', 'Check-in cannot be updated');
    expect(saveFailure(rerun, 'edit', false)).toEqual({
      title: 'Check-in cannot be updated',
      sentence: 'Everything you entered is still here.',
    });
  });

  it('any other server answer keeps the input and says the save did not happen', () => {
    expect(saveFailure(new ApiError(500, 'INTERNAL', 'Internal error'), 'form', false)).toEqual({
      title: "The check-in wasn't saved.",
      sentence: "The server didn't save it. Everything you entered is still here.",
    });
  });
});

describe('Apply (design 5.16)', () => {
  it("leads with the server's first sentence", () => {
    expect(
      applyFailure(new ApiError(429, 'QUOTA_EXCEEDED', 'Monthly plan generation quota exceeded')),
    ).toBe(
      'Monthly plan generation quota exceeded. The verdict is saved and the plan is unchanged.',
    );
    expect(applyFailure(new TypeError('Failed to fetch'))).toBe(
      'Adjustment generation failed. The verdict is saved and the plan is unchanged.',
    );
  });

  it('reads the diff as one row per change, with the days it happens on', () => {
    const e = (day: number, over: Partial<PlanDiffEntry> = {}): PlanDiffEntry => ({
      day,
      slot: 'lunch',
      foodId: 'f1',
      foodName: 'Rice',
      kind: 'portion',
      fromGrams: 180,
      toGrams: 140,
      kcalDelta: -52,
      ...over,
    });
    expect(
      diffRows([
        e(1),
        e(2),
        {
          day: 3,
          slot: 'lunch',
          foodId: 'f2',
          foodName: 'Dal',
          kind: 'added',
          toGrams: 80,
          kcalDelta: 90,
        },
      ]),
    ).toEqual([
      { what: 'Rice, lunch: ', change: '180 g → 140 g', days: ' on 2 days' },
      { what: 'Dal, lunch: ', change: 'added', days: ' on 1 day' },
    ]);
  });
});
