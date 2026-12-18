import { useThemeColours } from '@gymos/ui';

type Tone = 'primary' | 'success' | 'danger' | 'warning';

/** The ring's track and its tone's stroke, named by theme key (web: `var(--…)`; phones: the real colour). */
export const useProgressRingColours = (tone: Tone) => {
  const colours = useThemeColours(['primary', 'success', 'danger', 'warning', 'track']);
  return { track: colours.track, stroke: colours[tone] };
};
