import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import {
  toolsBadFields,
  toolsBody,
  toolsGroupError,
  toolsInUnits,
  toolsValues,
  type ToolsFieldId,
  type ToolsFieldValues,
} from './tools-fields';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };
const OK: ToolsFieldValues = {
  weight: '75',
  age: '30',
  heightCm: '175',
  heightFt: '5',
  heightIn: '9',
  kcal: '2200',
};
const ALL = ['weight', 'age', 'heightCm', 'heightFt', 'heightIn', 'kcal'] as const;
const bad = (over: Partial<ToolsFieldValues>, units = METRIC, ids: readonly ToolsFieldId[] = ALL) =>
  toolsBadFields({ ...OK, ...over }, units, ids);

describe('field checks (Tools 5.5)', () => {
  it('marks a value that is not a number, in the wells’ order', () => {
    expect(bad({ weight: '0', age: 'abc', heightCm: '', kcal: '2200' })).toEqual([
      'weight',
      'age',
      'heightCm',
    ]);
    expect(bad({})).toEqual([]);
  });

  it('checks only the fields asked for', () => {
    expect(bad({ weight: '0', age: '0' }, METRIC, ['age'])).toEqual(['age']);
  });

  it('rejects Infinity and values past what a number can hold', () => {
    expect(bad({ weight: 'Infinity', kcal: '1e400' })).toEqual(['weight', 'kcal']);
  });

  it.each([
    ['age', '9', '10', '120', '121'],
    ['weight', '19.9', '20', '400', '400.1'],
    ['heightCm', '99.9', '100', '305', '305.1'],
  ] as const)('holds %s to its range', (id, below, low, high, above) => {
    expect(bad({ [id]: below })).toEqual([id]);
    expect(bad({ [id]: low })).toEqual([]);
    expect(bad({ [id]: high })).toEqual([]);
    expect(bad({ [id]: above })).toEqual([id]);
  });

  it('holds lb and ft and in to the same range', () => {
    expect(bad({ weight: '44' }, IMPERIAL)).toEqual(['weight']);
    expect(bad({ weight: '45' }, IMPERIAL)).toEqual([]);
    expect(bad({ weight: '882' }, IMPERIAL)).toEqual(['weight']);
    expect(bad({ heightFt: '3', heightIn: '3' }, IMPERIAL)).toEqual(['heightFt']);
    expect(bad({ heightFt: '3', heightIn: '4' }, IMPERIAL)).toEqual([]);
    expect(bad({ heightFt: '9', heightIn: '0' }, IMPERIAL)).toEqual(['heightFt']);
  });

  it('takes empty inches as 0, and marks the inches alone when they are not from 0 to 11.9', () => {
    expect(bad({ heightFt: '6', heightIn: '' }, IMPERIAL)).toEqual([]);
    expect(bad({ heightIn: '0' }, IMPERIAL)).toEqual([]);
    expect(bad({ heightIn: '14' }, IMPERIAL)).toEqual(['heightIn']);
    expect(bad({ heightIn: '-1' }, IMPERIAL)).toEqual(['heightIn']);
    expect(bad({ heightIn: 'x' }, IMPERIAL)).toEqual(['heightIn']);
  });
});

describe('the body the calculators work from', () => {
  it('converts to kg and cm when every value is in range', () => {
    expect(toolsBody(OK, METRIC)).toEqual({ weightKg: 75, heightCm: 175, ageYears: 30 });
    const imperial = toolsBody({ ...OK, weight: '165', heightIn: '' }, IMPERIAL);
    expect(imperial.weightKg).toBeCloseTo(74.84, 2);
    expect(imperial.heightCm).toBe(152.4);
  });

  it('gives null for a value out of range, so no calculator works from it', () => {
    expect(toolsBody({ ...OK, weight: '1e300', age: '500', heightCm: '20' }, METRIC)).toEqual({
      weightKg: null,
      heightCm: null,
      ageYears: null,
    });
  });
});

describe('the group error line (shared 9.37, Tools 5.5)', () => {
  it('names one field and what to enter, in the coach’s unit', () => {
    expect(toolsGroupError(['weight'], METRIC)).toBe('Weight needs a number from 20 to 400 kg.');
    expect(toolsGroupError(['weight'], IMPERIAL)).toBe('Weight needs a number from 45 to 881 lb.');
    expect(toolsGroupError(['heightFt'], IMPERIAL)).toBe(
      'Height needs a number from 3 ft 4 in to 8 ft 11.9 in.',
    );
    expect(toolsGroupError(['kcal'], METRIC)).toBe('Daily calories needs a number above 0.');
  });

  it('names several in the well order, height once', () => {
    expect(toolsGroupError(['weight', 'age', 'heightCm'], METRIC)).toBe(
      'Weight needs a number from 20 to 400 kg, age from 10 to 120 and height from 100 to 305 cm.',
    );
    expect(toolsGroupError(['heightFt', 'heightIn', 'weight'], IMPERIAL)).toBe(
      'Weight needs a number from 45 to 881 lb, height from 3 ft 4 in to 8 ft 11.9 in and inches from 0 to 11.9.',
    );
    expect(toolsGroupError(['weight', 'heightIn'], IMPERIAL)).toBe(
      'Weight needs a number from 45 to 881 lb and inches from 0 to 11.9.',
    );
  });

  it('has its own sentence for the inches alone', () => {
    expect(toolsGroupError(['heightIn'], IMPERIAL)).toBe('Inches go from 0 to 11.9.');
  });

  it('is empty when nothing is bad', () => {
    expect(toolsGroupError([], METRIC)).toBeUndefined();
  });
});

describe('a unit changed on Account (B32)', () => {
  it('starts at round numbers in the coach’s unit while nothing is typed', () => {
    expect(toolsValues({}, METRIC)).toMatchObject({ weight: '75', heightCm: '175' });
    expect(toolsValues({}, IMPERIAL)).toMatchObject({
      weight: '165',
      heightFt: '5',
      heightIn: '9',
    });
    expect(toolsInUnits({}, METRIC, IMPERIAL)).toEqual({});
  });

  it('converts a typed weight and height, and leaves age and calories', () => {
    const typed = { weight: '80', heightCm: '188', age: '41', kcal: '1900' };
    const now = toolsInUnits(typed, METRIC, IMPERIAL);
    expect(toolsValues(now, IMPERIAL)).toMatchObject({
      weight: '176.4',
      heightFt: '6',
      heightIn: '2',
      age: '41',
      kcal: '1900',
    });
    expect(toolsValues(toolsInUnits(now, IMPERIAL, METRIC), METRIC)).toMatchObject(typed);
  });

  it('counts the default feet when only the inches were typed', () => {
    const now = toolsInUnits({ heightIn: '11' }, IMPERIAL, METRIC);
    expect(toolsValues(now, METRIC).heightCm).toBe('180.3');
  });

  it('keeps a cleared height empty', () => {
    const now = toolsInUnits({ heightCm: '' }, METRIC, IMPERIAL);
    expect(toolsValues(now, IMPERIAL)).toMatchObject({ heightFt: '', heightIn: '' });
  });
});
