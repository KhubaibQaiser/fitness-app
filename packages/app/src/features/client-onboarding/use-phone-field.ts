import { useState } from 'react';
import {
  isCountryCode,
  joinPhone,
  phonePlaceholder,
  shownNumber,
  splitPhone,
  type CountryCode,
} from '../../lib/phone';

/**
 * The phone field's two boxes over the draft's single international `phone`. The chosen country is kept
 * here, so a shared calling code (+1, +7) or a partial number never swaps it (review B8), and the box keeps
 * exactly what was typed, a leading 0 included.
 */
export const usePhoneField = ({
  phone,
  defaultCountry,
  onPhone,
}: {
  phone: string;
  defaultCountry: string;
  onPhone: (phone: string) => void;
}) => {
  const fallback: CountryCode = isCountryCode(defaultCountry) ? defaultCountry : 'PK';
  const [chosen, setChosen] = useState<CountryCode | undefined>(undefined);
  const [typed, setTyped] = useState<string | null>(null);
  const split = splitPhone(phone, fallback, chosen);
  const number = shownNumber(typed, phone, split, fallback);
  const placeholder = phonePlaceholder(split.country);
  return {
    country: split.country,
    number,
    ...(placeholder !== undefined ? { placeholder } : {}),
    onCountryChange: (code: string) => {
      if (!isCountryCode(code)) return;
      setChosen(code);
      onPhone(joinPhone(code, number, fallback));
    },
    onNumberChange: (text: string) => {
      setTyped(text);
      onPhone(joinPhone(split.country, text, fallback));
    },
  };
};
