import { useRef, useState, type ComponentRef } from 'react';
import type { View, ViewStyle } from 'react-native';
import { GLASS_DECK_COLORS, useGlassDeckMode } from '@gymos/ui';

/**
 * Native: the Inbox count shows and hides.
 * ponytail: no arrive, leave or pop motion on native yet (9.3 gives them); add with reanimated when the
 * native dock's motion is checked on a device.
 */
export const useGdDockBadge = (badge: string | null) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const mode = useGlassDeckMode();
  const [shown, setShown] = useState(badge ?? '');
  if (badge !== null && badge !== shown) setShown(badge);
  const style: ViewStyle = { opacity: badge === null ? 0 : 1 };
  return { ref, shown, style, c: GLASS_DECK_COLORS[mode] };
};
