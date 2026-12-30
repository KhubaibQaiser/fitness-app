import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GdScreenScroll } from '@gymos/app/glass-deck/gd-screen-scroll/gd-screen-scroll';
import { GlassDeckSky } from '@gymos/ui';

/** Dev only: a shared part's fixture on the sky, in the screen scroller (N1), as a Glass Deck screen stands. */
export const PartsFrame = ({ children }: { children: ReactNode }) => (
  <View style={styles.fill}>
    <GlassDeckSky />
    <SafeAreaView edges={['top']} style={styles.column}>
      <GdScreenScroll keyboardShouldPersistTaps="handled" contentContainerStyle={styles.gap}>
        {children}
      </GdScreenScroll>
    </SafeAreaView>
  </View>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, paddingHorizontal: 16 },
  gap: { gap: 12 },
});
