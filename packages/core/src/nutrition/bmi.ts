export const kgAtBmi = (bmi: number, heightCm: number): number => {
  const tenths = Math.round(heightCm * 10);
  return Math.ceil((bmi * tenths * tenths) / 10_000) / 100;
};
