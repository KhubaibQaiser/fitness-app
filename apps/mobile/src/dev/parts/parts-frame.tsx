import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GdScreenScroll } from '@gymos/app/glass-deck/gd-screen-scroll';
import { GlassDeckSky } from '@gymos/ui';

/** Dev only: a shared part's fixture on the sky, in the screen scroller (N1), as a Glass Deck screen stands. */
export const PartsFrame = ({ children }: { children: ReactNode }) => (
  // The coach shell gives its screens the Gesture Handler root; this route stands outside it (the slider's pan).
  <GestureHandlerRootView style={styles.fill}>
    <GlassDeckSky />
    <SafeAreaView edges={['top']} style={styles.column}>
      <GdScreenScroll keyboardShouldPersistTaps="handled" contentContainerStyle={styles.gap}>
        {children}
      </GdScreenScroll>
    </SafeAreaView>
  </GestureHandlerRootView>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, paddingHorizontal: 16 },
  gap: { gap: 12 },
});
