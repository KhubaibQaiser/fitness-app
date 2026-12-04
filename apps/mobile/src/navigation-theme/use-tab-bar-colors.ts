import { useTheme } from 'tamagui';

/** The native tab bar's two theme colours: Material's indicator wash and the selected tab's ink. */
export function useTabBarColors() {
  const theme = useTheme();
  const wash: unknown = theme.actionWash?.val;
  if (typeof wash !== 'string')
    throw new Error('The theme has no actionWash for the tab indicator');
  const ink: unknown = theme.fgPrimary?.val;
  if (typeof ink !== 'string') throw new Error('The theme has no fgPrimary for the selected tab');
  return { wash, ink };
}
