import type { Vitals } from '@gymos/contracts';

const ROUNDING = 0.051;

export const vitalsOnFile = (
  items: readonly Vitals[],
  known: ReadonlySet<string>,
  body: Readonly<Record<string, number | string>>,
): boolean =>
  items.some((row) => {
    if (known.has(row.id)) return false;
    const stored = new Map<string, unknown>(Object.entries(row));
    return Object.entries(body).every(([key, sent]) => {
      const value = stored.get(key);
      return typeof sent === 'string'
        ? typeof value === 'string' && Date.parse(value) === Date.parse(sent)
        : typeof value === 'number' && Math.abs(value - sent) < ROUNDING;
    });
  });
