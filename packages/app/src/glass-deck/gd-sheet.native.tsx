import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SHEET } from '@gymos/ui';
import type { GdSheetProps } from './gd-sheet-types';
import { useGdSheet } from './use-gd-sheet';
import { useGdSheetBox } from './use-gd-sheet-box.native';
import { useGdSheetMotion } from './use-gd-sheet-motion.native';

const { phone } = GD_SHEET;

/**
 * Native: the sheet (shared design.md 9.6) as a bottom sheet in a transparent `Modal`, which keeps the screen behind
 * from assistive technology and sends the back gesture to `onClose`. It clears the bottom safe area by 8, is no taller
 * than the window less the top safe area less 32, and its content scrolls. A tap on the scrim closes it; on Android
 * the scrim covers the status bar. It always takes this bottom-sheet form (a tablet too), draws nothing to move
 * the fields clear of the keyboard, and ignores `initialFocus` and `returnFocus` (the `Modal` holds the focus).
 * Web: `gd-sheet.tsx`.
 */
export const GdSheet = ({ open, onClose, title, hint, children }: GdSheetProps) => {
  const s = useGdSheet({ open });
  const box = useGdSheetBox();
  const motion = useGdSheetMotion(s.shown, s.reduced);
  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="none"
      visible={s.mounted}
      onRequestClose={onClose}
    >
      <Animated.View
        style={[{ position: 'absolute', inset: 0, backgroundColor: s.c.scrim }, motion.scrimStyle]}
      >
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ position: 'absolute', inset: 0 }}
        />
      </Animated.View>
      <View
        pointerEvents="box-none"
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          paddingHorizontal: phone.side,
          paddingBottom: box.bottom,
        }}
      >
        <Animated.View
          style={[
            {
              alignSelf: 'center',
              width: '100%',
              maxWidth: phone.maxWidth,
              maxHeight: box.maxHeight,
            },
            motion.sheetStyle,
          ]}
        >
          <GlassDeckSurface depth="near" radius={GD_SHEET.radius} style={{ flexShrink: 1 }}>
            <ScrollView
              accessibilityViewIsModal
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: phone.padding }}
            >
              <Text accessibilityRole="header" style={[s.text.title, { color: s.c.ink }]}>
                {title}
              </Text>
              {hint === undefined ? null : (
                <Text style={[s.text.hint, { color: s.c.ink2, marginTop: GD_SHEET.hintGap }]}>
                  {hint}
                </Text>
              )}
              {children}
            </ScrollView>
          </GlassDeckSurface>
        </Animated.View>
      </View>
    </Modal>
  );
};
