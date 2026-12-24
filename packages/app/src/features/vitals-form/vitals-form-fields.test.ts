import { describe, expect, it, vi } from 'vitest';
import type { Vitals } from '@gymos/contracts';
import {
  EMPTY_VITALS,
  lastReadings,
  vitalsLeaveLine,
  vitalsPayload,
  vitalsProblems,
  vitalsWeightLine,
} from './vitals-form-fields';

const KG = { weight: 'kg', length: 'cm' } as const;
const LB = { weight: 'lb', length: 'in' } as const;
const typed = (over: Partial<typeof EMPTY_VITALS>) => ({ ...EMPTY_VITALS, ...over });
const row = (recordedOn: string, over: Partial<Vitals>) =>
  ({
    recordedOn,
    recordedAt: `${recordedOn}T09:00:00Z`,
    weightKg: null,
    waistCm: null,
    chestCm: null,
    hipCm: null,
    armLeftCm: null,
    armRightCm: null,
    thighLeftCm: null,
    thighRightCm: null,
    restingHr: null,
    bpSystolic: null,
    bpDiastolic: null,
    ...over,
  }) as Vitals;

describe('lastReadings', () => {
  it('takes, for each field, the newest row that has it', () => {
    const last = lastReadings([
      row('2026-12-13', { weightKg: 78 }),
      row('2026-11-15', { weightKg: 79.3, waistCm: 86, restingHr: 72 }),
    ]);
    expect(last.weight).toEqual({ value: 78, day: '2026-12-13' });
    expect(last.waist).toEqual({ value: 86, day: '2026-11-15' });
    expect(last.hip).toBeUndefined();
  });
});

describe('vitalsProblems', () => {
  it('is empty for a form with readings in range', () => {
    expect(vitalsProblems(typed({ weight: '77.4', sys: '118', dia: '76' }), KG)).toEqual({
      errors: {},
      first: null,
      sections: [],
      alert: '',
    });
  });

  it.each([
    ['weight', '0', 'Enter a valid weight'],
    ['weight', '401', 'Enter a weight between 20 and 400 kg'],
    ['weight', '82.55', 'Enter a weight with one decimal at most'],
    ['waist', 'abc', 'Enter a number'],
    ['waist', '29', 'Enter 30 to 220 cm'],
    ['armL', '91', 'Enter 10 to 90 cm'],
    ['thighR', '19', 'Enter 20 to 120 cm'],
    ['rhr', '61.5', 'Enter a whole number'],
    ['rhr', '24', 'Enter 25 to 220 bpm'],
  ] as const)('%s "%s": %s', (id, text, words) => {
    expect(vitalsProblems(typed({ [id]: text }), KG).errors[id]).toBe(words);
  });

  it('rounds converted ranges inward', () => {
    expect(vitalsProblems(typed({ weight: '44' }), LB).errors.weight).toBe(
      'Enter a weight between 45 and 881 lb',
    );
  });

  it('asks for the missing blood pressure number on the empty field', () => {
    const p = vitalsProblems(typed({ sys: '118' }), KG);
    expect(p.errors).toEqual({ dia: 'Enter both blood pressure numbers' });
    expect(p.first).toBe('dia');
    expect(p.sections).toEqual(['heart']);
  });

  it('counts the problems and lists them in the order of the form', () => {
    const p = vitalsProblems(typed({ rhr: '1', hip: '1', weight: 'x' }), KG);
    expect(p.first).toBe('weight');
    expect(p.sections).toEqual(['measure', 'heart']);
    expect(p.alert).toBe(
      '3 problems. Enter a valid weight. Enter 30 to 220 cm. Enter 25 to 220 bpm.',
    );
  });
});

describe('vitalsPayload', () => {
  it('sends the filled fields in metric, and no day for today', () => {
    expect(
      vitalsPayload(typed({ weight: '77,4', waist: '85' }), KG, '2026-12-23', '2026-12-23'),
    ).toEqual({ weightKg: 77.4, waistCm: 85 });
  });

  it('converts pounds and inches', () => {
    const body = vitalsPayload(typed({ weight: '170', hip: '40' }), LB, 'd', 'd');
    expect(body.weightKg).toBeCloseTo(77.11, 2);
    expect(body.hipCm).toBeCloseTo(101.6, 2);
  });

  it.each(['Pacific/Honolulu', 'America/Los_Angeles', 'Asia/Karachi', 'Pacific/Auckland'])(
    'an earlier day stays that day in the outlet, with the coach’s browser in %s',
    (zone) => {
      vi.stubEnv('TZ', zone);
      const { recordedAt } = vitalsPayload(typed({ rhr: '60' }), KG, '2026-12-09', '2026-12-23');
      vi.unstubAllEnvs();
      const dayIn = (timeZone: string) =>
        new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(String(recordedAt)));
      expect(['Asia/Karachi', 'Asia/Dubai', 'Europe/London'].map(dayIn)).toEqual([
        '2026-12-09',
        '2026-12-09',
        '2026-12-09',
      ]);
    },
  );

  it('never sends a body fat', () => {
    const every = Object.fromEntries(Object.keys(EMPTY_VITALS).map((id) => [id, '60']));
    expect(Object.keys(vitalsPayload(typed(every), KG, 'd', 'd'))).not.toContain('bodyFatPct');
  });
});

describe('vitalsWeightLine', () => {
  const last = { value: 78, day: '2026-12-13' };
  it.each([
    ['', false, 'last', '78.0 kg'],
    ['500', false, 'last', '78.0 kg'],
    ['77.4', true, 'last', '78.0 kg'],
    ['77.4', false, 'change', '−0.6 kg'],
    ['78', false, 'same', ''],
    ['60', false, 'odd', '−18.0 kg'],
  ] as const)('"%s", back-dated %s: %s', (text, older, kind, figure) => {
    const line = vitalsWeightLine(text, last, older, KG);
    expect(line.kind).toBe(kind);
    expect(line.figure.replace(/\s/g, ' ')).toBe(figure);
  });

  it('says a first weight once one is typed, and nothing before', () => {
    expect(vitalsWeightLine('', undefined, false, KG).kind).toBe('none');
    expect(vitalsWeightLine('77', undefined, false, KG).kind).toBe('first');
  });
});

describe('vitalsLeaveLine', () => {
  it('counts what was typed', () => {
    expect(vitalsLeaveLine(typed({ weight: '77', waist: '85', hip: '100' }), 'Demo')).toBe(
      '3 measurements for Demo will not be saved.',
    );
    expect(vitalsLeaveLine(typed({ weight: '77' }), 'Demo')).toBe(
      '1 measurement for Demo will not be saved.',
    );
  });
  it('names the date when only that changed', () => {
    expect(vitalsLeaveLine(EMPTY_VITALS, 'Demo')).toBe('The date for Demo will not be saved.');
  });
});
