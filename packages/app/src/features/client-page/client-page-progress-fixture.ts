import type { ProgressVitals } from '@gymos/contracts';

export const progressVitals = (
  date: string,
  weightKg: number,
  over: Partial<ProgressVitals> = {},
): ProgressVitals => ({
  kind: 'VITALS',
  id: `v${date}`,
  date,
  recordedAt: `${date}T10:00:00Z`,
  weightKg,
  bodyFatPct: null,
  muscleMassKg: null,
  chestCm: null,
  waistCm: null,
  hipCm: null,
  armCm: null,
  armLeftCm: null,
  armRightCm: null,
  thighCm: null,
  thighLeftCm: null,
  thighRightCm: null,
  restingHr: null,
  bpSystolic: null,
  bpDiastolic: null,
  notes: null,
  ...over,
});
