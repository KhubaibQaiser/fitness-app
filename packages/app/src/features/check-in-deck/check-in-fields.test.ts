import { describe, expect, it } from 'vitest';
import type { CheckIn } from '@gymos/contracts';
import { UNUSUAL_WEIGHT_SHARE } from '../../lib/vital-reading';
import { checkInConfirmWords } from './check-in-confirm-words';
import {
  checkInEditPayload,
  checkInEditValues,
  checkInPayload,
  checkInProblems,
  checkInShownValue,
  checkInWaistCm,
  checkInWeightLine,
  EMPTY_CHECK_IN_VALUES,
  holdsCheckIn,
  type CheckInValues,
} from './check-in-fields';

const KG = { weight: 'kg', length: 'cm' } as const;
const LB = { weight: 'lb', length: 'in' } as const;
const values = (over: Partial<CheckInValues>): CheckInValues => ({
  ...EMPTY_CHECK_IN_VALUES,
  ...over,
});

describe('check-in field problems (design 5.6, 5.7, 5.9)', () => {
  it('needs the weight and the adherence, in that order, with the shared prefix', () => {
    const p = checkInProblems(values({}), KG);
    expect(p.errors.weight).toBe("Enter today's weight");
    expect(p.adherence).toBe("Choose the week's adherence");
    expect(p.first).toBe('weight');
    expect(p.alert).toBe("2 problems. Enter today's weight. Choose the week's adherence.");
  });

  it('reads a comma as a decimal point and refuses a weight that is not above 0', () => {
    expect(checkInProblems(values({ weight: '82,5', adherence: 4 }), KG).alert).toBe('');
    expect(checkInProblems(values({ weight: '0', adherence: 4 }), KG).errors.weight).toBe(
      'Enter a valid weight',
    );
    expect(checkInProblems(values({ weight: 'abc', adherence: 4 }), KG).errors.weight).toBe(
      'Enter a valid weight',
    );
  });

  it.each([
    ['82', KG, undefined],
    ['82.', KG, undefined],
    ['82,5', KG, undefined],
    ['82.50', KG, undefined],
    ['82.55', KG, 'Enter a weight with one decimal at most'],
    ['82,55', KG, 'Enter a weight with one decimal at most'],
    ['82.501', KG, 'Enter a weight with one decimal at most'],
    ['400.55', KG, 'Enter a weight between 20 and 400 kg'],
    ['0.05', KG, 'Enter a weight between 20 and 400 kg'],
    ['181.9', LB, undefined],
    ['181.95', LB, 'Enter a weight with one decimal at most'],
  ])('takes one decimal at most in the unit typed (%s)', (weight, units, problem) => {
    const p = checkInProblems(values({ weight, adherence: 4 }), units);
    expect(p.errors.weight).toBe(problem);
    expect(p.first).toBe(problem === undefined ? null : 'weight');
  });

  it('opens a weight saved with two decimals as one it takes', () => {
    for (const units of [KG, LB]) {
      const v = values({ weight: checkInShownValue(82.55, 'weight', units), adherence: 4 });
      expect(checkInProblems(v, units).alert).toBe('');
    }
  });

  it("keeps the weight inside the API's range, converted and rounded inward in lb", () => {
    expect(checkInProblems(values({ weight: '19', adherence: 4 }), KG).errors.weight).toBe(
      'Enter a weight between 20 and 400 kg',
    );
    expect(checkInProblems(values({ weight: '44', adherence: 4 }), LB).errors.weight).toBe(
      'Enter a weight between 45 and 881 lb',
    );
    expect(checkInProblems(values({ weight: '881', adherence: 4 }), LB).alert).toBe('');
  });

  it('checks the optional readings: numbers, whole numbers, ranges and both blood pressure numbers', () => {
    const p = checkInProblems(
      values({ weight: '80', adherence: 3, rhr: '61.5', fat: 'x', waist: '10', sys: '120' }),
      KG,
    );
    expect(p.errors.rhr).toBe('Enter a whole number');
    expect(p.errors.fat).toBe('Enter a number');
    expect(p.errors.waist).toBe('Enter 30 to 220 cm');
    expect(p.errors.dia).toBe('Enter both blood pressure numbers');
    expect(p.errors.sys).toBeUndefined();
    expect(p.first).toBe('rhr');
    expect(p.open).toBe('heart');
  });

  it('opens the section of the first failing optional field', () => {
    expect(checkInProblems(values({ weight: '80', adherence: 3, hip: '500' }), KG).open).toBe(
      'body',
    );
  });
});

