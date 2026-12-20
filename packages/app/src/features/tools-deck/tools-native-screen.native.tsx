import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { ToolsNativeFold } from './tools-native-fold.native';
import { ToolsNativeGuides } from './tools-native-guides.native';
import { ToolsNativeHead } from './tools-native-head.native';
import { ToolsNativeInputs } from './tools-native-inputs.native';
import { ToolsNativeResults } from './tools-native-results.native';
import { useToolsNativeScreen } from './use-tools-native-screen.native';
import type { ToolsCalc } from './use-tools-screen';

const CALCS = [
  { id: 'tdee', label: 'TDEE' },
  { id: 'bmi', label: 'BMI' },
  { id: 'macros', label: 'Macro split' },
] as const;
const IDS: readonly string[] = CALCS.map((c) => c.id);
const isCalc = (id: string): id is ToolsCalc => IDS.includes(id);
/** The results pane's place among the scroller's children (head, offline fold, plate, results): it pins. */
const RESULTS_INDEX = 3;

/**
 * Glass Deck Tools on iPhone (docs/revamp/design/tools/design.md), the phone layout at every width (O409). The
 * tab draws the sky (O421); the screen lays its veil over it (3.6). One column 12 under the safe area and 16 in
 * from each side scrolls the head, the offline pill and the deck: the calculator plate, the results pane, which
 * pins as the scroller's sticky header (9.34) and stays pinned while the keyboard is open (O431), and the inputs
 * pane. The guides panel is the shared sheet. Web: `tools-screen.tsx`.
 */
export const ToolsNativeScreen = ({
  arrival = 0,
  focused = true,
}: {
  /** Goes up each time the screen arrives (the route's focus), so the deck rises again (7.1). */
  arrival?: number;
  /** Whether the screen is in front (the route's focus). */
  focused?: boolean;
}) => {
  const s = useToolsNativeScreen(arrival, focused);
  const { m, look } = s;
  return (
    <View style={{ flex: 1 }}>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: look.veil }]}
      />
      <View style={{ flex: 1, paddingTop: s.top + 12, paddingHorizontal: 16 }}>
        <GdScreenScroll
          onScroll={s.onScroll}
          scrollEventThrottle={16}
          stickyHeaderIndices={m.failed ? undefined : [RESULTS_INDEX]}
          keyboardShouldPersistTaps="handled"
        >
          <ToolsNativeHead look={look} guidesOpen={s.guides.open} onGuides={s.guides.show} />
          <ToolsNativeFold
            open={m.offline}
            reduced={m.reduced}
            style={{ paddingBottom: 12, alignItems: 'flex-start' }}
          >
            <GdOfflinePill words="Offline. The calculators still work." />
          </ToolsNativeFold>
          {m.failed ? null : (
            <Animated.View
              testID="tools-plate"
              onLayout={s.onPlateLayout}
              // Loading (state 1): the plate at .4 and nothing in the deck takes input.
              pointerEvents={m.loading ? 'none' : 'auto'}
              style={[s.motion.plateStyle, m.loading ? { opacity: 0.4 } : null]}
            >
              <GdSegmented
                variant="plate"
                label="Calculator"
                equal
                buttonPadX={6}
                items={CALCS}
                value={m.calc}
                onChange={(id) => {
                  if (isCalc(id)) m.setCalc(id);
                }}
              />
            </Animated.View>
          )}
          {m.failed ? null : (
            // The sticky header: React Native moves this child's style onto its own core Animated.View and
            // sets the translateY that pins it (ScrollViewStickyHeader.js, RN 0.88.1, 289-308), so the rise
            // runs on a view inside it.
            <View
              style={{ marginTop: 12 }}
              pointerEvents={m.loading ? 'none' : 'auto'}
              accessibilityState={{ busy: m.loading }}
            >
              <Animated.View testID="tools-results-rise" style={s.motion.resultsStyle}>
                <ToolsNativeResults m={m} stuck={s.stuck} motion={s.motion} />
              </Animated.View>
            </View>
          )}
          <Animated.View
            style={[{ marginTop: 12 }, s.motion.inputsStyle]}
            pointerEvents={m.loading ? 'none' : 'auto'}
            accessibilityState={{ busy: m.loading }}
          >
            <ToolsNativeInputs m={m} look={look} motion={s.motion} />
          </Animated.View>
        </GdScreenScroll>
      </View>
      <ToolsNativeGuides g={s.guides} look={look} failed={m.failed} retry={m.retry} />
    </View>
  );
};
