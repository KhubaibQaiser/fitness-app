import type { OnboardClientInput } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import type { OnboardingDraft } from './onboarding-types';
import {
  parseConditions,
  resolveHeightCm,
  resolveLengthCm,
  resolvePhoneE164,
  resolveWeightKg,
} from './validate-step';

export const buildOnboardPayload = (
  draft: OnboardingDraft,
  prefs: UnitPrefs,
  defaultCountry: string,
  signedAt: string,
): OnboardClientInput | null => {
  const heightCm = resolveHeightCm(draft, prefs);
  const weightKg = resolveWeightKg(draft.weightKg, prefs);
  const startWeightKg = resolveWeightKg(draft.startWeightKg, prefs) ?? weightKg;
  const targetWeightKg = resolveWeightKg(draft.targetWeightKg, prefs);
  const phone = resolvePhoneE164(draft.phone, defaultCountry);
  if (heightCm === null || weightKg === null || startWeightKg === null || targetWeightKg === null) {
    return null;
  }
  if (phone === null) return null;
  if (draft.signaturePngBase64 === null) return null;

  const conditions = parseConditions(draft.medicalConditions);
  const optionalCm = (raw: string): number | undefined => {
    const n = resolveLengthCm(raw, prefs);
    return n ?? undefined;
  };

  return {
    client: {
      name: draft.name.trim(),
      sex: draft.sex,
      ...(draft.dob.trim() !== '' ? { dob: draft.dob.trim() } : {}),
      phone,
      ...(draft.email.trim() !== '' ? { email: draft.email.trim() } : {}),
      heightCm,
      activityLevel: Number(draft.activityLevel) as OnboardClientInput['client']['activityLevel'],
      medicalFlags: {
        physicianClearanceRequired: draft.physicianClearanceRequired,
        ...(conditions.length > 0 ? { conditions } : {}),
        ...(draft.sex === 'F' && draft.pregnant ? { pregnant: true } : {}),
      },
      intake: {
        signaturePngBase64: draft.signaturePngBase64,
        signedAt,
        heightDisplayUnit: prefs.height,
      },
    },
    vitals: {
      weightKg,
      ...(() => {
        const measures: {
          waistCm?: number;
          chestCm?: number;
          hipCm?: number;
          armLeftCm?: number;
          armRightCm?: number;
          thighLeftCm?: number;
          thighRightCm?: number;
        } = {};
        const waistCm = optionalCm(draft.waistCm);
        const chestCm = optionalCm(draft.chestCm);
        const hipCm = optionalCm(draft.hipCm);
        const armLeftCm = optionalCm(draft.armLeftCm);
        const armRightCm = optionalCm(draft.armRightCm);
        const thighLeftCm = optionalCm(draft.thighLeftCm);
        const thighRightCm = optionalCm(draft.thighRightCm);
        if (waistCm !== undefined) measures.waistCm = waistCm;
        if (chestCm !== undefined) measures.chestCm = chestCm;
        if (hipCm !== undefined) measures.hipCm = hipCm;
        if (armLeftCm !== undefined) measures.armLeftCm = armLeftCm;
        if (armRightCm !== undefined) measures.armRightCm = armRightCm;
        if (thighLeftCm !== undefined) measures.thighLeftCm = thighLeftCm;
        if (thighRightCm !== undefined) measures.thighRightCm = thighRightCm;
        return measures;
      })(),
    },
    goal: {
      preset: draft.goalPreset,
      rate: draft.goalRate,
      startWeightKg,
      targetWeightKg,
      ...(draft.targetKcal !== null ? { targetKcal: draft.targetKcal } : {}),
    },
    ...(draft.dietary.length > 0 ? { dietary: draft.dietary } : {}),
  };
};