describe('the weight helper line (5.6)', () => {
  const last = { kg: 83.1, date: '2026-11-30' };
  it('shows the last weight while empty, then the change since that date', () => {
    expect(checkInWeightLine('', last, KG)).toEqual({ kind: 'last', figure: '83.1\u00a0kg' });
    expect(checkInWeightLine('82.5', last, KG)).toEqual({ kind: 'change', figure: '−0.6\u00a0kg' });
    expect(checkInWeightLine('83.1', last, KG)).toEqual({ kind: 'same', figure: '' });
  });

  it(`warns past ${UNUSUAL_WEIGHT_SHARE * 100}% of the last weight, and not at it`, () => {
    expect(checkInWeightLine('87.2', last, KG).kind).toBe('change');
    expect(checkInWeightLine('87.3', last, KG)).toEqual({ kind: 'odd', figure: '+4.2\u00a0kg' });
    expect(checkInWeightLine('38.1', last, KG)).toEqual({ kind: 'odd', figure: '−45.0\u00a0kg' });
  });

  it("works in the coach's unit", () => {
    expect(checkInWeightLine('', last, LB)).toEqual({ kind: 'last', figure: '183.2\u00a0lb' });
    expect(checkInWeightLine('182', last, LB)).toEqual({ kind: 'change', figure: '−1.2\u00a0lb' });
  });

  it('shows nothing to compare when there is no earlier weight', () => {
    expect(checkInWeightLine('80', null, KG)).toEqual({ kind: 'none', figure: '' });
  });
});

describe('the payload (records stay metric)', () => {
  it('sends the readings in kg and cm, the rating and the trimmed notes', () => {
    const body = checkInPayload(
      values({
        weight: '185',
        adherence: 4,
        notes: '  slept badly ',
        sys: '122',
        dia: '80',
        waist: '36',
      }),
      LB,
    );
    expect(body.adherenceRating).toBe(4);
    expect(body.coachNotes).toBe('slept badly');
    expect(body.vitals.weightKg).toBeCloseTo(83.915, 3);
    expect(body.vitals.waistCm).toBeCloseTo(91.44, 2);
    expect(body.vitals).toMatchObject({ bpSystolic: 122, bpDiastolic: 80 });
    expect(body.vitals).not.toHaveProperty('restingHr');
  });

  it('throws when asked to send a form that has problems', () => {
    expect(() => checkInPayload(values({ weight: '80' }), KG)).toThrow(/adherence/);
  });
});

describe('numbers are plain decimals only (fix round 1)', () => {
  it('refuses exponent and hex forms that Number() would read', () => {
    for (const text of ['5e1', '0x32', '1e2', 'Infinity', '8 0', '+80', '-']) {
      const p = checkInProblems(values({ weight: text, rhr: text, adherence: 4 }), KG);
      expect(p.errors.weight, text).toBe('Enter a valid weight');
      expect(p.errors.rhr, text).toBe('Enter a number');
    }
  });

  it('still reads digits with a point or a comma fraction', () => {
    expect(checkInProblems(values({ weight: ' 82.5 ', fat: '18,4', adherence: 4 }), KG).alert).toBe(
      '',
    );
    // A trailing separator is still a number being typed, read as the whole part.
    expect(checkInProblems(values({ weight: '82.', adherence: 4 }), KG).alert).toBe('');
  });
});

const ROW: CheckIn = {
  id: 'c1',
  clientId: 'k1',
  goalId: 'g1',
  scheduledFor: '2026-12-01',
  completedAt: '2026-12-01T10:00:00Z',
  vitalsId: 'v1',
  adherenceRating: 4,
  coachNotes: 'Felt dizzy',
  engineOutput: null,
  status: 'COMPLETED',
  weightKg: 84,
  restingHr: 70,
  bpSystolic: 190,
  bpDiastolic: 125,
  bodyFatPct: 18.4,
  muscleMassKg: null,
  waistCm: 90,
  hipCm: null,
  chestCm: 101,
};

describe('Edit inputs after a reload: every shown reading comes from the stored check-in (fix round 1)', () => {
  it('fills every field from the row alone', () => {
    expect(checkInEditValues(ROW, KG)).toEqual({
      weight: '84',
      rhr: '70',
      sys: '190',
      dia: '125',
      fat: '18.4',
      muscle: '',
      waist: '90',
      hip: '',
      chest: '101',
      adherence: 4,
      notes: 'Felt dizzy',
    });
  });

  it('shows lengths and weights in the coach unit', () => {
    const v = checkInEditValues(ROW, LB);
    expect(v.weight).toBe('185.2');
    expect(v.waist).toBe('35.4');
  });
});

