import { parseLength, parseWeight, type UnitPrefs } from '@gymos/core/units';
import { parsePositive, resolveHeightCmInput } from '../../lib/height-units';
import { isCountryCode, toE164, type CountryCode } from '../../lib/phone';
import type { OnboardingDraft, StepId } from './onboarding-types';

export const resolveHeightCm = (draft: OnboardingDraft, prefs: UnitPrefs): number | null =>
  resolveHeightCmInput(prefs.height, {
    cm: draft.heightCm,
    ft: draft.heightFt,
    inches: draft.heightIn,
  });

export const parseConditions = (raw: string): string[] =>
  raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

export const resolveWeightKg = (raw: string, prefs: UnitPrefs): number | null => {
  const n = parsePositive(raw);
  if (n === null) return null;
  return parseWeight(n, prefs.weight);
};

export const resolveLengthCm = (raw: string, prefs: UnitPrefs): number | null => {
  if (raw.trim() === '') return null;
  const n = parsePositive(raw);
  if (n === null) return null;
  return parseLength(n, prefs.length);
};

/** An email address as the intake accepts it: empty is the caller's to allow. */
export const isEmail = (raw: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());

export const resolvePhoneE164 = (raw: string, defaultCountry: string): string | null => {
  const country: CountryCode = isCountryCode(defaultCountry) ? defaultCountry : 'PK';
  return toE164(raw, country);
};

export const validateStep = (
  stepId: StepId,
  draft: OnboardingDraft,
  prefs: UnitPrefs,
  defaultCountry: string,
): Record<string, string> => {
  const errors: Record<string, string> = {};

  if (stepId === 'identity') {
    if (draft.name.trim().length === 0) errors.name = 'Name is required';
    else if (!/[\p{L}\p{N}]/u.test(draft.name)) {
      errors.name = 'Enter a name with at least one letter or number.';
    }
    if (draft.dob.trim() !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(draft.dob.trim())) {
      errors.dob = 'Use YYYY-MM-DD format';
    }
  }

  if (stepId === 'height') {
    const cm = resolveHeightCm(draft, prefs);
    if (cm === null || cm < 100 || cm > 305) {
      errors.height = 'Enter a height between 100 and 305 cm';
    }
  }

  if (stepId === 'contact') {
    if (draft.phone.trim().length === 0) errors.phone = 'WhatsApp number is required';
    else if (resolvePhoneE164(draft.phone, defaultCountry) === null) {
      errors.phone = 'Enter a valid phone number';
    }
    if (draft.email.trim() !== '' && !isEmail(draft.email)) {
      errors.email = 'Enter a valid email';
    }
  }

  if (stepId === 'body') {
    const w = resolveWeightKg(draft.weightKg, prefs);
    if (w === null || w < 20 || w > 400) {
      errors.weightKg = `Enter weight in ${prefs.weight} (20–400 kg equivalent)`;
    }
    for (const key of [
      'waistCm',
      'chestCm',
      'hipCm',
      'armLeftCm',
      'armRightCm',
      'thighLeftCm',
      'thighRightCm',
    ] as const) {
      if (draft[key].trim() === '') continue;
      const n = resolveLengthCm(draft[key], prefs);
      if (n === null) errors[key] = 'Enter a valid number';
    }
  }

  if (stepId === 'goal') {
    const start =
      resolveWeightKg(draft.startWeightKg, prefs) ?? resolveWeightKg(draft.weightKg, prefs);
    if (start === null) errors.startWeightKg = 'Enter a starting weight';
    const target = resolveWeightKg(draft.targetWeightKg, prefs);
    if (target === null) errors.targetWeightKg = 'Target weight is required';
  }

  if (stepId === 'sign') {
    if (draft.signaturePngBase64 === null || draft.signaturePngBase64.length < 40) {
      errors.signature = 'Client signature is required';
    }
  }

  return errors;
};
