import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  addedWords,
  addFailure,
  keptLine,
  removedWords,
  removeFailure,
  snackAbout,
} from './plan-deck-snacks';

const lost = new ApiError(504, 'GATEWAY_TIMEOUT', 'x');
const dropped = new TypeError('Failed to fetch');

describe('what a new snack should come to', () => {
  it("is its share of the day in the plan it makes, as the server's", () => {
    expect(snackAbout(2544, 4)).toBe('204');
    expect(snackAbout(2000, 3)).toBe('240');
  });
});

describe('what is left over, in words (sheet 4)', () => {
  it('counts the options that kept their amounts; none says nothing', () => {
    expect(keptLine(0)).toBeNull();
    expect(keptLine(1)).toBe(
      '1 option could not be refitted. It kept its amounts and is marked out of range.',
    );
    expect(keptLine(3)).toBe(
      '3 options could not be refitted. They kept their amounts and are marked out of range.',
    );
  });
});

describe('what is said aloud', () => {
  it('a second snack says where it went and that the first one moved (O806)', () => {
    expect(addedWords({ mealCount: 5, isEmpty: false, kept: 3 })).toBe(
      'Snack added in the afternoon. The first snack is now the morning snack. 3 options could not be refitted.',
    );
  });
  it('a first snack is just added; an empty one says so', () => {
    expect(addedWords({ mealCount: 4, isEmpty: false, kept: 0 })).toBe('Snack added.');
    expect(addedWords({ mealCount: 4, isEmpty: true, kept: 0 })).toBe(
      'Snack added. This snack is empty.',
    );
  });
  it('a removal names the snack', () => {
    expect(removedWords('Morning snack', 1)).toBe(
      'Morning snack removed. 1 option could not be refitted.',
    );
  });
});

describe('a snack that was not added (sheet 5)', () => {
  it.each([
    [
      'never sent',
      dropped,
      false,
      "Couldn't add the snack",
      "Couldn't reach the server. Nothing was added.",
      false,
    ],
    [
      'no answer',
      dropped,
      true,
      'The snack may not have been added',
      'No answer came back. Try again to make sure.',
      true,
    ],
    [
      'a server error',
      new ApiError(500, 'INTERNAL', 'x'),
      true,
      'The snack may not have been added',
      'Something went wrong on the server. Try again to make sure.',
      true,
    ],
    [
      'a refusal',
      new ApiError(422, 'ALLERGEN_POSTCHECK_FAILED', 'x'),
      true,
      "Couldn't add the snack",
      'Something went wrong. Nothing was added.',
      false,
    ],
    [
      'new food rules',
      new ApiError(409, 'FOOD_RULES_CHANGED', 'x'),
      true,
      "Couldn't add the snack",
      "The client's food rules changed while the plan was being made. Try again.",
      false,
    ],
  ])('%s', (_name, cause, canHaveArrived, title, line, isUnsure) => {
    expect(addFailure(cause, canHaveArrived)).toEqual({ kind: 'failed', title, line, isUnsure });
  });
  it('a time limit that ran out is no answer', () => {
    expect(addFailure(lost, true)).toMatchObject({ isUnsure: true });
  });
  it.each(['PLAN_CHANGED', 'SNACK_LIMIT', 'MEAL_COUNT_UNKNOWN', 'PLAN_NOT_EDITABLE'])(
    'a plan that moved on is read again: %s',
    (code) => {
      expect(addFailure(new ApiError(409, code, 'x'), true)).toEqual({ kind: 'moved' });
    },
  );
});

describe('a snack that was not removed (sheet 7)', () => {
  it('says so in the question, and only an answer that never came is unsure', () => {
    expect(removeFailure(dropped, false)).toEqual({
      kind: 'failed',
      words: "The snack wasn't removed: couldn't reach the server.",
      isUnsure: false,
    });
    expect(removeFailure(dropped, true)).toEqual({
      kind: 'failed',
      words: 'The snack may not have been removed. Try again to make sure.',
      isUnsure: true,
    });
    expect(removeFailure(new ApiError(422, 'OTHER', 'x'), true)).toEqual({
      kind: 'failed',
      words: "The snack wasn't removed. Try again.",
      isUnsure: false,
    });
    expect(removeFailure(new ApiError(422, 'SNACK_NOT_FOUND', 'x'), true)).toEqual({
      kind: 'moved',
    });
  });
});
