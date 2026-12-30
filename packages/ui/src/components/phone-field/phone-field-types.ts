import type { FocusChainBind } from '../use-focus-chain';

/** One country in the code box: ISO code, its short label ("UK" for GB) and calling code without "+". */
export type PhoneCountry = { code: string; label: string; callingCode: string };

export type CountryCodeSelectProps = {
  countries: readonly PhoneCountry[];
  country: string;
  onCountryChange: (code: string) => void;
};

export type PhoneFieldProps = CountryCodeSelectProps & {
  label: string;
  /** The national number as typed (the app formats it). */
  number: string;
  onNumberChange: (text: string) => void;
  /** The national number's shape, e.g. "0300 1234567" for Pakistan. */
  placeholder?: string;
  error?: string | null;
  hint?: string | null;
  required?: boolean;
  field?: FocusChainBind;
};
