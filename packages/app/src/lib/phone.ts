import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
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

const countryForCallingCode = (callingCode: string, fallback: CountryCode): CountryCode =>
  getCountryCallingCode(fallback) === callingCode
    ? fallback
    : (getCountries().find((code) => getCountryCallingCode(code) === callingCode) ?? fallback);

/**
 * The draft keeps one international value ("+44 7700 900014"); the field shows it as the code box and
 * the national number. Empty or national-only values take the tenant's country.
 */
export const splitPhone = (
  phone: string,
  fallback: CountryCode,
): { country: CountryCode; number: string } => {
  if (!phone.startsWith('+')) return { country: fallback, number: phone };
  const typer = new AsYouType();
  typer.input(phone);
  const callingCode = typer.getCallingCode();
  const country =
    typer.getCountry() ??
    (callingCode !== undefined ? countryForCallingCode(callingCode, fallback) : fallback);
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

export const toE164 = (raw: string, country: CountryCode): string | null => {
  const parsed = parsePhoneNumberFromString(raw, country);
  if (!parsed?.isValid()) return null;
  return parsed.number;
};

/** The display text only (logged when unparseable); S04 switches the hub to `formatPhone` and its note. */
export const formatInternational = (e164: string): string => formatPhone(e164).text;

export const whatsappDigits = (phone: string): string => phone.replace(/[^\d]/g, '');
