let returning = false;

export const markMealRowReturn = (): void => {
  returning = true;
};

export const takeMealRowReturn = (): boolean => {
  const was = returning;
  returning = false;
  return was;
};
