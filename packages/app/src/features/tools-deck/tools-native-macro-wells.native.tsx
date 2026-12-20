import { useId } from 'react';
import { Text, View } from 'react-native';
import type { EntryExitAnimationFunction } from 'react-native-reanimated';
import { GdLoadingBlock } from '../../glass-deck/gd-goal/gd-loading-block.native';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { MACRO_PRESETS, type MacroPresetId } from '../../lib/macro-split';
import { ToolsNativeField } from './tools-native-field.native';
import { ToolsNativeGroupLine } from './tools-native-group-line.native';
import { ToolsNativeRise } from './tools-native-rise.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

const PRESETS = MACRO_PRESETS.map((p) => ({ id: p.id, label: p.label }));
const IDS: readonly string[] = MACRO_PRESETS.map((p) => p.id);
const isPreset = (id: string): id is MacroPresetId => IDS.includes(id);

/** Native: the macro split's wells (Tools 5.8): Split (the presets and their shares) and Calories (one field). Web: `tools-macro-wells.tsx`. */
export const ToolsNativeMacroWells = ({
  m,
  look,
  entering,
}: {
  m: ToolsModel;
  look: ToolsNativeLook;
  /** A well's rise when the calculator changes to this one, by its place (7.3). */
  entering: (i: number) => EntryExitAnimationFunction | undefined;
}) => {
  const lineId = useId();
  return (
    <>
      <ToolsNativeRise key="macros-0" entering={entering(0)}>
        <GdWellSection icon="food" title="Split">
          <GdLoadingBlock loading={m.loading} radius={17}>
            <GdSegmented
              variant="section"
              label="Macro split"
              equal
              buttonPadX={6}
              labelSize={13}
              items={PRESETS}
              value={m.macro}
              onChange={(id) => {
                if (isPreset(id)) m.setMacro(id);
              }}
            />
          </GdLoadingBlock>
          <GdLoadingBlock loading={m.loading} style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <Text style={look.value}>
              {m.macros.label} <Text style={look.valueSecond}>· {m.macros.detail}</Text>
            </Text>
          </GdLoadingBlock>
        </GdWellSection>
      </ToolsNativeRise>
      <ToolsNativeRise key="macros-1" entering={entering(1)}>
        <GdWellSection icon="bolt" title="Calories">
          <View style={{ flexDirection: 'row' }}>
            <ToolsNativeField
              m={m}
              id="kcal"
              label="Daily calories"
              unit="kcal"
              numeric
              lineId={lineId}
            />
          </View>
          <ToolsNativeGroupLine look={look} id={lineId} text={m.groupError} reduced={m.reduced} />
          <GdLoadingBlock loading={m.loading} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
            <Text style={[look.helper, { marginTop: 0 }]}>{m.macros.perGramLine}</Text>
          </GdLoadingBlock>
        </GdWellSection>
      </ToolsNativeRise>
    </>
  );
};
