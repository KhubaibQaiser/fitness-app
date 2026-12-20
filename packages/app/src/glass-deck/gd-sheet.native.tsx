import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SHEET, GdIcon } from '@gymos/ui';
import { GdPressable } from './gd-pressable';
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
 * With `closeName`, the title shares its row with a 44 round close button (Tools 5.11), as web's. Web: `gd-sheet.tsx`.
 */
export const GdSheet = ({ open, onClose, title, hint, closeName, children }: GdSheetProps) => {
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
              {closeName === undefined ? (
                <Text accessibilityRole="header" style={[s.text.title, { color: s.c.ink }]}>
                  {title}
                </Text>
              ) : (
                // The title and its close button (Tools 5.11, `sh-h`): the button sits 8 into the padding.
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginTop: -8,
                    marginEnd: -8,
                    marginBottom: 8,
                  }}
                >
                  <Text accessibilityRole="header" style={[s.text.title, { color: s.c.ink }]}>
                    {title}
                  </Text>
                  <GdPressable
                    accessibilityRole="button"
                    accessibilityLabel={closeName}
                    onPress={onClose}
                    style={{ width: 44, height: 44 }}
                    contentStyle={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <GdIcon name="x" color={s.c.ink} />
                  </GdPressable>
                </View>
              )}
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
