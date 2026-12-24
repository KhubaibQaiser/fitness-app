'use client';

import { Text, View } from 'react-native';
import { GlassDeckSky } from '@gymos/ui';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { TodayDesktop } from './today-desktop';
import { TodayPhone } from './today-phone';
import { useTodayScreen } from './use-today-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Today (docs/revamp/design/today/design.md): one card at a time from `GET /v1/today`. Full
 * viewport: the sky, the screen for the width, and one live region for what changed. The navigation is the
 * shell's (`ShellFrame`), mounted once above the screens.
 */
export const TodayDeckScreen = () => {
  const m = useTodayScreen();
  const { height, minHeight, phone } = m.layout;
  const hero = m.mode === 'cleared' && m.ring.at === 'hero';
  const scrolls = !hero && !m.failed && minHeight > height;
  return (
    <View style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky />
      {m.mounted ? (
        <GdScreenScroll
          foot="none"
          contentContainerStyle={{
            flexGrow: 1,
            overflow: 'hidden',
            ...(scrolls ? { minHeight } : {}),
          }}
        >
          {phone ? <TodayPhone m={m} date={m.date} /> : <TodayDesktop m={m} date={m.date} />}
        </GdScreenScroll>
      ) : null}
      {m.mounted ? (
        <View aria-live="polite" style={HIDDEN}>
          <Text>{m.say}</Text>
        </View>
      ) : null}
    </View>
  );
};
