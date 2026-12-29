import type { PortionUnit } from '@gymos/contracts';

export const MAX_G = 3000;
const START_G = 100;
export const portionGrams = (amount: number, unit: PortionUnit): number =>
  Number((amount * unit.grams).toFixed(1));

export const stepped = (amount: number, unit: PortionUnit, direction: 1 | -1): number | null => {
  const steps = Number((amount / unit.step).toFixed(6));
  if (direction === -1) {
    const next = (Math.ceil(steps) - 1) * unit.step;
    return next < unit.step ? null : next;
  }
  const next = (Math.floor(steps) + 1) * unit.step;
  if (next <= (unit.max ?? MAX_G / unit.grams)) return next;
  return unit.max !== null && amount < unit.max ? unit.max : null;
};

export const startAmount = (unit: PortionUnit): number => (unit.name === 'g' ? START_G : 1);
