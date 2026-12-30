import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import { glassDeckLook, useGlassDeckMode } from '@gymos/ui';
import { useAppRouter } from '../shell/use-app-router';
import { deckLayout } from './today-deck-layout';
import { useHeroVeil } from './use-hero-veil';
import { useRingFlight } from './use-ring-flight.native';
import { useTodayDeck } from './use-today-deck';

// Before the count is known the row shows 6 waiting tokens; a later load keeps the last count (O225).
let knownCount: number | null = null;
const PHONE_WAITING = 6;
// Native draws the phone layout at every width: 768 to 1023 is the phone layout centred at 520 (2.4), and
// the desktop layout is not built for native (its rail and pane are web-only motion).
const PHONE_MAX_WIDTH = 1023;

/**
 * Native: the Today screen's whole model. The deck and its data are the shared `useTodayDeck`; the drag's
 * shared values (the light's follow and the buttons' swells) live here so the stage and the actions read
 * them on the UI thread. Announcements go through the screen reader's own call (no live region on iOS).
 */
export const useTodayScreen = () => {
  const m = useTodayDeck();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  const theme = useGlassDeckMode();
  const flight = useRingFlight(m.ring, m.reduced, m.onRingLanded);
  const heroVeil = useHeroVeil(m.mode === 'cleared' && m.ring.at === 'hero');
  const drag = {
    lightX: useSharedValue(0),
    lightY: useSharedValue(0),
    act: useSharedValue(0),
    skip: useSharedValue(0),
  };
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);

  const visible = m.visibleClients;
  const [lastCount, setLastCount] = useState(() => knownCount);
  const count = visible?.length ?? null;
  if (count !== null && count !== lastCount) setLastCount(count);
  useEffect(
    function rememberCommittedTokenCount() {
      if (count !== null) knownCount = count;
    },
    [count],
  );

  return {
    ...m,
    layout: deckLayout(Math.min(width, PHONE_MAX_WIDTH), height, insets.bottom),
    safeTop: insets.top,
    look,
    theme,
    visible: visible ?? [],
    waiting: count ?? lastCount ?? PHONE_WAITING,
    heroVeil,
    flight,
    drag,
    navigate: (href: string) => router.push(href),
  };
};

export type TodayNativeModel = ReturnType<typeof useTodayScreen>;
