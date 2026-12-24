import { describe, expect, it } from 'vitest';
import { ApiError, type CheckIn, type PlanDiffEntry } from '@gymos/contracts';
import {
  alreadySavedFailure,
  applyFailure,
  diffRows,
  savedBefore,
  saveFailure,
  settleApply,
} from './check-in-outcomes';

describe('a save that failed (design 5.12)', () => {
  it('offline when pressed', () => {
    expect(saveFailure(null, 'form', true)).toEqual({
      title: "You're offline.",
      sentence: 'Nothing was lost. Try again when you are back online.',
    });
  });

  it.each([
    ['the connection dropped', new TypeError('Failed to fetch')],
    ['the time ran out', new DOMException('signal timed out', 'TimeoutError')],
    ['a gateway answered 502', new ApiError(502, 'UNKNOWN', 'Bad Gateway')],
    ['a gateway answered 504', new ApiError(504, 'UNKNOWN', 'Gateway Timeout')],
  ])('no answer (%s): it may be saved, on the form and on Edit inputs (O577)', (_name, error) => {
    for (const mode of ['form', 'edit'] as const)
      expect(saveFailure(error, mode, false)).toEqual({
        title: "The server didn't answer.",
        sentence: 'The check-in may be saved.',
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

  it.each([500, 503])('a %i says what went wrong and that it may be saved (O587)', (status) => {
    for (const mode of ['form', 'edit'] as const)
      expect(saveFailure(new ApiError(status, 'INTERNAL', 'Internal error'), mode, false)).toEqual({
        title: 'Something went wrong on the server.',
        sentence: 'The check-in may be saved.',
      });
  });

  it('another refusal keeps the input and says the save did not happen', () => {
    expect(saveFailure(new ApiError(429, 'TOO_MANY', 'x'), 'form', false)).toEqual({
      title: "The check-in wasn't saved.",
      sentence: "The server didn't save it. Everything you entered is still here.",
    });
  });

  describe('after a save that may be saved (O587)', () => {
    const lost = saveFailure(new TypeError('Failed to fetch'), 'form', false);

    it.each([
      ['a 401', new ApiError(401, 'AUTH_REQUIRED', 'x'), false],
      ['a 429', new ApiError(429, 'TOO_MANY', 'x'), false],
      ['a press while offline', null, true],
    ])('%s keeps those words', (_name, error, offline) => {
      expect(saveFailure(error, 'form', offline, lost)).toEqual(lost);
      expect(saveFailure(error, 'form', offline, alreadySavedFailure('d1'))).toEqual(
        alreadySavedFailure('d1'),
      );
    });

    it('a 422 shows its reason, and a new 500 its own words', () => {
      const refused = new ApiError(422, 'X', 'Check-in cannot be completed');
      expect(saveFailure(refused, 'form', false, lost).title).toBe('Check-in cannot be completed');
      expect(saveFailure(new ApiError(500, 'INTERNAL', 'x'), 'form', false, lost).title).toBe(
        'Something went wrong on the server.',
      );
    });

    it('a refusal before it does not stick', () => {
      const refused = saveFailure(new ApiError(429, 'TOO_MANY', 'x'), 'form', false);
      expect(saveFailure(null, 'form', true, refused).title).toBe("You're offline.");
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
    expect(applyFailure(new ApiError(404, 'NOT_FOUND', 'x'))).toBe(
      'Adjustment generation failed. The verdict is saved and the plan is unchanged.',
    );
  });

  it.each([500, 503])('a %i: a new draft may be ready (O587)', (status) => {
    expect(applyFailure(new ApiError(status, 'INTERNAL', 'x'))).toBe(
      'Something went wrong on the server. A new draft may be ready. Look at the plan before you try again.',
    );
  });

  it.each([401, 429])('a %i after a lost Apply keeps those words (O587)', (status) => {
    const lost = applyFailure(new TypeError('Failed to fetch'));
    expect(applyFailure(new ApiError(status, 'X', 'x'), lost)).toBe(lost);
  });

  it.each([
    ['the connection dropped', new TypeError('Failed to fetch')],
    ['the time ran out', new DOMException('signal timed out', 'TimeoutError')],
    ['a gateway answered 502', new ApiError(502, 'UNKNOWN', 'Bad Gateway')],
    ['a gateway answered 504', new ApiError(504, 'UNKNOWN', 'Gateway Timeout')],
  ])('no answer (%s): a new draft may be ready (O577)', (_name, error) => {
    expect(applyFailure(error)).toBe(
      "The server didn't answer. A new draft may be ready. Look at the plan before you try again.",
    );
  });

  it("says the client's food rules changed and that the check-in is saved (O530)", () => {
    expect(
      applyFailure(
        new ApiError(
          409,
          'FOOD_RULES_CHANGED',
          "The client's food rules changed while the plan was being made. Try again",
        ),
      ),
    ).toBe(
      "The client's food rules changed while the plan was being made. The check-in is saved. Try again.",
    );
  });

  it('reads the diff as one row per change, with the options it happens in', () => {
    const e = (option: number, over: Partial<PlanDiffEntry> = {}): PlanDiffEntry => ({
      mealIndex: 1,
      option,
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
          mealIndex: 1,
          option: 3,
          slot: 'lunch',
          foodId: 'f2',
          foodName: 'Dal',
          kind: 'added',
          toGrams: 80,
          kcalDelta: 90,
        },
      ]),
    ).toEqual([
      { what: 'Rice, lunch: ', change: '180 g → 140 g', days: ' in 2 options' },
      { what: 'Dal, lunch: ', change: 'added', days: ' in 1 option' },
    ]);
  });
});

describe('an Apply answer lands only on the check-in it was asked for (fix round 1, item 3)', () => {
  const result = { plan: { version: 3 } };

  it('lands when the same check-in is still shown after the follow-up pause', async () => {
    expect(await settleApply('a', result, () => 'a', Promise.resolve())).toBe(result);
  });

  it('is dropped when Earlier or Later moved away before the answer', async () => {
    expect(await settleApply('a', result, () => 'b', Promise.resolve())).toBeNull();
  });

  it('is dropped when the check-in changed during the follow-up pause', async () => {
    let shown = 'a';
    const pause = Promise.resolve().then(() => {
      shown = 'b';
    });
    expect(await settleApply('a', result, () => shown, pause)).toBeNull();
  });
});

const row = (id: string, status: CheckIn['status']): CheckIn => ({
  id,
  clientId: 'k',
  goalId: 'g',
  scheduledFor: '2026-12-01',
  completedAt: null,
  vitalsId: null,
  adherenceRating: null,
  coachNotes: null,
  engineOutput: null,
  status,
});

describe('a retry after a lost response (fix round 1, item 4)', () => {
  it('names the due check-in when it now shows as completed', () => {
    expect(savedBefore('d1', [row('d1', 'COMPLETED'), row('d2', 'DUE')])).toBe('d1');
  });

  it('is null while the check-in is still due, or there was none', () => {
    expect(savedBefore('d1', [row('d1', 'DUE')])).toBeNull();
    expect(savedBefore(null, [row('d1', 'COMPLETED')])).toBeNull();
    expect(savedBefore('d1', [])).toBeNull();
  });

  it('says it may already be saved and offers to open it', () => {
    expect(alreadySavedFailure('d1')).toEqual({
      title: 'This check-in may already be saved.',
      sentence: 'It shows as done now. Open it to see the verdict.',
      open: 'd1',
    });
  });
});
