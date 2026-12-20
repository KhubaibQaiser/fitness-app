import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { ToolsNativeHeroBmi } from './tools-native-hero-bmi.native';
import { ToolsNativeHeroMacros } from './tools-native-hero-macros.native';
import { ToolsNativeHeroTdee } from './tools-native-hero-tdee.native';
import { ToolsNativePane } from './tools-native-pane.native';
import { ToolsNativeWorking } from './tools-native-working.native';
import type { useToolsNativeMotion } from './use-tools-native-motion.native';
import { useToolsNativeResults } from './use-tools-native-results.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the results pane (Tools 5.3, shared 9.34), mid glass, radius 28, padding 12 8 12 20: the hero, the
 * round "Show the working" button and the fold behind it. The screen pins it as the scroll view's sticky header;
 * pinned, it takes the bar fill and its shadow. Web: `tools-results-pane.tsx`.
 */
export const ToolsNativeResults = ({
  m,
  stuck,
  motion,
}: {
  m: ToolsModel;
  stuck: boolean;
  motion: ReturnType<typeof useToolsNativeMotion>;
}) => {
  const r = useToolsNativeResults(stuck, m.open, m.reduced);
  const { look } = r;
  return (
    <View testID="tools-results" accessibilityLabel="Result">
      <ToolsNativePane
        resize={motion.resultsPane}
        radius={look.radius}
        behind={
          <Animated.View
            pointerEvents="none"
            style={[
              { position: 'absolute', inset: 0, borderRadius: look.radius, boxShadow: r.lift },
              r.pinnedStyle,
            ]}
          />
        }
        under={
          <Animated.View
            testID="tools-results-pinned"
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                inset: 1,
                borderRadius: look.radius - 1,
                backgroundColor: look.bar,
              },
              r.pinnedStyle,
            ]}
          />
        }
      >
        <View style={{ paddingTop: 12, paddingBottom: 12, paddingStart: 20, paddingEnd: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Animated.View
              // Keyed by the calculator, so a change mounts the new hero, which fades in (7.3).
              key={m.calc}
              {...(motion.heroEntering === undefined ? {} : { entering: motion.heroEntering })}
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 72,
              }}
            >
              {m.calc === 'tdee' ? (
                <ToolsNativeHeroTdee m={m} look={look} sideStyle={r.sideStyle} />
              ) : null}
              {m.calc === 'bmi' ? <ToolsNativeHeroBmi m={m} look={look} /> : null}
              {m.calc === 'macros' ? <ToolsNativeHeroMacros m={m} look={look} /> : null}
            </Animated.View>
            <GdPressable
              accessibilityRole="button"
              accessibilityLabel={m.open ? 'Hide the working' : 'Show the working'}
              accessibilityState={{ expanded: m.open }}
              onPress={m.toggleOpen}
              // Hidden while loading (state 1).
              style={{ width: 44, height: 44, opacity: m.loading ? 0 : 1 }}
              contentStyle={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Animated.View style={r.fold.chevron}>
                <GdIcon name="down" color={look.c.ink2} />
              </Animated.View>
            </GdPressable>
          </View>
          <Animated.View
            testID="tools-working"
            style={[{ overflow: 'hidden' }, r.fold.body]}
            pointerEvents={m.open ? 'auto' : 'none'}
            accessibilityElementsHidden={!m.open}
            importantForAccessibility={m.open ? 'auto' : 'no-hide-descendants'}
          >
            <View
              style={{ position: 'absolute', top: 0, start: 0, end: 12 }}
              onLayout={r.fold.onBodyLayout}
            >
              <Animated.View
                key={m.calc}
                {...(motion.workingEntering === undefined
                  ? {}
                  : { entering: motion.workingEntering })}
              >
                <ToolsNativeWorking m={m} look={look} />
              </Animated.View>
            </View>
          </Animated.View>
        </View>
      </ToolsNativePane>
    </View>
  );
};
