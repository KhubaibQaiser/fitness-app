'use client';

import { Text, View } from 'react-native';
import { GlassDeckSky } from '@gymos/ui';
import { GdShell } from '../../glass-deck/gd-shell';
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
 * viewport: the sky, the shell (the dock, or the sidebar from 1024) around the screen for the width, and one live region for what changed.
 */
export const TodayDeckScreen = () => {
  const m = useTodayScreen();
  return (
    <View style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky />
      <GdShell active="/" onNavigate={m.navigate} entranceKey={m.dockKey} ready={m.mounted}>
        {m.mounted ? (
          m.layout.phone ? (
            <TodayPhone m={m} date={m.date} />
          ) : (
            <TodayDesktop m={m} date={m.date} />
          )
        ) : null}
      </GdShell>
      {m.mounted ? (
        <View aria-live="polite" style={HIDDEN}>
          <Text>{m.say}</Text>
        </View>
      ) : null}
    </View>
  );
};
