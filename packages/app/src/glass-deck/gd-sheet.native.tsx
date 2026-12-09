import { Modal, Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SHEET } from '@gymos/ui';
import type { GdSheetProps } from './gd-sheet-types';
import { useGdSheet } from './use-gd-sheet';
import { useGdSheetMotion } from './use-gd-sheet-motion.native';

const { phone } = GD_SHEET;

/**
 * Native: the sheet (shared design.md 9.6) as a bottom sheet in a transparent `Modal`, which keeps focus and the
 * screen behind from assistive technology, and sends the back gesture to `onClose`. A tap on the scrim closes it.
 * Web: `gd-sheet.tsx`.
 */
export const GdSheet = ({ open, onClose, title, hint, children }: GdSheetProps) => {
  const s = useGdSheet({ open });
  const motion = useGdSheetMotion(s.shown, s.reduced);
  return (
    <Modal transparent animationType="none" visible={s.mounted} onRequestClose={onClose}>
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
        style={{ flex: 1, justifyContent: 'flex-end', padding: phone.side }}
      >
        <Animated.View
          style={[
            { alignSelf: 'center', width: '100%', maxWidth: phone.maxWidth },
            motion.sheetStyle,
          ]}
        >
          <GlassDeckSurface depth="near" radius={GD_SHEET.radius}>
            <View accessibilityViewIsModal style={{ padding: phone.padding }}>
              <Text accessibilityRole="header" style={[s.text.title, { color: s.c.ink }]}>
                {title}
              </Text>
              {hint === undefined ? null : (
                <Text style={[s.text.hint, { color: s.c.ink2 }]}>{hint}</Text>
              )}
              {children}
            </View>
          </GlassDeckSurface>
        </Animated.View>
      </View>
    </Modal>
  );
};
