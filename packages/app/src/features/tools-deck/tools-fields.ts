/** Every number field on the Tools screen (Tools 5.5, 5.8). */
export type ToolsFieldId = 'weight' | 'age' | 'heightCm' | 'heightFt' | 'heightIn' | 'kcal';

/** The order the wells show them in, which the error line follows. */
const ORDER: readonly ToolsFieldId[] = [
  'weight',
  'age',
  'heightCm',
  'heightFt',
  'heightIn',
  'kcal',
];

const WORD: Record<ToolsFieldId, string> = {
  weight: 'weight',
  age: 'age',
  heightCm: 'height',
  heightFt: 'height',
  heightIn: 'height',
  kcal: 'daily calories',
};

/** A value is good when it is a number above 0; inches may be 0 (5.5). */
const good = (id: ToolsFieldId, raw: string): boolean => {
  const n = raw.trim() === '' ? Number.NaN : Number(raw);
  return Number.isFinite(n) && (id === 'heightIn' ? n >= 0 : n > 0);
};

/** The fields among `values` whose value is not good, in the wells' order. */
export const toolsBadFields = (values: Partial<Record<ToolsFieldId, string>>): ToolsFieldId[] =>
  ORDER.filter((id) => {
    const raw = values[id];
    return raw !== undefined && !good(id, raw);
  });

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** One line naming the group's bad fields (shared 9.37), or undefined when none is bad. */
export const toolsGroupError = (bad: readonly ToolsFieldId[]): string | undefined => {
  if (bad.length === 0) return undefined;
  if (bad.length === 1 && bad[0] === 'heightIn') return "Height in inches can't be below 0.";
  const words = [...new Set(ORDER.filter((id) => bad.includes(id)).map((id) => WORD[id]))];
  if (words.length === 1) return `${capital(words[0] ?? '')} needs a number above 0.`;
  const list = `${words.slice(0, -1).join(', ')} and ${words.at(-1) ?? ''}`;
  return `${capital(list)} need a number above 0.`;
};
