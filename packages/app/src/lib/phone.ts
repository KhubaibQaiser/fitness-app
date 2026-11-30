import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  Metadata,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';
import { formatPhone } from './format/phone';

export type { CountryCode };

export const isCountryCode = (value: string): value is CountryCode => /^[A-Z]{2}$/.test(value);

export const formatPhoneAsYouType = (raw: string, country: CountryCode): string => {
  const typer = new AsYouType(country);
  return typer.input(raw);
};

/** The phone field's code box: every country, "UK" for GB as people say it, with its calling code. */
export const PHONE_COUNTRIES = getCountries().map((code) => ({
  code,
  label: code === 'GB' ? 'UK' : code,
  callingCode: getCountryCallingCode(code),
}));

/** A calling code's main country (US for +1, RU for +7), as libphonenumber's metadata lists it first. */
const mainCountry = (callingCode: string): CountryCode | undefined => {
  // The method exists on libphonenumber-js's Metadata at runtime; its type declarations leave it out.
  const lookup = new Metadata() as unknown as {
    getCountryCodesForCallingCode: (code: string) => readonly string[] | undefined;
  };
  const listed: unknown = lookup.getCountryCodesForCallingCode(callingCode)?.[0];
  return typeof listed === 'string' && isCountryCode(listed) ? listed : undefined;
};

const sharesCode = (country: CountryCode | undefined, callingCode: string | undefined) =>
  country !== undefined &&
  callingCode !== undefined &&
  getCountryCallingCode(country) === callingCode;

/**
 * The draft keeps one international value ("+44 7700 900014"); the field shows it as the code box and
 * the national number. Empty or national-only values take the chosen country, or the tenant's. A code
 * that several countries share (+1, +7) keeps the chosen country while the number is partial (review B8),
 * then the tenant's, then the number's own country, then the code's main country.
 */
export const splitPhone = (
  phone: string,
  fallback: CountryCode,
  chosen?: CountryCode,
): { country: CountryCode; number: string } => {
  if (!phone.startsWith('+')) return { country: chosen ?? fallback, number: phone };
  const typer = new AsYouType();
  typer.input(phone);
  const callingCode = typer.getCallingCode();
  const country =
    (sharesCode(chosen, callingCode) ? chosen : undefined) ??
    (sharesCode(fallback, callingCode) ? fallback : undefined) ??
    typer.getCountry() ??
    (callingCode !== undefined ? mainCountry(callingCode) : undefined) ??
    fallback;
  return {
    country,
    number: phone.slice(`+${getCountryCallingCode(country)}`.length).trim(),
  };
};

/** Back to the draft's value: "+code number", the trunk 0 dropped; '' only for the tenant's country with no digits. */
export const joinPhone = (country: CountryCode, number: string, fallback: CountryCode): string => {
  const digits = number.replace(/[^\d]/g, '').replace(/^0+/, '');
  const prefix = `+${getCountryCallingCode(country)}`;
  if (digits === '') return country === fallback ? '' : prefix;
  return `${prefix} ${new AsYouType(country).input(digits)}`;
};

/**
 * What the number box shows: exactly what was typed (a leading 0, the PK habit, or a partial number) while
 * it still maps to the draft's value; otherwise the national part of the draft (review non-blocking 12).
 */
export const shownNumber = (
  typed: string | null,
  phone: string,
  split: { country: CountryCode; number: string },
  fallback: CountryCode,
): string =>
  typed !== null && joinPhone(split.country, typed, fallback) === phone ? typed : split.number;

/** The number box's placeholder: the national shape people type in Pakistan, none elsewhere. */
export const phonePlaceholder = (country: CountryCode): string | undefined =>
  country === 'PK' ? '0300 1234567' : undefined;

export const toE164 = (raw: string, country: CountryCode): string | null => {
  const parsed = parsePhoneNumberFromString(raw, country);
  if (!parsed?.isValid()) return null;
  return parsed.number;
};

/** The display text only (logged when unparseable); S04 switches the hub to `formatPhone` and its note. */
export const formatInternational = (e164: string): string => formatPhone(e164).text;

export const whatsappDigits = (phone: string): string => phone.replace(/[^\d]/g, '');
