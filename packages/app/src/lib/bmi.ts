/** The WHO adult categories, as the Tools BMI calculator has always cut them. */
export type BmiCategory = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

export const bmiCategory = (bmi: number): BmiCategory => {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
};

/** BMI from kilograms and centimetres, or null without both. */
export const bmiOf = (weightKg: number | null, heightCm: number | null): number | null => {
  const heightM = heightCm !== null ? heightCm / 100 : null;
  return weightKg !== null && heightM !== null && heightM > 0
    ? weightKg / (heightM * heightM)
    : null;
};
