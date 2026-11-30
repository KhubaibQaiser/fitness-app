import { describe, expect, it } from 'vitest';
import {
  joinPhone,
  PHONE_COUNTRIES,
  phonePlaceholder,
  shownNumber,
  splitPhone,
  toE164,
} from './phone';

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

  // Review B8: a shared calling code picked the alphabetically first country (+1 to AG, +7 to KZ).
  it('keeps the chosen country on a shared calling code while the number is partial (+1, +7)', () => {
    expect(splitPhone('+1', 'PK', 'US')).toEqual({ country: 'US', number: '' });
    expect(splitPhone('+1 416', 'PK', 'CA')).toEqual({ country: 'CA', number: '416' });
    expect(splitPhone('+7 7', 'PK', 'KZ')).toEqual({ country: 'KZ', number: '7' });
    expect(splitPhone('+7 9', 'PK', 'RU')).toEqual({ country: 'RU', number: '9' });
  });

  it('falls back to the code’s main country, never the first in the alphabet', () => {
    expect(splitPhone('+1', 'PK').country).toBe('US');
    expect(splitPhone('+7', 'PK').country).toBe('RU');
    expect(splitPhone('+1 202', 'CA').country).toBe('CA');
  });

  it('keeps a typed leading 0 in the box while it maps to the draft', () => {
    const phone = joinPhone('PK', '0300 123', 'PK');
    const split = splitPhone(phone, 'PK');
    expect(shownNumber('0300 123', phone, split, 'PK')).toBe('0300 123');
    expect(shownNumber('0311', phone, split, 'PK')).toBe(split.number);
    expect(phonePlaceholder('PK')).toBe('0300 1234567');
  });

  it('labels the UK as people say it', () => {
    expect(PHONE_COUNTRIES.find((c) => c.code === 'GB')).toEqual({
      code: 'GB',
      label: 'UK',
      callingCode: '44',
    });
  });
});
