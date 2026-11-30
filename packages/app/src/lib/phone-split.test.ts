import { describe, expect, it } from 'vitest';
import { joinPhone, PHONE_COUNTRIES, splitPhone, toE164 } from './phone';

describe('phone field glue: one international value in the draft (F5b, O66)', () => {
  it('shows an empty draft as the tenant’s country with no number', () => {
    expect(splitPhone('', 'PK')).toEqual({ country: 'PK', number: '' });
  });

  it('splits an international value into the code box and the national number', () => {
    expect(splitPhone('+44 7700 900014', 'PK')).toEqual({ country: 'GB', number: '7700 900014' });
  });

  it('joins back with the trunk 0 dropped, so validation parses it whatever the tenant', () => {
    const phone = joinPhone('PK', '0300 1234567', 'PK');
    expect(phone.startsWith('+92 ')).toBe(true);
    expect(toE164(phone, 'GB')).toBe('+923001234567');
  });

  it('keeps a chosen country while its number is still empty', () => {
    expect(joinPhone('GB', '', 'PK')).toBe('+44');
    expect(splitPhone('+44', 'PK')).toEqual({ country: 'GB', number: '' });
    expect(joinPhone('PK', '', 'PK')).toBe('');
  });

  it('labels the UK as people say it', () => {
    expect(PHONE_COUNTRIES.find((c) => c.code === 'GB')).toEqual({
      code: 'GB',
      label: 'UK',
      callingCode: '44',
    });
  });
});
