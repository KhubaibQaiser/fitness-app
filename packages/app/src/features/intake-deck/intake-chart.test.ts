import { describe, expect, it, vi } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildIntakeChart } from './intake-chart';
import { buildIntakeCalc } from './intake-preview';
import { blankIntake, type IntakeValues } from './intake-values';

vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-chart-maths'));

const TODAY = new Date('2026-12-20T09:00:00Z');
const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const sara: IntakeValues = {
  ...blankIntake(),
  sex: 'F',
  dob: '1994-03-12',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
};

const chart = (patch: Partial<IntakeValues>, prefs = METRIC) => {
  const v = { ...sara, ...patch };
  const calc = buildIntakeCalc(v, prefs, undefined, TODAY);
  if (calc === null) throw new Error('the demo client has a working');
  return { calc, view: buildIntakeChart(v.goal, calc, prefs, TODAY) };
};
const plain = (s: string | null | undefined) => s?.replaceAll('\u00a0', ' ');

const day = (iso: string | null | undefined) =>
  (Date.parse(iso ?? '') - Date.parse('2026-12-20')) / 86_400_000;

describe('the path chart (design 5.13)', () => {
  it("draws today to the goal with the preview's own date", () => {
    const { calc, view } = chart({});
    expect(plain(view.model.name)).toBe('The path ahead: 78.0 kg today to 68.0 kg by 28 Jun 2027');
    expect(calc.preview.estimatedTargetDate).toBe('2027-06-28');
    expect(view.model).toMatchObject({
      scale: { lo: 68, span: 10, low: 68, high: 78 },
      line: [[0, 8]],
      dot: [0, 8],
      fromHere: [
        [0, 8],
        [100, 92],
      ],
      goalDot: [100, 92],
      journey: 1,
      goalY: 92,
      goalOpacity: 1,
      dates: [
        { x: 0, text: 'Today', align: 'start' },
        { x: 100, text: '28 Jun 2027', align: 'end' },
      ],
    });
    expect(plain(view.model.goalLabel)).toBe('Goal 68.0 kg');
    expect([...view.start, view.end].map(plain)).toEqual([
      '78.0 kg today',
      '68.0 kg by 28 Jun 2027',
    ]);
    expect(view).toMatchObject({ kind: 'ink', note: null });
  });

  it('has no goal date when the target equals the weight: the pace moves away from it', () => {
    const { view } = chart({ targetWeight: '78' });
    expect(view.note).toBe('This pace does not move toward the target weight.');
    expect(view.end).toBeNull();
    expect(view.model.journey).toBe(0);
  });

  it('turns a gain over: today at the foot, the goal at the top', () => {
    const { view } = chart({ goal: 'GAIN', targetWeight: '82' });
    expect(view.model.dot).toEqual([0, 92]);
    expect(view.model.goalDot).toEqual([100, 8]);
  });

  it("past the recommended pace: flagged, the goal by its date, the Aggressive pace's path beside it", () => {
    const { calc, view: drawn } = chart({ targetKcal: 1300 });
    const view = { ...drawn, start: drawn.start.map(plain) };
    expect(calc.preview.beyondRecommended).toBe(true);
    const aggressive = buildIntakeCalc({ ...sara, rate: 'AGGRESSIVE' }, METRIC, undefined, TODAY)
      ?.preview.estimatedTargetDate;
    expect(calc.aggressiveDate).toBe(aggressive);
    expect(view.kind).toBe('flag');
    const share = day(calc.preview.estimatedTargetDate) / day(aggressive);
    expect(share).toBeLessThan(1);
    expect(view.model.goalDot[0]).toBeCloseTo(100 * share);
    expect(view.model.planned).toEqual([
      [0, 8],
      [100, 92],
    ]);
    expect(view.model.dates.map((d) => d.align)).toEqual(['start', undefined, 'end']);
    expect(plain(view.start[0])).toMatch(/^68\.0 kg by \d+ \w+ 2027$/);
    expect(view.start[1]).toMatch(/^Aggressive pace: \d+ \w+ 2027$/);
  });

  it('keeps each date on one line', () => {
    expect(chart({}).view.end).toMatch(/ by 28\u00a0Jun\u00a02027$/);
    const { start } = chart({ targetKcal: 1300 }).view;
    expect(start[0]).toMatch(/ by \d+\u00a0\w+\u00a02027$/);
    expect(start[1]).toMatch(/^Aggressive pace: \d+\u00a0\w+\u00a02027$/);
  });

  it('under the floor is flagged too', () => {
    const { calc, view } = chart({ targetKcal: 1000 });
    expect(calc.preview.belowSexFloor).toBe(true);
    expect(view.kind).toBe('flag');
  });

  it('says why there is no date', () => {
    const none = (patch: Partial<IntakeValues>) => {
      const { view } = chart(patch);
      expect(view.model).toMatchObject({
        journey: 0,
        goalOpacity: 0,
        dot: [0, 50],
        dates: [{ x: 0, text: 'Today' }],
      });
      expect(view.start.map(plain)).toEqual(['78.0 kg today']);
      expect(view.end).toBeNull();
      expect(plain(view.model.name)).toBe('78.0 kg today. No goal date yet');
      return view.note;
    };
    expect(none({ goal: 'MAINTAIN', targetWeight: '78' })).toBe(
      'Maintain holds this weight: there is no goal date.',
    );
    expect(none({ targetWeight: '90' })).toBe('This pace does not move toward the target weight.');
    expect(none({ targetWeight: '' })).toBe(
      'The path ahead draws once a goal and a target weight are set.',
    );
    expect(none({ goal: null })).toBe(
      'The path ahead draws once a goal and a target weight are set.',
    );
  });

  it("a refused calculation shows no date, only the refusal's title", () => {
    const { calc } = chart({});
    const refused = {
      ...calc,
      goalDate: null,
      preview: {
        ...calc.preview,
        safetyIssue: { code: 'MACROS_INFEASIBLE' as const, title: 'Refused', detail: '' },
      },
    };
    const view = buildIntakeChart('LOSE', refused, METRIC, TODAY);
    expect(view.model.journey).toBe(0);
    expect(view.note).toBe('Refused.');
  });

  it("speaks and draws in the coach's unit", () => {
    const { view } = chart(
      { heightFt: '5', heightIn: '5', weight: '172', targetWeight: '150' },
      IMPERIAL,
    );
    expect(plain(view.model.name)).toMatch(/^The path ahead: 172\.0 lb today to 150\.0 lb by /);
    expect(view.start.map(plain)).toEqual(['172.0 lb today']);
    expect(view.model.scale.lo).toBeCloseTo(150);
    expect(view.model.scale.high).toBeCloseTo(172);
  });
});
