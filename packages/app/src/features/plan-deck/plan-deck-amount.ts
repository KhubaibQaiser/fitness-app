import type { PortionUnit } from '@gymos/contracts';
import { NBSP } from '../../lib/format/dates';

export const MAX_G = 3000;
const START_G = 100;
const QUARTERS = new Map([
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
]);
const SAME_FOR_MANY = new Set(['tbsp', 'tsp']);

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

const count = (amount: number): string => {
  const whole = Math.floor(amount);
  const part = QUARTERS.get(Number((amount - whole).toFixed(2)));
  return part === undefined ? `${amount}` : `${whole === 0 ? '' : whole}${part}`;
};

export const amountText = (
  food: string,
  amount: number,
  unit: Pick<PortionUnit, 'name'>,
): string => {
  const { name } = unit;
  if (name === 'g') return `${amount}${NBSP}g`;
  if (name === 'piece' || food.toLowerCase().split(/\W+/).includes(name)) return count(amount);
  const many = amount > 1 && !SAME_FOR_MANY.has(name);
  return `${count(amount)}${NBSP}${name}${many ? (name.endsWith('s') ? 'es' : 's') : ''}`;
};
