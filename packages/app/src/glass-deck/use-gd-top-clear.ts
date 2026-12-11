import { useSafeAreaInsets } from '@gymos/platform';
import { GD_STATUS_BAR_GAP } from '@gymos/ui';

/**
 * The phone header's top clearance in points: the top safe area plus `GD_STATUS_BAR_GAP`. The one sum the JS layouts
 * and the native screens start from (web CSS reads the same as `--gd-top-clear`), so a screen never adds the gap itself.
 */
export const useGdTopClear = (): number => useSafeAreaInsets().top + GD_STATUS_BAR_GAP;
