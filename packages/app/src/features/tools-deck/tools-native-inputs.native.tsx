import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdGoal } from '../../glass-deck/gd-goal/gd-goal';
import { ToolsNativeActivityWell } from './tools-native-activity-well.native';
import { ToolsNativeBodyWell } from './tools-native-body-well.native';
import { ToolsNativeMacroWells } from './tools-native-macro-wells.native';
import { ToolsNativeRise } from './tools-native-rise.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { useToolsNativeMotion } from './use-tools-native-motion.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the inputs pane (Tools 5.4): mid glass, radius 28, padding 12, the calculator's wells 8 apart; or the
 * in-flow note when the units or the pace settings did not arrive (state 3), with no silent fall-back.
 * Web: `tools-inputs-pane.tsx`.
 */
export const ToolsNativeInputs = ({
  m,
  look,
  motion,
}: {
  m: ToolsModel;
  look: ToolsNativeLook;
  motion: ReturnType<typeof useToolsNativeMotion>;
}) => (
  <Animated.View {...(motion.resize === undefined ? {} : { layout: motion.resize })}>
    <GlassDeckSurface depth="mid" radius={look.radius}>
      <View testID="tools-inputs" style={{ padding: 12, gap: 8 }}>
        {m.failed ? (
          // In flow: 32 16 24, as web's `.note` gives the centred note.
          <GdEmptyNote
            icon="alert"
            title="Can't load the calculators"
            line="Your units and pace settings didn't arrive. Check your connection, then try again."
            action={{ label: 'Try again', onPress: m.retry }}
            inFlow
          />
        ) : null}
        {!m.failed && m.calc !== 'macros' ? (
          <ToolsNativeRise key={`${m.calc}-0`} entering={motion.wellEntering(0)}>
            <ToolsNativeBodyWell m={m} look={look} withAge={m.calc === 'tdee'} />
          </ToolsNativeRise>
        ) : null}
        {!m.failed && m.calc === 'tdee' ? (
          <>
            <ToolsNativeRise key="tdee-1" entering={motion.wellEntering(1)}>
              <ToolsNativeActivityWell m={m} look={look} />
            </ToolsNativeRise>
            <ToolsNativeRise key="tdee-2" entering={motion.wellEntering(2)}>
              <GdGoal
                pace={m.tdee.pace}
                preset={m.preset}
                onPreset={m.setPreset}
                onRate={m.setRate}
                onTarget={m.setTarget}
                tdeeKcal={m.tdee.tdeeKcal}
                weightUnit={m.units.weight}
                emptyHint="Enter weight, height and age to set a calorie target."
                desktop={false}
                loading={m.loading}
              />
            </ToolsNativeRise>
          </>
        ) : null}
        {!m.failed && m.calc === 'macros' ? (
          <ToolsNativeMacroWells m={m} look={look} entering={motion.wellEntering} />
        ) : null}
      </View>
    </GlassDeckSurface>
  </Animated.View>
);
