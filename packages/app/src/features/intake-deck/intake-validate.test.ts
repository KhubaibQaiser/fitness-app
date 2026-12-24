import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { validateIntakeStep, withNameTooLong } from './intake-validate';
import { blankIntake, type IntakeValues } from './intake-values';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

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
    expect(validateIntakeStep(1, blankIntake('cm'), METRIC, 'PK')).toEqual({
      name: "Enter the client's name",
      sex: 'Choose a sex',
      dob: 'Enter a date of birth',
      phone: 'Enter a WhatsApp number',
    });
    expect(Object.keys(validateIntakeStep(1, blankIntake('cm'), METRIC, 'PK'))[0]).toBe('name');
  });

  it.each(['?', ' - ', '🙂'])(
    'refuses the name "%s", which has no letter or number (O558)',
    (name) => {
      expect(validateIntakeStep(1, sara({ name }), METRIC, 'PK')).toEqual({
        name: 'Enter a name with at least one letter or number.',
      });
    },
  );

  it.each(['عائشہ خان', '王小明', '007'])('takes the name "%s"', (name) => {
    expect(validateIntakeStep(1, sara({ name }), METRIC, 'PK')).toEqual({});
  });

  it("refuses a name longer than the server's 120 characters, spaces around it aside", () => {
    expect(validateIntakeStep(1, sara({ name: 'a'.repeat(121) }), METRIC, 'PK')).toEqual({
      name: 'Enter a name of 120 characters or fewer',
    });
    expect(validateIntakeStep(1, sara({ name: ` ${'a'.repeat(120)} ` }), METRIC, 'PK')).toEqual({});
  });

  it('says a name is too long while it is typed, before Continue: its draft cannot be saved', () => {
    expect(withNameTooLong({}, sara({ name: 'a'.repeat(121) }))).toEqual({
      name: 'Enter a name of 120 characters or fewer',
    });
    expect(withNameTooLong({ sex: 'Choose a sex' }, sara())).toEqual({ sex: 'Choose a sex' });
  });

  it('checks the phone with resolvePhoneE164 and the email when given', () => {
    expect(validateIntakeStep(1, sara({ phone: '12', email: 'x@' }), METRIC, 'PK')).toEqual({
      phone: 'Enter a valid phone number',
      email: 'Enter a valid email',
    });
    expect(validateIntakeStep(1, sara(), METRIC, 'PK')).toEqual({});
  });

  it('requires height, weight and activity in step 2, with no preset activity', () => {
    expect(validateIntakeStep(2, blankIntake('cm'), METRIC, 'PK')).toEqual({
      height: 'Enter a height between 100 and 305 cm',
      weight: 'Enter a weight between 20 and 400 kg',
      activity: 'Choose an activity level',
    });
    expect(validateIntakeStep(2, sara({ waistCm: 'abc' }), METRIC, 'PK')).toEqual({
      waistCm: 'Enter a valid number',
    });
  });

  it("words the bounds in the client's height unit and the coach's weight unit (5.21)", () => {
    expect(validateIntakeStep(2, blankIntake('ft_in'), IMPERIAL, 'PK')).toMatchObject({
      height: 'Enter a height between 3 ft 4 in and 10 ft',
      weight: 'Enter a weight between 45 and 881 lb',
    });
    expect(
      validateIntakeStep(
        2,
        sara({ heightUnit: 'ft_in', heightFt: '5', heightIn: '5', weight: '172' }),
        IMPERIAL,
        'PK',
      ),
    ).toEqual({});
  });

  it('requires a goal and a target weight in step 3', () => {
    expect(validateIntakeStep(3, sara({ goal: null, targetWeight: '' }), METRIC, 'PK')).toEqual({
      goal: 'Choose a goal',
      targetWeight: 'Enter a target weight',
    });
    expect(validateIntakeStep(3, sara(), METRIC, 'PK')).toEqual({});
    expect(validateIntakeStep(4, blankIntake('cm'), METRIC, 'PK')).toEqual({});
  });
});
