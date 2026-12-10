import { describe, expect, it } from 'vitest';
import {
  checkInPayload,
  checkInProblems,
  checkInWeightLine,
  EMPTY_CHECK_IN_VALUES,
  UNUSUAL_WEIGHT_SHARE,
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
    expect(checkInWeightLine('38.1', last, KG)).toEqual({ kind: 'odd', figure: '−45\u00a0kg' });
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
