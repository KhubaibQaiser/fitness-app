import { useTheme } from 'tamagui';

/** Phones: the real colour of each theme key (native has no hydration and no CSS variables). */
export const useThemeColours = <K extends string>(keys: readonly K[]): Record<K, string> => {
  const theme = useTheme();
  const colours = {} as Record<K, string>;
  for (const key of keys) {
    const value: unknown = Reflect.get(theme, key)?.val;
    if (typeof value !== 'string') throw new Error(`The theme has no colour ${key}`);
    colours[key] = value;
  }
  return colours;
};
