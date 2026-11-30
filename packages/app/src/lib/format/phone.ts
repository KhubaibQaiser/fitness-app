import { parsePhoneNumberFromString } from 'libphonenumber-js/min';

export type PhoneDisplay =
  | { readonly text: string; readonly checkNumber: false }
  /** Unparseable: the screen shows the raw text with a visible "Check number" note (bug 16). */
  | { readonly text: string; readonly checkNumber: true };

export const CHECK_NUMBER_NOTE = 'Check number';

/** A stored number for display, in international format ("+92 300 1234567"), from the "min" metadata. */
export const formatPhone = (raw: string): PhoneDisplay => {
  const parsed = parsePhoneNumberFromString(raw);
  if (parsed?.isValid()) return { text: parsed.formatInternational(), checkNumber: false };
  // Not silent: the number came from our own API, so a bad one is a data problem worth a log line.
  console.warn(`[format/phone] unparseable phone number (${raw.length} characters), shown raw`);
  return { text: raw, checkNumber: true };
};