describe('the edit payload sends only what changed (fix round 1)', () => {
  const initial = checkInEditValues(ROW, KG);

  it('leaves out untouched readings and notes, and always sends the weight', () => {
    expect(checkInEditPayload(initial, KG, initial, 84)).toEqual({
      vitals: { weightKg: 84 },
      adherenceRating: 4,
    });
  });

  it('sends an emptied reading and emptied notes as null, and a changed one as its value', () => {
    const body = checkInEditPayload(
      { ...initial, sys: '', dia: '', rhr: '66', notes: ' ' },
      KG,
      initial,
      84,
    );
    expect(body).toEqual({
      vitals: { weightKg: 84, bpSystolic: null, bpDiastolic: null, restingHr: 66 },
      adherenceRating: 4,
      coachNotes: null,
    });
  });

  it.each([
    [77.23, KG, '77.2'],
    [77.25, KG, '77.3'],
    [77.23, LB, '170.3'],
    [77.5, LB, '170.9'],
  ])('sends an untouched weight as it is stored: %d kg in %o', (weightKg, units, shown) => {
    const opened = checkInEditValues({ ...ROW, weightKg }, units);
    expect(opened.weight).toBe(shown);
    const body = checkInEditPayload({ ...opened, notes: 'New note' }, units, opened, weightKg);
    expect(body).toEqual({ vitals: { weightKg }, adherenceRating: 4, coachNotes: 'New note' });
  });

  it('sends a changed weight as typed', () => {
    const opened = checkInEditValues({ ...ROW, weightKg: 77.23 }, LB);
    const body = checkInEditPayload({ ...opened, weight: '170.4' }, LB, opened, 77.23);
    expect(body.vitals.weightKg).toBeCloseTo(77.292, 2);
  });

  it.each([
    [82.55, KG, '82.6', '82,60'],
    [82.54, KG, '82.5', '82.50'],
    [82.5, LB, '181.9', '181,9'],
  ])('sends the stored %f kg itself while the weight reads the same', (kg, units, text, again) => {
    const row = {
      ...ROW,
      weightKg: kg,
      restingHr: null,
      bpSystolic: null,
      bpDiastolic: null,
      bodyFatPct: null,
      muscleMassKg: null,
      waistCm: null,
      hipCm: null,
      chestCm: null,
      coachNotes: null,
    };
    const opened = checkInEditValues(row, units);
    expect(opened.weight).toBe(text);
    for (const weight of [text, again, ` ${text} `]) {
      const body = checkInEditPayload({ ...opened, weight }, units, opened, kg);
      expect(body.vitals).toEqual({ weightKg: kg });
      const sent = { adherenceRating: body.adherenceRating, vitals: { weightKg: kg } };
      expect(holdsCheckIn(row, sent)).toBe(true);
      const words = checkInConfirmWords({ weight, ref: null, saved: kg, units, first: 'Sana' });
      expect(words.lead?.before).toBe('The weight stays ');
    }
  });

  it('sends the typed weight once it reads differently', () => {
    const opened = { ...initial, weight: '82.5' };
    const kg = checkInEditPayload({ ...opened, weight: '82.6' }, KG, opened, 82.54);
    expect(kg.vitals.weightKg).toBe(82.6);
    const lb = values({ weight: '181.9', adherence: 4 });
    const body = checkInEditPayload({ ...lb, weight: '182' }, LB, lb, 82.5);
    expect(body.vitals.weightKg).toBeCloseTo(82.55, 2);
  });

  it('sends nothing for a field that was empty and still is', () => {
    expect(checkInEditPayload({ ...initial, hip: '  ' }, KG, initial, 84).vitals).toEqual({
      weightKg: 84,
    });
  });
});

describe('checkInWaistCm, for the body fat estimate', () => {
  it('reads a waist in the coach unit, only inside the accepted range', () => {
    expect(checkInWaistCm('86,5', KG)).toBe(86.5);
    expect(checkInWaistCm('34', LB)).toBeCloseTo(86.36, 2);
    expect(checkInWaistCm('', KG)).toBeNull();
    expect(checkInWaistCm('8', KG)).toBeNull();
    expect(checkInWaistCm('221', KG)).toBeNull();
    expect(checkInWaistCm('86cm', KG)).toBeNull();
  });
});

describe('a body fat typed before the estimate (O481)', () => {
  it('stays stored when the check-in is edited', () => {
    const initial = values({ weight: '84', fat: '27.4', adherence: 4 });
    expect(checkInEditPayload({ ...initial, weight: '83' }, KG, initial, 84).vitals).toEqual({
      weightKg: 83,
    });
  });
});

describe('whether a saved check-in holds what was sent (O543)', () => {
  it('knows its own numbers as the database rounds them, in either unit', () => {
    const typed = values({ weight: '185.3', muscle: '77.7', waist: '35.4', adherence: 4 });
    const sent = checkInPayload(typed, LB);
    const stored = {
      ...ROW,
      weightKg: 84.05,
      restingHr: null,
      bpSystolic: null,
      bpDiastolic: null,
      bodyFatPct: null,
      muscleMassKg: 35.24,
      waistCm: 89.9,
      chestCm: null,
      coachNotes: null,
    };
    expect(holdsCheckIn(stored, sent)).toBe(true);
    expect(holdsCheckIn({ ...stored, weightKg: 84.06 }, sent)).toBe(false);
    expect(holdsCheckIn({ ...stored, waistCm: 90 }, sent)).toBe(false);
    expect(holdsCheckIn({ ...stored, bodyFatPct: 18.4 }, sent)).toBe(false);
    expect(holdsCheckIn({ ...stored, muscleMassKg: null }, sent)).toBe(false);
  });
});
