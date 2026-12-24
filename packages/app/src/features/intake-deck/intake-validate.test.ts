import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { intakeHoldKg } from './intake-numbers';
import { validateIntakeStep, withNameTooLong } from './intake-validate';
import { blankIntake, type IntakeValues } from './intake-values';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const TODAY = new Date('2026-12-24T09:00:00Z');

const sara = (over: Partial<IntakeValues> = {}): IntakeValues => ({
  ...blankIntake('cm'),
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-12',
  phone: '0300 5550142',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
  ...over,
});

describe('validateIntakeStep (design section 6)', () => {
  it('asks for every required answer of step 1 in field order, with the approved sentences', () => {
    expect(validateIntakeStep(1, blankIntake('cm'), METRIC, 'PK', TODAY)).toEqual({
      name: "Enter the client's name",
      sex: 'Choose a sex',
      dob: 'Enter a date of birth',
      phone: 'Enter a WhatsApp number',
    });
    expect(Object.keys(validateIntakeStep(1, blankIntake('cm'), METRIC, 'PK', TODAY))[0]).toBe(
      'name',
    );
  });

  it.each(['?', ' - ', '🙂'])(
    'refuses the name "%s", which has no letter or number (O558)',
    (name) => {
      expect(validateIntakeStep(1, sara({ name }), METRIC, 'PK', TODAY)).toEqual({
        name: 'Enter a name with at least one letter or number.',
      });
    },
  );

  it.each(['عائشہ خان', '王小明', '007'])('takes the name "%s"', (name) => {
    expect(validateIntakeStep(1, sara({ name }), METRIC, 'PK', TODAY)).toEqual({});
  });

  it("refuses a name longer than the server's 120 characters, spaces around it aside", () => {
    expect(validateIntakeStep(1, sara({ name: 'a'.repeat(121) }), METRIC, 'PK', TODAY)).toEqual({
      name: 'Enter a name of 120 characters or fewer',
    });
    expect(
      validateIntakeStep(1, sara({ name: ` ${'a'.repeat(120)} ` }), METRIC, 'PK', TODAY),
    ).toEqual({});
  });

  it('says a name is too long while it is typed, before Continue: its draft cannot be saved', () => {
    expect(withNameTooLong({}, sara({ name: 'a'.repeat(121) }))).toEqual({
      name: 'Enter a name of 120 characters or fewer',
    });
    expect(withNameTooLong({ sex: 'Choose a sex' }, sara())).toEqual({ sex: 'Choose a sex' });
  });

  it('checks the phone with resolvePhoneE164 and the email when given', () => {
    expect(validateIntakeStep(1, sara({ phone: '12', email: 'x@' }), METRIC, 'PK', TODAY)).toEqual({
      phone: 'Enter a valid phone number',
      email: 'Enter a valid email',
    });
    expect(validateIntakeStep(1, sara(), METRIC, 'PK', TODAY)).toEqual({});
  });

  it('requires height, weight and activity in step 2, with no preset activity', () => {
    expect(validateIntakeStep(2, blankIntake('cm'), METRIC, 'PK', TODAY)).toEqual({
      height: 'Enter a height between 100 and 305 cm',
      weight: 'Enter a weight between 20 and 400 kg',
      activity: 'Choose an activity level',
    });
    expect(validateIntakeStep(2, sara({ waistCm: 'abc' }), METRIC, 'PK', TODAY)).toEqual({
      waistCm: 'Enter a valid number',
    });
  });

  it("words the bounds in the client's height unit and the coach's weight unit (5.21)", () => {
    expect(validateIntakeStep(2, blankIntake('ft_in'), IMPERIAL, 'PK', TODAY)).toMatchObject({
      height: 'Enter a height between 3 ft 4 in and 8 ft 11.9 in',
      weight: 'Enter a weight between 45 and 881 lb',
    });
    expect(
      validateIntakeStep(
        2,
        sara({ heightUnit: 'ft_in', heightFt: '5', heightIn: '5', weight: '172' }),
        IMPERIAL,
        'PK',
        TODAY,
      ),
    ).toEqual({});
  });

  it('refuses 14 inches and says how far inches go', () => {
    const typed = sara({ heightUnit: 'ft_in', heightFt: '5', heightIn: '14' });
    expect(validateIntakeStep(2, typed, METRIC, 'PK', TODAY)).toEqual({
      height: 'Inches go from 0 to 11.9.',
    });
  });

  it('requires a goal and a target weight in step 3', () => {
    expect(
      validateIntakeStep(3, sara({ goal: null, targetWeight: '' }), METRIC, 'PK', TODAY),
    ).toEqual({
      goal: 'Choose a goal',
      targetWeight: 'Enter a target weight',
    });
    expect(validateIntakeStep(3, sara(), METRIC, 'PK', TODAY)).toEqual({});
    expect(validateIntakeStep(4, blankIntake('cm'), METRIC, 'PK', TODAY)).toEqual({});
  });
});

describe('the weight that Maintain offers to hold', () => {
  const holding = (over: Partial<IntakeValues>) =>
    intakeHoldKg(sara({ goal: 'MAINTAIN', targetWeight: '', ...over }), METRIC, TODAY);

  it('is the weight of today while no target is typed', () => {
    expect(holding({ heightCm: '165', weight: '78' })).toBe(78);
    expect(holding({ heightCm: '165', weight: '' })).toBeNull();
    expect(holding({ heightCm: '165', weight: '78', targetWeight: '70' })).toBeNull();
    expect(holding({ heightCm: '165', weight: '78', goal: 'LOSE' })).toBeNull();
  });

  it('is not offered under BMI 16, where it would be refused', () => {
    const grown = { heightCm: '165', dob: '1994-03-12' };
    expect(holding({ ...grown, weight: '40' })).toBeNull();
    expect(holding({ ...grown, weight: '43.6' })).toBe(43.6);
    expect(holding({ ...grown, weight: '40', dob: '2010-03-12' })).toBe(40);
  });
});

describe('a target weight under BMI 16 (O594, O599)', () => {
  const target = (over: Partial<IntakeValues>, prefs = METRIC) =>
    validateIntakeStep(3, sara(over), prefs, 'PK', TODAY).targetWeight?.replaceAll('\u00a0', ' ');
  const LOW = 'Less is dangerously low for this height.';

  it('is refused in kilos, and the weight it names is taken', () => {
    expect(target({ targetWeight: '43.5' })).toBe(`Enter 43.6 kg or more. ${LOW}`);
    expect(target({ targetWeight: '43.6' })).toBeUndefined();
    expect(target({ targetWeight: '43.56' })).toBeUndefined();
  });

  it('is refused in pounds, and the weight it names is taken', () => {
    expect(target({ targetWeight: '96' }, IMPERIAL)).toBe(`Enter 96.1 lb or more. ${LOW}`);
    expect(target({ targetWeight: '96.1' }, IMPERIAL)).toBeUndefined();
  });

  it('starts on the 19th birthday', () => {
    expect(target({ targetWeight: '30', dob: '2007-12-25' })).toBeUndefined();
    expect(target({ targetWeight: '30', dob: '2007-12-24' })).toBeDefined();
  });

  it('waits for the height and the date of birth, and leaves an impossible weight to its own line', () => {
    expect(target({ targetWeight: '30', heightCm: '' })).toBeUndefined();
    expect(target({ targetWeight: '30', dob: '' })).toBeUndefined();
    expect(target({ targetWeight: '3' })).toBe('Enter a target weight');
  });
});
