import { useTheme } from '@gymos/ui';

/** The pull-to-refresh spinner's tint, in the brand's text tone, as the kit's loading spinner draws. */
export const useRefreshTint = (): string => {
  const tint: unknown = useTheme().actionText?.val;
  // Every theme defines actionText, so a miss is a broken theme, not a state to draw around.
  if (typeof tint !== 'string') throw new Error('AppScreen: the theme has no actionText');
  return tint;
};
