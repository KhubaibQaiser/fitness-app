export const NBSP = '\u00a0';

const QUARTERS = new Map([
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
]);
const SAME_FOR_MANY = new Set(['tbsp', 'tsp']);

const count = (amount: number): string => {
  const whole = Math.floor(amount);
  const part = QUARTERS.get(Number((amount - whole).toFixed(2)));
  return part === undefined ? `${amount}` : `${whole === 0 ? '' : whole}${part}`;
};

export const amountText = (food: string, amount: number, unit: { name: string }): string => {
  const { name } = unit;
  if (name === 'g') return `${amount}${NBSP}g`;
  if (name === 'piece' || food.toLowerCase().split(/\W+/).includes(name)) return count(amount);
  const many = amount > 1 && !SAME_FOR_MANY.has(name);
  return `${count(amount)}${NBSP}${name}${many ? (name.endsWith('s') ? 'es' : 's') : ''}`;
};
