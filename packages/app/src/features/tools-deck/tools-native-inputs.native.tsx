import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdGoal } from '../../glass-deck/gd-goal/gd-goal';
import { ToolsNativeActivityWell } from './tools-native-activity-well.native';
import { ToolsNativeBodyWell } from './tools-native-body-well.native';
import { ToolsNativeMacroWells } from './tools-native-macro-wells.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the inputs pane (Tools 5.4): mid glass, radius 28, padding 12, the calculator's wells 8 apart; or the
 * in-flow note when the units or the pace settings did not arrive (state 3), with no silent fall-back.
 * Web: `tools-inputs-pane.tsx`.
 */
export const ToolsNativeInputs = ({ m, look }: { m: ToolsModel; look: ToolsNativeLook }) => (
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
        <ToolsNativeBodyWell m={m} look={look} withAge={m.calc === 'tdee'} />
      ) : null}
      {!m.failed && m.calc === 'tdee' ? (
        <>
          <ToolsNativeActivityWell m={m} look={look} />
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
        </>
      ) : null}
      {!m.failed && m.calc === 'macros' ? <ToolsNativeMacroWells m={m} look={look} /> : null}
    </View>
  </GlassDeckSurface>
);
